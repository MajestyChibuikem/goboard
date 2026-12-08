/**
 * Generates the favicon / app icon set from one source image.
 *
 *   node --experimental-strip-types scripts/build-icons.ts [--src=public/logo.png]
 *
 * Outputs into public/:
 *   favicon.ico (16/32/48), favicon-16.png, favicon-32.png, apple-touch-icon.png (180),
 *   icon-192.png, icon-512.png
 *
 * The source is centred on a square canvas, so non-square logos are not stretched.
 * For the sharpest result use a square source of at least 512x512.
 */
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const srcArg = process.argv.find((a) => a.startsWith('--src='));
const SRC = srcArg ? srcArg.slice('--src='.length) : 'public/logo.png';
const OUT = 'public';

const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };

async function squarePng(size: number, background = TRANSPARENT, padding = 0): Promise<Buffer> {
  const inner = Math.round(size * (1 - padding * 2));
  const resized = await sharp(SRC)
    .resize(inner, inner, { fit: 'contain', background: TRANSPARENT, kernel: 'lanczos3' })
    .png()
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: resized, gravity: 'center' }])
    .png({ compressionLevel: 9, palette: size >= 128, quality: 90 })
    .toBuffer();
}

/** Builds an .ico file that embeds PNG images (supported by every current browser). */
function buildIco(images: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);

  const entries: Buffer[] = [];
  let offset = 6 + images.length * 16;
  for (const img of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(img.size >= 256 ? 0 : img.size, 0);
    entry.writeUInt8(img.size >= 256 ? 0 : img.size, 1);
    entry.writeUInt8(0, 2); // palette
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(img.data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += img.data.length;
    entries.push(entry);
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

async function main() {
  const meta = await sharp(SRC).metadata();
  console.log(`Source ${SRC}: ${meta.width}x${meta.height}`);
  if ((meta.width || 0) < 512 || (meta.height || 0) < 512) {
    console.warn('Warning: source is smaller than 512px; large icons will be upscaled and look soft.');
  }

  const ico = await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await squarePng(size) })));
  writeFileSync(join(OUT, 'favicon.ico'), buildIco(ico));
  writeFileSync(join(OUT, 'favicon-16.png'), ico[0].data);
  writeFileSync(join(OUT, 'favicon-32.png'), ico[1].data);
  // iOS ignores transparency on home-screen icons, so give it a white background and some padding
  writeFileSync(join(OUT, 'apple-touch-icon.png'), await squarePng(180, WHITE, 0.08));
  writeFileSync(join(OUT, 'icon-192.png'), await squarePng(192));
  writeFileSync(join(OUT, 'icon-512.png'), await squarePng(512));
  console.log('Wrote favicon.ico, favicon-16.png, favicon-32.png, apple-touch-icon.png, icon-192.png, icon-512.png');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
