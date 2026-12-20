// Ảnh chia sẻ 1200×630 JPEG cho Facebook và Zalo. Giá lấy lúc vẽ, không ghi số trong file.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';
import sharp from 'sharp';
import { ROOT } from './paths.js';
import { mediaDir } from './media.js';

const W = 1200;
const H = 630;
const FONT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fonts', 'NotoSans-Bold-vi.ttf');
const font = fs.existsSync(FONT) ? opentype.loadSync(FONT) : null;

const memory = new Map();

export async function renderShareCard({ name, priceLabel, image, strikeLabel = '', promoLabel = '' }) {
  const key = `${name}|${priceLabel}|${strikeLabel}|${promoLabel}|${String(image || '').split('?')[0]}`;
  if (memory.has(key)) return memory.get(key);
  const disk = path.join(os.tmpdir(), 'mq-share', Buffer.from(key).toString('base64url').slice(0, 80) + '.jpg');
  try {
    if (fs.existsSync(disk)) {
      const cached = fs.readFileSync(disk);
      if (cached.length > 800) {
        remember(key, cached);
        return cached;
      }
    }
  } catch { /* vẽ lại */ }
  const file = fileForSrc(image);
  let jpeg;
  try {
    jpeg = await compose(file, name, priceLabel, { strikeLabel, promoLabel });
  } catch {
    jpeg = file ? await plainJpeg(file) : null;
  }
  if (!jpeg) return null;
  remember(key, jpeg);
  try {
    fs.mkdirSync(path.dirname(disk), { recursive: true });
    fs.writeFileSync(disk, jpeg);
  } catch { /* bộ nhớ vẫn còn */ }
  return jpeg;
}

function remember(key, jpeg) {
  if (memory.size > 40) memory.delete(memory.keys().next().value);
  memory.set(key, jpeg);
}

async function compose(file, name, priceLabel, promo = {}) {
  const background = { r: 246, g: 239, b: 228 };
  const photo = file
    ? await sharp(file).resize(500, 540, { fit: 'contain', background }).png().toBuffer()
    : null;
  const svg = textSvg(name, priceLabel, promo);
  const layers = [];
  if (photo) layers.push({ input: photo, left: 48, top: 45 });
  if (svg) layers.push({ input: Buffer.from(svg) });
  return sharp({ create: { width: W, height: H, channels: 3, background } })
    .composite(layers)
    .jpeg({ quality: 82 })
    .toBuffer();
}

async function plainJpeg(file) {
  return sharp(file).resize(W, H, { fit: 'contain', background: { r: 246, g: 239, b: 228 } }).jpeg({ quality: 82 }).toBuffer();
}

function textSvg(name, priceLabel, { strikeLabel = '', promoLabel = '' } = {}) {
  if (!font) return '';
  const promo = !!(strikeLabel || promoLabel);
  // Có khuyến mãi: tên tối đa 2 dòng để giá, giá gốc gạch và nhãn giảm không chồng nhau và không tràn đáy ảnh.
  // Font ảnh chia sẻ không có dấu ':' nên đổi thành ' · ' để không hiện ô vuông.
  const safeName = String(name || 'Mộc Quả').replace(/\s*:\s*/g, ' · ');
  const lines = wrap(safeName, 46, 540).slice(0, 3);
  const title = lines.map((line, i) => glyph(line, 600, 210 + i * 58, 46, '#2C2118')).join('');
  const priceY = 210 + lines.length * 58 + 28;
  const priceText = String(priceLabel || '');
  const price = glyph(priceText, 600, priceY, 54, promo ? '#9B2C2C' : '#1E3A2F');
  let extra = '';
  if (strikeLabel) {
    const x = 600 + font.getAdvanceWidth(priceText, 54) + 22;
    const strike = String(strikeLabel);
    extra += glyph(strike, x, priceY - 4, 32, '#8A7B6C');
    const w = font.getAdvanceWidth(strike, 32);
    extra += `<line x1="${x.toFixed(1)}" y1="${(priceY - 15).toFixed(1)}" x2="${(x + w).toFixed(1)}" y2="${(priceY - 15).toFixed(1)}" stroke="#8A7B6C" stroke-width="3"/>`;
  }
  if (promoLabel) {
    const label = String(promoLabel);
    const size = 26;
    const w = font.getAdvanceWidth(label, size);
    const top = priceY + 22;
    extra += `<rect x="600" y="${top}" width="${(w + 36).toFixed(1)}" height="48" rx="24" fill="#F3E6C9"/>`;
    extra += glyph(label, 618, top + 34, size, '#7A4E12');
  }
  const mark = glyph('Mộc Quả', 600, 120, 28, '#5C6B4A');
  const sub = glyph('trái cây sấy', 600, 156, 20, '#7A6B5D');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
${mark}${sub}${title}${price}${extra}
</svg>`;
}

function glyph(text, x, y, size, fill) {
  if (!text) return '';
  const path = font.getPath(text, x, y, size);
  path.fill = fill;
  return path.toSVG(2);
}

function wrap(text, size, maxW) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && font.getAdvanceWidth(next, size) > maxW) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

function fileForSrc(src) {
  const bare = String(src || '').split('?')[0];
  if (bare.startsWith('/assets/')) {
    const file = path.join(ROOT, bare.replace(/^\/+/, ''));
    if (file.startsWith(ROOT) && fs.existsSync(file)) return file;
  }
  if (bare.startsWith('/media/')) {
    const name = path.basename(bare);
    const file = path.join(mediaDir(), name);
    if (fs.existsSync(file)) return file;
  }
  return '';
}
