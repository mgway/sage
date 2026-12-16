import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const size = 180;
const inset = 14;
const iconSize = size - inset * 2;

const svg = readFileSync(join(root, 'app', 'icon.svg'));
const iconPng = await sharp(svg).resize(iconSize, iconSize, {fit: 'contain'}).png().toBuffer();

await sharp({
  create: {
    width: size,
    height: size,
    channels: 4,
    background: {r: 246, g: 241, b: 232, alpha: 1},
  },
})
  .composite([{input: iconPng, gravity: 'center'}])
  .png()
  .toFile(join(root, 'public', 'apple-touch-icon.png'));
