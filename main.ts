// THE WORLD — one day's news in one picture.
// A program that draws the front page of Monday 7 December 2026 and writes it to
// /output/entry.png. Node 22, standard library only: no network, no fonts on disk,
// no randomness, no clock. The picture is drawn pixel by pixel from a small 5x7
// bitmap font and plain shapes, then packed as a PNG by hand (zlib + CRC32).
// Run it twice and the two files are byte-identical.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

// ---------------------------------------------------------------------------
// 5x7 bitmap font. Each glyph is 7 rows; each row is 5 bits, bit 4 is the
// leftmost pixel. Only capitals, digits and common punctuation: every string
// the program draws is upper-cased and normalised before it is rendered.
// ---------------------------------------------------------------------------
type Glyph = readonly number[];

const FONT: Record<string, Glyph> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 21, 10],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14],
  '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 2, 4, 8, 31],
  '3': [31, 2, 4, 2, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2],
  '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14],
  '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14],
  '9': [14, 17, 17, 15, 1, 2, 12],
  ' ': [0, 0, 0, 0, 0, 0, 0],
  '.': [0, 0, 0, 0, 0, 12, 12],
  ',': [0, 0, 0, 0, 12, 4, 8],
  ':': [0, 12, 12, 0, 12, 12, 0],
  ';': [0, 12, 12, 0, 12, 4, 8],
  '!': [4, 4, 4, 4, 4, 0, 4],
  '?': [14, 17, 1, 2, 4, 0, 4],
  "'": [4, 4, 8, 0, 0, 0, 0],
  '"': [10, 10, 10, 0, 0, 0, 0],
  '-': [0, 0, 0, 14, 0, 0, 0],
  '(': [2, 4, 8, 8, 8, 4, 2],
  ')': [8, 4, 2, 2, 2, 4, 8],
  '/': [1, 1, 2, 4, 8, 16, 16],
  '%': [25, 25, 2, 4, 8, 19, 19],
  '&': [12, 18, 20, 8, 21, 18, 13],
  '+': [0, 4, 4, 14, 4, 4, 0],
  '=': [0, 0, 31, 0, 31, 0, 0],
  '$': [4, 15, 20, 14, 5, 30, 4],
  '*': [0, 4, 21, 14, 21, 4, 0],
  '#': [10, 10, 31, 10, 31, 10, 10],
  '•': [0, 0, 4, 14, 14, 4, 0],
};

const BLANK: Glyph = [0, 0, 0, 0, 0, 0, 0];

// ---------------------------------------------------------------------------
// Canvas: a plain RGB buffer, 1024 by 1024.
// ---------------------------------------------------------------------------
export const W = 1024;
export const H = 1024;

type RGB = readonly [number, number, number];

const PAPER: RGB = [247, 242, 230];
const CARD: RGB = [255, 253, 246];
const INK: RGB = [26, 26, 26];
const NAVY: RGB = [20, 38, 77];
const RED: RGB = [179, 38, 30];
const GOLD: RGB = [201, 162, 39];
const SKY: RGB = [183, 211, 230];
const TEAL: RGB = [15, 118, 110];
const GREEN: RGB = [46, 125, 50];
const SLATE: RGB = [90, 96, 110];
const RULE: RGB = [120, 112, 96];

const px = new Uint8Array(W * H * 3);

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

function fill(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * W + xx) * 3;
      px[i] = c[0];
      px[i + 1] = c[1];
      px[i + 2] = c[2];
    }
  }
}

function hline(x: number, y: number, w: number, c: RGB, t = 1): void {
  fill(x, y, w, t, c);
}

function vline(x: number, y: number, h: number, c: RGB, t = 1): void {
  fill(x, y, t, h, c);
}

function outline(x: number, y: number, w: number, h: number, c: RGB, t = 1): void {
  hline(x, y, w, c, t);
  hline(x, y + h - t, w, c, t);
  vline(x, y, h, c, t);
  vline(x + w - t, y, h, c, t);
}

function disc(cx: number, cy: number, r: number, c: RGB): void {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    hline(cx - dx, cy + dy, dx * 2 + 1, c);
  }
}

function halfDisc(cx: number, cy: number, r: number, c: RGB): void {
  for (let dy = -r; dy <= 0; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    hline(cx - dx, cy + dy, dx * 2 + 1, c);
  }
}

