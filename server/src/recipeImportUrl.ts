import {isIP} from 'node:net';

const MAX_RESPONSE_BYTES = 5_000_000;
const MAX_JSON_LD_CHARS = 25_000;
const MAX_TEXT_CHARS = 35_000;
const FETCH_TIMEOUT_MS = 15_000;
const USER_AGENT = 'Mozilla/5.0 (compatible; SageRecipeImporter/1.0)';

const NAMED_ENTITIES: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    ndash: '–',
    mdash: '—',
    frac12: '1/2',
    frac14: '1/4',
    frac34: '3/4',
};

export function validateImportUrl(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed) {
        throw new Error('Enter a recipe URL');
    }
    let parsed: URL;
    try {
        parsed = new URL(trimmed);
    } catch {
        throw new Error('Enter a valid http or https URL');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Recipe URL must start with http:// or https://');
    }
    if (parsed.username || parsed.password) {
        throw new Error('Recipe URL cannot include credentials');
    }
    if (isDisallowedHost(parsed.hostname)) {
        throw new Error('That URL cannot be fetched');
    }
    return parsed.toString();
}

function isDisallowedHost(hostname: string): boolean {
    const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
        return true;
    }
    const ipVersion = isIP(host);
    if (ipVersion === 4) {
        const parts = host.split('.').map(Number);
        const [a, b] = parts;
        if (a === 0 || a === 10 || a === 127) {
            return true;
        }
        if (a === 169 && b === 254) {
            return true;
        }
        if (a === 172 && b !== undefined && b >= 16 && b <= 31) {
            return true;
        }
        if (a === 192 && b === 168) {
            return true;
        }
        if (a === 100 && b !== undefined && b >= 64 && b <= 127) {
            return true;
        }
    }
    if (ipVersion === 6) {
        if (host === '::' || host === '::1' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80:')) {
            return true;
        }
    }
    return false;
}

export async function fetchRecipePage(url: string): Promise<string> {
    const safeUrl = validateImportUrl(url);
    const response = await fetch(safeUrl, {
        redirect: 'follow',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
            'user-agent': USER_AGENT,
            accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
            'accept-language': 'en-US,en;q=0.9',
        },
    });
    if (!response.ok) {
        throw new Error(`Could not fetch that page (HTTP ${response.status})`);
    }
    if (response.url) {
        validateImportUrl(response.url);
    }
    const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
    if (contentType && !contentType.includes('text/html') && !contentType.includes('application/xhtml') && !contentType.includes('text/plain')) {
        throw new Error('That URL did not return a web page');
    }
    const html = await readLimitedText(response, MAX_RESPONSE_BYTES);
    const content = extractPageContentForLlm(html, response.url || safeUrl);
    if (!content) {
        throw new Error('Could not find readable recipe text on that page');
    }
    return content;
}

async function readLimitedText(response: Response, maxBytes: number): Promise<string> {
    if (!response.body) {
        return '';
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
        const {done, value} = await reader.read();
        if (done) {
            break;
        }
        if (!value) {
            continue;
        }
        if (total + value.byteLength > maxBytes) {
            const remaining = maxBytes - total;
            if (remaining > 0) {
                chunks.push(value.subarray(0, remaining));
            }
            await reader.cancel();
            break;
        }
        chunks.push(value);
        total += value.byteLength;
    }
    return Buffer.concat(chunks).toString('utf8');
}

export function extractPageContentForLlm(html: string, url: string): string {
    const jsonLdBlocks = extractRecipeJsonLd(html);
    const text = htmlToReadableText(html);
    if (jsonLdBlocks.length === 0 && !text) {
        return '';
    }
    const sections: string[] = [`URL: ${url}`];
    if (jsonLdBlocks.length > 0) {
        const combinedJsonLd = jsonLdBlocks.join('\n\n').slice(0, MAX_JSON_LD_CHARS);
        sections.push(`Structured recipe data (JSON-LD):\n${combinedJsonLd}`);
    }
    if (text) {
        sections.push(`Page text:\n${text.slice(0, MAX_TEXT_CHARS)}`);
    }
    return sections.join('\n\n');
}

function extractRecipeJsonLd(html: string): string[] {
    const matches: string[] = [];
    const pattern = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(html)) !== null) {
        const body = (match[1] ?? '').trim();
        if (!body) {
            continue;
        }
        if (/recipe/i.test(body)) {
            matches.push(body);
        }
    }
    return matches;
}

function htmlToReadableText(html: string): string {
    const withoutNoise = html
        .replace(/<!--[\s\S]*?-->/g, ' ')
        .replace(/<(script|style|svg|noscript|iframe|template)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<\/?(?:p|div|section|article|main|header|footer|aside|nav|li|ul|ol|h[1-6]|br|tr|td|th|dt|dd|blockquote|hr)\b[^>]*>/gi, '\n')
        .replace(/<[^>]+>/g, ' ');
    return decodeEntities(withoutNoise)
        .replace(/[ \t\r\f\v]+/g, ' ')
        .replace(/\n[ \t]+/g, '\n')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function decodeEntities(text: string): string {
    return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (full, entity: string) => {
        if (entity.startsWith('#x') || entity.startsWith('#X')) {
            const code = Number.parseInt(entity.slice(2), 16);
            return Number.isFinite(code) ? String.fromCodePoint(code) : full;
        }
        if (entity.startsWith('#')) {
            const code = Number.parseInt(entity.slice(1), 10);
            return Number.isFinite(code) ? String.fromCodePoint(code) : full;
        }
        return NAMED_ENTITIES[entity.toLowerCase()] ?? full;
    });
}
