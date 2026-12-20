import { deflateSync } from "node:zlib";

export interface OgReportCardInput {
  totalCurrentMonthlyCost: number;
  totalOptimizedMonthlyCost: number;
  totalMonthlySavings: number;
  totalAnnualSavings: number;
  savingsPercentage: number;
  workloadCount: number;
}

const WIDTH = 1200;
const HEIGHT = 630;

// Clean 5x7 uppercase/symbol bitmap glyphs for crisp dependency-free PNG rendering
const FONT_5X7: Readonly<Record<string, readonly string[]>> = {
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  "$": ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "00110", "00100", "01000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "/": ["00001", "00010", "00100", "00100", "01000", "10000", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  "|": ["00100", "00100", "00100", "00100", "00100", "00100", "00100"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
};

type Rgb = readonly [number, number, number];

function formatUsdCompact(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    const byte = buffer[i] ?? 0;
    c = (CRC_TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, data: Uint8Array): Buffer {
  const typeBytes = Buffer.from(type, "ascii");
  const lengthBuf = Buffer.alloc(4);
  lengthBuf.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBytes, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lengthBuf, typeBytes, data, crcBuf]);
}

function encodeRgbaPng(width: number, height: number, pixels: Uint8Array): Buffer {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);

  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type 0 (None)
    const srcStart = y * stride;
    raw.set(pixels.subarray(srcStart, srcStart + stride), rowStart + 1);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = deflateSync(raw, { level: 6 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function fillRect(
  pixels: Uint8Array,
  x: number,
  y: number,
  w: number,
  h: number,
  color: Rgb
): void {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(WIDTH, Math.ceil(x + w));
  const y1 = Math.min(HEIGHT, Math.ceil(y + h));

  for (let py = y0; py < y1; py += 1) {
    for (let px = x0; px < x1; px += 1) {
      const idx = (py * WIDTH + px) * 4;
      pixels[idx] = color[0];
      pixels[idx + 1] = color[1];
      pixels[idx + 2] = color[2];
      pixels[idx + 3] = 255;
    }
  }
}

function drawRoundedCard(
  pixels: Uint8Array,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: Rgb,
  border: Rgb
): void {
  fillRect(pixels, x, y, w, h, border);
  fillRect(pixels, x + 2, y + 2, w - 4, h - 4, fill);
}

function drawText(
  pixels: Uint8Array,
  text: string,
  startX: number,
  startY: number,
  scale: number,
  color: Rgb
): void {
  const upper = text.toUpperCase();
  const charAdvance = 6 * scale;

  for (let i = 0; i < upper.length; i += 1) {
    const ch = upper[i] ?? " ";
    const glyph = FONT_5X7[ch] ?? FONT_5X7[" "]!;
    const gx = startX + i * charAdvance;

    for (let row = 0; row < 7; row += 1) {
      const rowBits = glyph[row] ?? "00000";
      for (let col = 0; col < 5; col += 1) {
        if (rowBits[col] === "1") {
          fillRect(
            pixels,
            gx + col * scale,
            startY + row * scale,
            scale,
            scale,
            color
          );
        }
      }
    }
  }
}

function measureTextWidth(text: string, scale: number): number {
  if (!text) return 0;
  return (text.length * 6 - 1) * scale;
}

function fitTextScale(
  text: string,
  maxWidth: number,
  preferredScale: number,
  minScale = 2
): number {
  for (let scale = preferredScale; scale >= minScale; scale -= 1) {
    if (measureTextWidth(text, scale) <= maxWidth) {
      return scale;
    }
  }
  return minScale;
}

export function generateReportOgPng(report: OgReportCardInput): Buffer {
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);

  const bg: Rgb = [15, 23, 42]; // slate-900
  const panelBg: Rgb = [30, 41, 59]; // slate-800
  const panelBorder: Rgb = [51, 65, 85]; // slate-700
  const heroBg: Rgb = [17, 36, 48];
  const heroBorder: Rgb = [16, 185, 129]; // emerald-500
  const accentIndigo: Rgb = [99, 102, 241];
  const accentEmerald: Rgb = [52, 211, 153];
  const textWhite: Rgb = [248, 250, 252];
  const textMuted: Rgb = [148, 163, 184];

  // Background & top accent bar
  fillRect(pixels, 0, 0, WIDTH, HEIGHT, bg);
  fillRect(pixels, 0, 0, WIDTH / 2, 10, accentIndigo);
  fillRect(pixels, WIDTH / 2, 0, WIDTH / 2, 10, accentEmerald);

  // Percentage badge on top right
  const pctText = `${report.savingsPercentage.toFixed(1)}% SAVED`;
  const pctScale = 4;
  const pctWidth = measureTextWidth(pctText, pctScale);
  const badgeW = pctWidth + 44;
  drawRoundedCard(
    pixels,
    WIDTH - 64 - badgeW,
    38,
    badgeW,
    48,
    [6, 78, 59],
    accentEmerald
  );
  drawText(
    pixels,
    pctText,
    WIDTH - 64 - badgeW + 22,
    48,
    pctScale,
    accentEmerald
  );

  // Header
  const headerText = "METERLINE  |  LLM COST OPTIMIZER";
  const headerScale = fitTextScale(headerText, WIDTH - 128 - badgeW - 24, 3, 2);
  drawText(pixels, headerText, 64, 52, headerScale, accentIndigo);

  // Hero Estimated Monthly Savings Panel
  drawRoundedCard(pixels, 64, 118, WIDTH - 128, 218, heroBg, heroBorder);
  drawText(pixels, "ESTIMATED MONTHLY SAVINGS", 100, 148, 4, textMuted);

  const savingsStr = `${formatUsdCompact(report.totalMonthlySavings)}/MO`;
  const heroScale = fitTextScale(savingsStr, WIDTH - 200, 10, 4);
  drawText(pixels, savingsStr, 100, 206, heroScale, accentEmerald);

  // Bottom 3 metric cards
  const cardGap = 24;
  const cardWidth = Math.floor((WIDTH - 128 - cardGap * 2) / 3);
  const cardY = 368;
  const cardH = 160;

  const cards = [
    {
      label: "CURRENT SPEND",
      value: `${formatUsdCompact(report.totalCurrentMonthlyCost)}/MO`,
      color: textWhite,
    },
    {
      label: "OPTIMIZED SPEND",
      value: `${formatUsdCompact(report.totalOptimizedMonthlyCost)}/MO`,
      color: accentEmerald,
    },
    {
      label: "ANNUAL SAVINGS",
      value: `${formatUsdCompact(report.totalAnnualSavings)}/YR`,
      color: [165, 180, 252] as Rgb,
    },
  ];

  cards.forEach((card, index) => {
    const cx = 64 + index * (cardWidth + cardGap);
    drawRoundedCard(pixels, cx, cardY, cardWidth, cardH, panelBg, panelBorder);
    drawText(pixels, card.label, cx + 24, cardY + 28, 3, textMuted);
    const valScale = fitTextScale(card.value, cardWidth - 48, 4, 2);
    drawText(pixels, card.value, cx + 24, cardY + 86, valScale, card.color);
  });

  // Footer
  const workloadWord = report.workloadCount === 1 ? "WORKLOAD" : "WORKLOADS";
  drawText(
    pixels,
    `${report.workloadCount} ${workloadWord} ANALYZED  |  DETERMINISTIC PUBLIC REPORT`,
    64,
    562,
    3,
    textMuted
  );

  return encodeRgbaPng(WIDTH, HEIGHT, pixels);
}