function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    setPixel(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function triangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minX = Math.min(x0, x1, x2);
  const maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  const d = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number =>
    (cx - bx) * (ay - by) - (ax - bx) * (cy - by);
  const area = d(x0, y0, x1, y1, x2, y2);
  if (area === 0) return;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const w0 = d(x1, y1, x2, y2, x, y);
      const w1 = d(x2, y2, x0, y0, x, y);
      const w2 = d(x0, y0, x1, y1, x, y);
      const inside = area > 0 ? w0 >= 0 && w1 >= 0 && w2 >= 0 : w0 <= 0 && w1 <= 0 && w2 <= 0;
      if (inside) setPixel(x, y, c);
    }
  }
}

// ---------------------------------------------------------------------------
// Text. Every string is normalised to the font's alphabet first.
// ---------------------------------------------------------------------------
function normalise(s: string): string {
  return s
    .toUpperCase()
    .replace(/[’‘]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/[^A-Z0-9 .,;:!?'"()/%&+=$*#•-]/g, ' ');
}

function charWidth(scale: number): number {
  return 5 * scale + scale;
}

function textWidth(s: string, scale: number): number {
  const t = normalise(s);
  if (t.length === 0) return 0;
  return t.length * charWidth(scale) - scale;
}

function drawChar(ch: string, x: number, y: number, scale: number, c: RGB): void {
  const g = FONT[ch] ?? BLANK;
  for (let row = 0; row < 7; row++) {
    const bits = g[row]!;
    for (let col = 0; col < 5; col++) {
      if ((bits >> (4 - col)) & 1) fill(x + col * scale, y + row * scale, scale, scale, c);
    }
  }
}

function drawText(s: string, x: number, y: number, scale: number, c: RGB): void {
  const t = normalise(s);
  for (let i = 0; i < t.length; i++) drawChar(t[i]!, x + i * charWidth(scale), y, scale, c);
}

function drawTextCentred(s: string, cx: number, y: number, scale: number, c: RGB): void {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}

/** Split a string into lines that fit maxW pixels at this scale. */
function wrap(s: string, scale: number, maxW: number): string[] {
  const words = normalise(s).split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur === '' ? w : `${cur} ${w}`;
    if (textWidth(next, scale) <= maxW || cur === '') cur = next;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

function drawPara(s: string, x: number, y: number, scale: number, maxW: number, c: RGB, leading?: number): number {
  const lines = wrap(s, scale, maxW);
  const lh = 7 * scale + (leading ?? scale);
  lines.forEach((ln, i) => drawText(ln, x, y + i * lh, scale, c));
  return y + lines.length * lh;
}

// ---------------------------------------------------------------------------
// PNG encoder: truecolour, filter 0 on every scanline, zlib level 9.
// The same pixels always compress to the same bytes.
// ---------------------------------------------------------------------------
const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}

function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// The gate's limits, checked here in plain words so a local run shows a
// problem before anything is submitted. Nothing here changes the picture.
function checkLimits(file: string): void {
  const buf = readFileSync(file);
  const problems: string[] = [];
  if (buf.length > 1048576) problems.push(`entry.png is ${buf.length} bytes (max 1048576)`);
  const isPng = buf.length >= 24 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (!isPng) problems.push('entry.png is not a PNG');
  else {
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    if (w !== W || h !== H) problems.push(`entry.png is ${w}x${h} (expected ${W}x${H})`);
  }
  for (const p of problems) console.error(`gate: ${p}`);
}

// ---------------------------------------------------------------------------
// Pictures. Each story gets one small drawn scene built from the same plain
// shapes: a parliament house for the lead, and a simple emblem per card.
// ---------------------------------------------------------------------------

/** The lead picture: a parliament building under a morning sun, two flags. */
function drawLeadScene(x: number, y: number, w: number, h: number): void {
  fill(x, y, w, h, SKY);
  disc(x + w - 78, y + 52, 34, GOLD);
  disc(x + w - 78, y + 52, 26, [232, 196, 90]);
  // distant skyline
  fill(x + 18, y + h - 118, 60, 44, SLATE);
  fill(x + 92, y + h - 138, 44, 64, SLATE);
  fill(x + 430, y + h - 108, 66, 34, SLATE);
  // the parliament house: base, columns, dome
  const bx = x + 130;
  const by = y + h - 108;
  fill(bx, by, 260, 26, CARD);
  fill(bx + 8, by - 66, 244, 66, [238, 232, 216]);
  for (let i = 0; i < 6; i++) fill(bx + 22 + i * 40, by - 58, 14, 58, CARD);
  fill(bx, by - 74, 260, 10, NAVY);
  halfDisc(bx + 130, by - 74, 44, NAVY);
  // flag poles and flags
  vline(bx + 30, by - 128, 54, INK, 3);
  fill(bx + 33, by - 128, 34, 20, [0, 56, 184]);
  fill(bx + 33, by - 108, 34, 6, CARD);
  vline(bx + 216, by - 128, 54, INK, 3);
  fill(bx + 219, by - 128, 34, 20, CARD);
  fill(bx + 219, by - 114, 34, 6, [0, 56, 184]);
  // steps and ground
  fill(x, y + h - 82, w, 10, [214, 205, 184]);
  fill(x, y + h - 72, w, 72, [168, 158, 132]);
  hline(x, y + h - 82, w, INK, 2);
}

/** One emblem per card, drawn white on the card's colour band. */
function drawEmblem(kind: string, x: number, y: number, s: number, c: RGB): void {
  if (kind === 'mountain') {
    triangle(x, y + 44 * s, x + 22 * s, y + 6 * s, x + 44 * s, y + 44 * s, c);
    triangle(x + 26 * s, y + 44 * s, x + 46 * s, y + 16 * s, x + 64 * s, y + 44 * s, c);
    disc(x + 58 * s, y + 10 * s, 7 * s, c);
  } else if (kind === 'phone') {
    fill(x + 14 * s, y + 2 * s, 34 * s, 52 * s, c);
    fill(x + 18 * s, y + 8 * s, 26 * s, 36 * s, NAVY);
    line(x + 8 * s, y + 56 * s, x + 56 * s, y, RED);
  } else if (kind === 'trophy') {
    fill(x + 22 * s, y + 4 * s, 20 * s, 26 * s, c);
    fill(x + 12 * s, y + 4 * s, 10 * s, 16 * s, c);
    fill(x + 42 * s, y + 4 * s, 10 * s, 16 * s, c);
    fill(x + 30 * s, y + 30 * s, 4 * s, 12 * s, c);
    fill(x + 20 * s, y + 42 * s, 24 * s, 6 * s, c);
    disc(x + 32 * s, y + 16 * s, 6 * s, NAVY);
  } else if (kind === 'cross') {
    fill(x + 26 * s, y + 4 * s, 12 * s, 48 * s, c);
    fill(x + 8 * s, y + 16 * s, 48 * s, 12 * s, c);
  } else if (kind === 'alert') {
    triangle(x + 32 * s, y + 4 * s, x + 4 * s, y + 52 * s, x + 60 * s, y + 52 * s, c);
    fill(x + 29 * s, y + 20 * s, 6 * s, 18 * s, NAVY);
    fill(x + 29 * s, y + 42 * s, 6 * s, 6 * s, NAVY);
  } else if (kind === 'dome') {
    fill(x + 8 * s, y + 34 * s, 48 * s, 18 * s, c);
    disc(x + 32 * s, y + 34 * s, 20 * s, c);
    fill(x + 12 * s, y + 34 * s, 40 * s, 6 * s, c);
    fill(x + 30 * s, y + 10 * s, 4 * s, 6 * s, c);
    disc(x + 32 * s, y + 8 * s, 3 * s, c);
  }
}

// ---------------------------------------------------------------------------
// The day's stories, as reported on Monday 7 December 2026.
// ---------------------------------------------------------------------------
interface Story {
  kicker: string;
  headline: string;
  body: string;
  band: RGB;
  emblem: string;
}

const LEAD = {
  kicker: 'ISRAEL — POLITICS',
  headline: 'EISENKOT FORMS NEW GOVERNMENT',
  deck: 'EX-ARMY CHIEF SET TO UNSEAT NETANYAHU',
  body: "Former army chief Gadi Eisenkot announced a new coalition on Monday, winning backing to form a government and end Benjamin Netanyahu's long run as prime minister.",
};

const STORIES: Story[] = [
  {
    kicker: 'PAKISTAN',
    headline: 'MINE ATTACK KILLS 8',
    body: 'Gunmen stormed a mine in Balochistan; eight hostages were killed.',
    band: [122, 72, 32],
    emblem: 'mountain',
  },
  {
    kicker: 'TECHNOLOGY',
    headline: 'META REMOVES 1.5M TEENS',
    body: "Australia's under-16s ban led Meta to remove 1.5m accounts.",
    band: TEAL,
    emblem: 'phone',
  },
  {
    kicker: 'ENGLAND',
    headline: 'CITY LEADERS KNEW OF SCHEME',
    body: "A 958-page ruling says the club's top officials knew.",
    band: [90, 96, 110],
    emblem: 'trophy',
  },
  {
    kicker: 'AFRICA',
    headline: 'EBOLA WORKERS KILLED IN CONGO',
    body: 'Two men carrying Ebola supplies were killed in an attack, WHO said.',
    band: GREEN,
    emblem: 'cross',
  },
  {
    kicker: 'NIGERIA',
    headline: 'ATTACK TOLL RISES TO 80',
    body: 'Central Nigeria attack toll rises to 80.',
    band: [146, 64, 14],
    emblem: 'alert',
  },
  {
    kicker: 'UNITED STATES',
    headline: 'SCHUMER TO STAND DOWN',
    body: 'Senator Chuck Schumer will not seek reelection in 2028.',
    band: NAVY,
    emblem: 'dome',
  },
];

const SPORT_LINE =
  'SPORT — VERSTAPPEN WINS ABU DHABI FINALE • CHESS: GUKESH-SINDAROV DRAW GAME 10 • NZ SEVENS BEAT AUSTRALIA 41-10 IN CAPE TOWN';

// ---------------------------------------------------------------------------
// Layout: a newspaper front page, 1024 by 1024.
// ---------------------------------------------------------------------------
function drawMasthead(): void {
  drawTextCentred('THE WORLD', W / 2, 34, 9, NAVY);
  hline(W / 2 - 130, 112, 260, GOLD, 4);
  drawTextCentred('MONDAY, 7 DECEMBER 2026', W / 2, 126, 3, INK);
  drawTextCentred('ONE DAY IN ONE PICTURE', W / 2, 154, 2, RED);
}

function drawLead(): void {
  const x = 32;
  const y = 184;
  const w = 960;
  const h = 268;
  fill(x, y, w, h, CARD);
  outline(x, y, w, h, INK, 2);
  drawLeadScene(x + 2, y + 2, 524, h - 4);
  vline(x + 528, y + 2, h - 4, INK, 2);
  const tx = x + 550;
  const tw = 388;
  drawText(LEAD.kicker, tx, y + 16, 2, RED);
  hline(tx, y + 38, tw, RULE, 1);
  const afterHead = drawPara(LEAD.headline, tx, y + 52, 4, tw, NAVY, 4);
  const afterDeck = drawPara(LEAD.deck, tx, afterHead + 10, 2, tw, INK, 2);
  drawPara(LEAD.body, tx, afterDeck + 12, 2, tw, INK, 2);
}

function drawCard(s: Story, x: number, y: number, w: number, h: number): void {
  fill(x, y, w, h, CARD);
  outline(x, y, w, h, INK, 2);
  // Colour chip with the story's emblem, top left; the kicker sits beside it
  // so no headline line ever runs underneath the picture.
  fill(x + 10, y + 10, 68, 60, s.band);
  drawEmblem(s.emblem, x + 12, y + 12, 1, CARD);
  drawText(s.kicker, x + 88, y + 18, 2, RED);
  hline(x + 88, y + 40, w - 100, RULE, 1);
  const afterHead = drawPara(s.headline, x + 12, y + 78, 3, w - 24, NAVY, 3);
  drawPara(s.body, x + 12, afterHead + 8, 2, w - 24, INK, 1);
}

function drawCards(): void {
  const w = 309;
  const h = 190;
  const xs = [32, 357, 682];
  const ys = [480, 682];
  STORIES.forEach((s, i) => {
    const cx = xs[i % 3]!;
    const cy = ys[Math.floor(i / 3)]!;
    drawCard(s, cx, cy, w, h);
  });
}

function drawSport(): void {
  const y = 884;
  const h = 72;
  fill(32, y, 960, h, NAVY);
  const lines = wrap(SPORT_LINE, 2, 920);
  lines.forEach((ln, i) => drawTextCentred(ln, W / 2, y + 12 + i * 26, 2, CARD));
}

function drawFooter(): void {
  drawTextCentred("THE DAY'S NEWS AS REPORTED ON MONDAY 7 DECEMBER 2026", W / 2, 960, 2, INK);
  drawTextCentred('DRAWN FROM THE DAY’S REPORTS', W / 2, 980, 2, SLATE);
}

// ---------------------------------------------------------------------------
// Main: draw, encode, write, check.
// ---------------------------------------------------------------------------
function main(): void {
  fill(0, 0, W, H, PAPER);
  outline(10, 10, W - 20, H - 20, INK, 3);
  outline(18, 18, W - 36, H - 36, RULE, 1);
  drawMasthead();
  drawLead();
  hline(32, 464, 960, INK, 2);
  hline(32, 468, 960, RULE, 1);
  drawCards();
  drawSport();
  drawFooter();

  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? process.env.OUTPUT_DIR ?? '/output';
  mkdirSync(outDir, { recursive: true });
  const file = join(outDir, 'entry.png');
  const png = encodePNG();
  writeFileSync(file, png);
  console.log(`wrote ${file} (${png.length} bytes, ${W}x${H})`);
  checkLimits(file);
}

main();
