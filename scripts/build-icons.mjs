// Gera os ícones PNG/ICO do PWA a partir dos SVGs em assets/brand/.
// Uso: node scripts/build-icons.mjs
// `sharp` vem como dependência do Next (não está no package.json de propósito: é só ferramenta de build local).
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const brand = (name) => new URL(`../assets/brand/${name}`, import.meta.url);
const out = (path) => new URL(`../${path}`, import.meta.url);

async function png(svgName, size) {
  const svg = await readFile(brand(svgName));
  return sharp(svg, { density: 72 * (size / 100) * 2 })
    .resize(size, size)
    .png()
    .toBuffer();
}

/** ICO com entradas PNG (aceito por todos os navegadores atuais). */
function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, data }) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

const targets = [
  ['icon.svg', 192, 'public/icon-192.png'],
  ['icon.svg', 512, 'public/icon-512.png'],
  ['icon-maskable.svg', 512, 'public/icon-maskable-512.png'],
  ['icon-full-bleed.svg', 180, 'public/apple-touch-icon.png'],
];
for (const [svg, size, path] of targets) {
  await writeFile(out(path), await png(svg, size));
  process.stdout.write(`✓ ${path}\n`);
}

const icoSizes = [16, 32, 48];
const icoImages = await Promise.all(icoSizes.map(async (size) => ({ size, data: await png('icon-small.svg', size) })));
await writeFile(out('src/app/favicon.ico'), ico(icoImages));
process.stdout.write('✓ src/app/favicon.ico\n');
