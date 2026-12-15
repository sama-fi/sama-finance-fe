/**
 * Minimal QR encoder, written out so no library is needed. It covers what the Receive screen needs: a short UTF-8
 * string (a Solana address, up to 62 bytes) as a version 4, error-correction level M, mask 0 symbol. Level M leaves
 * room for a logo over the middle. Anything longer returns null and the screen shows the address as text only.
 */
export const QR_SIZE = 33;
const SIZE = QR_SIZE;
const BLOCKS = 2;
const BLOCK_DATA = 32;
const DATA_WORDS = BLOCKS * BLOCK_DATA;
const EC_WORDS = 18; // per block
const MAX_BYTES = 62;
const FORMAT_BITS = 0x5412; // level M, mask 0, with its BCH code and XOR mask applied

const mul = (a: number, b: number): number => {
  let r = 0;
  for (let i = 7; i >= 0; i--) {
    r = (r << 1) ^ ((r >>> 7) * 0x11d);
    r ^= ((b >>> i) & 1) * a;
  }
  return r & 0xff;
};

function reedSolomon(data: number[]): number[] {
  const divisor = new Array<number>(EC_WORDS).fill(0);
  divisor[EC_WORDS - 1] = 1;
  let root = 1;
  for (let i = 0; i < EC_WORDS; i++) {
    for (let j = 0; j < EC_WORDS; j++) {
      divisor[j] = mul(divisor[j]!, root);
      if (j + 1 < EC_WORDS) divisor[j]! ^= divisor[j + 1]!;
    }
    root = mul(root, 2);
  }
  const rest = new Array<number>(EC_WORDS).fill(0);
  for (const byte of data) {
    const factor = byte ^ rest.shift()!;
    rest.push(0);
    divisor.forEach((c, i) => (rest[i]! ^= mul(c, factor)));
  }
  return rest;
}

/** Rows of dark (true) and light (false) modules, or null when the text does not fit. */
export function qrMatrix(text: string): boolean[][] | null {
  const bytes = [...new TextEncoder().encode(text)];
  if (bytes.length === 0 || bytes.length > MAX_BYTES) return null;

  // Bit stream: mode 0100, 8-bit length, the bytes, terminator, padding to 55 codewords.
  const bits: number[] = [];
  const push = (value: number, count: number) => {
    for (let i = count - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  push(0b0100, 4);
  push(bytes.length, 8);
  bytes.forEach((b) => push(b, 8));
  push(0, Math.min(4, DATA_WORDS * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const words: number[] = [];
  for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let pad = 0xec; words.length < DATA_WORDS; pad ^= 0xec ^ 0x11) words.push(pad);
  // Two blocks, interleaved: data words first, then the error-correction words.
  const blocks = [words.slice(0, BLOCK_DATA), words.slice(BLOCK_DATA)];
  const ec = blocks.map(reedSolomon);
  const all: number[] = [];
  for (let i = 0; i < BLOCK_DATA; i++) blocks.forEach((b) => all.push(b[i]!));
  for (let i = 0; i < EC_WORDS; i++) ec.forEach((b) => all.push(b[i]!));

  const m: boolean[][] = Array.from({ length: SIZE }, () => new Array<boolean>(SIZE).fill(false));
  const fixed: boolean[][] = Array.from({ length: SIZE }, () => new Array<boolean>(SIZE).fill(false));
  const set = (x: number, y: number, dark: boolean) => {
    m[y]![x] = dark;
    fixed[y]![x] = true;
  };

  for (let i = 0; i < SIZE; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  const finder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        set(x, y, d !== 2 && d !== 4);
      }
  };
  finder(3, 3);
  finder(SIZE - 4, 3);
  finder(3, SIZE - 4);
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) set(26 + dx, 26 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);

  const bit = (i: number) => ((FORMAT_BITS >>> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6));
  set(8, 8, bit(7));
  set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(SIZE - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, SIZE - 15 + i, bit(i));
  set(8, SIZE - 8, true);

  // Zig-zag placement from the bottom right, two columns at a time, skipping the timing column.
  let n = 0;
  for (let right = SIZE - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < SIZE; vert++)
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? SIZE - 1 - vert : vert;
        if (!fixed[y]![x]! && n < all.length * 8) {
          m[y]![x] = ((all[n >>> 3]! >>> (7 - (n & 7))) & 1) === 1;
          n++;
        }
      }
  }
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) if (!fixed[y]![x]! && (x + y) % 2 === 0) m[y]![x] = !m[y]![x];
  return m;
}
