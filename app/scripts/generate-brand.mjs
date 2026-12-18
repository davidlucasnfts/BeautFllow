// Gera todos os arquivos da marca a partir de docs/brand/simbolo.png
// (símbolo original em preto e branco) e da fonte Cormorant Garamond (OFL).
// Uso (dentro de app/): node scripts/generate-brand.mjs
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const app = join(dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = join(app, "public");
const brandDir = join(app, "..", "docs", "brand");
const source = join(brandDir, "simbolo.png");
const fontfile = join(brandDir, "CormorantGaramond.ttf");

const AMBAR = "#eeb014";
const PRETO = "#151515";
const CREME = "#f8f5f0";
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };
// área do símbolo dentro da imagem original
const CROP = { left: 190, top: 170, width: 880, height: 880 };

const { width, height } = await sharp(source).metadata();
// o preto da imagem original vira a área pintada; o branco fica transparente
const alpha = await sharp(source)
  .greyscale()
  .negate()
  .linear(1.15, -10)
  .toColourspace("b-w")
  .raw()
  .toBuffer();

/** símbolo âmbar com o S creme sólido (remendo creme atrás do recorte) */
async function buildMark() {
  const painted = await sharp({
    create: { width, height, channels: 3, background: AMBAR },
  })
    .joinChannel(alpha, { raw: { width, height, channels: 1 } })
    .png()
    .toBuffer();
  const patch = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="880" height="880"><rect x="24" y="36" width="827" height="818" rx="275" fill="${CREME}"/></svg>`
  );
  return sharp({
    create: { width: 880, height: 880, channels: 4, background: CLEAR },
  })
    .composite([
      { input: patch },
      { input: await sharp(painted).extract(CROP).png().toBuffer() },
    ])
    .png()
    .toBuffer();
}

const mark = await buildMark();
const resize = size => sharp(mark).resize(size, size).png().toBuffer();

/** ícone sem cantos transparentes: o celular aplica o próprio recorte */
async function fullBleed(size, scale) {
  const inner = Math.round(size * scale);
  const offset = Math.round((size - inner) / 2);
  return sharp({
    create: { width: size, height: size, channels: 4, background: AMBAR },
  })
    .composite([{ input: await resize(inner), left: offset, top: offset }])
    .flatten({ background: AMBAR });
}

/** logo horizontal sem margem: símbolo + "StudioFlow" */
async function lockup(studioColor) {
  const text = await sharp({
    text: {
      text: `<span foreground="${studioColor}">Studio</span><span foreground="${AMBAR}">Flow</span>`,
      font: "Cormorant Garamond Bold 64",
      fontfile,
      rgba: true,
      dpi: 300,
    },
  })
    .png()
    .toBuffer();
  const meta = await sharp(text).metadata();
  const side = Math.round(meta.height * 1.75);
  const gap = Math.round(side * 0.24);
  const full = await sharp({
    create: {
      width: side + gap + meta.width,
      height: side,
      channels: 4,
      background: CLEAR,
    },
  })
    .composite([
      { input: await resize(side), left: 0, top: 0 },
      {
        input: text,
        left: side + gap,
        top: Math.round((side - meta.height) / 2),
      },
    ])
    .png()
    .toBuffer();
  return sharp(full).resize({ height: 200 }).png();
}

const jobs = [
  [join(publicDir, "favicon-32.png"), sharp(await resize(32))],
  [join(publicDir, "icon-192.png"), sharp(await resize(192))],
  [join(publicDir, "icon-512.png"), sharp(await resize(512))],
  [join(publicDir, "icon-512-maskable.png"), await fullBleed(512, 0.78)],
  [join(publicDir, "apple-touch-icon.png"), await fullBleed(180, 0.9)],
  [join(publicDir, "brand", "logo.png"), await lockup(PRETO)],
  // para material em fundo escuro (o app não usa)
  [join(brandDir, "logo-escuro.png"), await lockup(CREME)],
];

for (const [file, pipeline] of jobs) {
  const info = await pipeline.png().toFile(file);
  console.log("gerado:", file, `${info.width}x${info.height}`);
}
