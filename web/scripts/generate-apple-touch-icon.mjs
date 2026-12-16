import {readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(join(root, 'app', 'icon.png'));

await sharp(source).resize(180, 180).png().toFile(join(root, 'public', 'apple-touch-icon.png'));

for (const size of [192, 512]) {
  await sharp(source).resize(size, size).png().toFile(join(root, 'public', `icon-${size}.png`));
}

const faviconSizes = [16, 32, 48];
const faviconPngs = await Promise.all(faviconSizes.map(async (size) => ({
  size,
  buffer: await sharp(source).resize(size, size).png().toBuffer(),
})));
writeFileSync(join(root, 'app', 'favicon.ico'), icoFromPngs(faviconPngs));

function icoFromPngs(pngs) {
  const headerSize = 6 + pngs.length * 16;
  let offset = headerSize;
  const entries = pngs.map(({size, buffer}) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(buffer.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += buffer.length;
    return entry;
  });
  return Buffer.concat([
    Buffer.from([0, 0, 1, 0, pngs.length, 0]),
    ...entries,
    ...pngs.map(({buffer}) => buffer),
  ]);
}
