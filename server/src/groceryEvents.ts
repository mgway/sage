import {defaultProvider} from '@aws-sdk/credential-provider-node';
import {Sha256} from '@smithy/core/checksum';
import {HttpRequest} from '@smithy/core/transport';
import {SignatureV4} from '@smithy/signature-v4';
import {groceryListChannel} from './groceryChannel.js';

export async function publishGroceryListChanged(spaceId: string, listId: string): Promise<void> {
    const endpoint = process.env.GROCERY_EVENTS_HTTP_ENDPOINT;
    if (!endpoint) {
        return;
    }
    const url = new URL(endpoint);
    const body = JSON.stringify({
        channel: groceryListChannel(spaceId, listId),
        events: [JSON.stringify({listId})],
    });
    const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || 'us-east-1';
    try {
        const signer = new SignatureV4({
            credentials: defaultProvider(),
            region,
            service: 'appsync',
            sha256: Sha256,
        });
        const signed = await signer.sign(new HttpRequest({
            method: 'POST',
            protocol: url.protocol,
            hostname: url.hostname,
            path: url.pathname,
            headers: {
                'content-type': 'application/json',
                host: url.host,
            },
            body,
        }));
        const headers: Record<string, string> = {};
        for (const [key, value] of Object.entries(signed.headers)) {
            if (typeof value === 'string') {
                headers[key] = value;
            }
        }
        const response = await fetch(url, {
            method: 'POST',
            headers,
            body,
            signal: AbortSignal.timeout(3_000),
        });
        if (!response.ok) {
            const detail = (await response.text()).slice(0, 300);
            console.error(`Grocery event publish failed: ${response.status} ${detail}`);
        }
    } catch (error) {
        console.error('Grocery event publish failed', error instanceof Error ? error.message : error);
    }
}
