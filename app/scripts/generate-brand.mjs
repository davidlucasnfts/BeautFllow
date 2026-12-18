// Gera todos os arquivos da marca a partir da arte original do símbolo
// (docs/brand/simbolo-original.png: calendário âmbar com o S branco, fundo creme)
// e da fonte Cormorant Garamond (OFL).
// Uso (dentro de app/): node scripts/generate-brand.mjs
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const app = join(dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = join(app, "public");
const brandDir = join(app, "..", "docs", "brand");
const source = join(brandDir, "simbolo-original.png");
const fontfile = join(brandDir, "CormorantGaramond.ttf");

const AMBAR = "#eeb014";
const PRETO = "#151515";
const CREME = "#f8f5f0";
const AMBAR_ORIGINAL = "#fdb213"; // âmbar do corpo do calendário na arte original
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

// quadrado que contém o calendário inteiro (argolas e ponta do S) na arte 4096x4096
const SQUARE = { left: 640, top: 600, width: 2840, height: 2840 };

/** símbolo com fundo transparente, recortado no quadrado do calendário.
 *  erode: quanto recolher a borda das partes âmbar; as partes claras (argolas
 *  brancas) não recolhem, para não perderem o formato original */
async function buildMark(erode = 2) {
  const base = sharp(source).removeAlpha().extract(SQUARE);
  const { data, info } = await base.clone().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  // o fundo é o creme ligado às bordas da imagem: inundação a partir das
  // bordas, numa cópia sem o granulado (assim o miolo do S nunca vaza)
  const smooth = await base.clone().median(7).raw().toBuffer();
  const isCream = p =>
    Math.hypot(smooth[p * 3] - 250, smooth[p * 3 + 1] - 242, smooth[p * 3 + 2] - 231) < 12;
  const bg = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let top = 0;
  const push = p => {
    if (!bg[p] && isCream(p)) { bg[p] = 1; stack[top++] = p; }
  };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (top) {
    const p = stack[--top], x = p % w;
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (p >= w) push(p - w);
    if (p < w * (h - 1)) push(p + w);
  }
  const mask = Buffer.alloc(w * h);
  for (let p = 0; p < mask.length; p++) mask[p] = bg[p] ? 0 : 255;
  // recolhe a borda (tira o halo creme) e suaviza o contorno
  const shrink = n => {
    const img = sharp(mask, { raw: { width: w, height: h, channels: 1 } });
    // no sharp, dilate encolhe a área branca da máscara
    return (n > 0 ? img.dilate(n) : img)
      .blur(1.2)
      .extractChannel(0)
      .raw()
      .toBuffer();
  };
  const alpha = await shrink(erode);
  if (erode > 2) {
    const light = await shrink(0);
    // pixel claro (argola branca) usa a borda leve, o âmbar usa a recolhida
    for (let p = 0; p < alpha.length; p++) {
      const minC = Math.min(smooth[p * 3], smooth[p * 3 + 1], smooth[p * 3 + 2]);
      if (minC > 225) alpha[p] = light[p];
    }
  }
  return sharp(data, { raw: { width: w, height: h, channels: 3 } })
    .joinChannel(alpha, { raw: { width: w, height: h, channels: 1 } })
    .png()
    .toBuffer();
}

const mark = await buildMark();
// sobre o âmbar qualquer resto de creme na borda aparece: recolhe mais
const markOnAmber = await buildMark(8);
const resize = (size, img = mark) => sharp(img).resize(size, size).png().toBuffer();

/** ícone do celular (sem transparência): o calendário ocupa o ícone todo,
 *  o que sobra em volta é o próprio âmbar do calendário (sem fundo creme) */
async function fullBleed(size, scale) {
  const inner = Math.round(size * scale);
  const offset = Math.round((size - inner) / 2);
  return sharp({
    create: { width: size, height: size, channels: 4, background: AMBAR_ORIGINAL },
  })
    .composite([{ input: await resize(inner, markOnAmber), left: offset, top: offset }])
    .flatten({ background: AMBAR_ORIGINAL });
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
  const side = Math.round(meta.height * 1.85);
  const gap = Math.round(side * 0.16);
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
        top: Math.round((side - meta.height) / 2 + side * 0.04),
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
  [join(publicDir, "icon-512-maskable.png"), await fullBleed(512, 0.9)],
  [join(publicDir, "apple-touch-icon.png"), await fullBleed(180, 1)],
  [join(publicDir, "brand", "logo.png"), await lockup(PRETO)],
  // símbolo sozinho em alta, fundo transparente (redes, materiais)
  [join(brandDir, "simbolo.png"), sharp(await resize(1024))],
  // para material em fundo escuro (o app não usa)
  [join(brandDir, "logo-escuro.png"), await lockup(CREME)],
];

for (const [file, pipeline] of jobs) {
  const info = await pipeline.png().toFile(file);
  console.log("gerado:", file, `${info.width}x${info.height}`);
}
