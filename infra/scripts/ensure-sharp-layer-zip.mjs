/**
 * Downloads the pH200/sharp-layer x86_64 release zip for use as a local CDK layer asset.
 * Skips if the file already exists. Invoked from `npm run synth` / `npm run deploy` in `infra/`.
 * @see https://github.com/pH200/sharp-layer/releases
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dest = path.join(__dirname, '..', 'lambda', 'layers', 'sharp-x64.zip');
const url = 'https://github.com/pH200/sharp-layer/releases/latest/download/release-x64.zip';

async function main() {
    if (fs.existsSync(dest)) {
        console.log(`[ensure-sharp-layer-zip] ${dest} already exists.`);
        return;
    }
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    console.log(`[ensure-sharp-layer-zip] Downloading ${url} …`);
    const res = await fetch(url, {redirect: 'follow'});
    if (!res.ok) {
        throw new Error(`Download failed: ${res.status} ${res.statusText}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(dest, buf);
    console.log(`[ensure-sharp-layer-zip] Wrote ${dest} (${buf.length} bytes).`);
}

main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
});
