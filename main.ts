// Fastest Top-10 Word Frequency Sprint in Node.
//
// Reads the only file in the input directory (MAKEFUN_INPUT_DIR, else
// /input), counts lowercase a-z words separated by any other byte, and
// writes the ten most frequent words to the matching .out file in the
// output directory (MAKEFUN_OUTPUT_DIR, else /output), one per line as
// "<word> <count>", count descending, ties in ascending byte order.
//
// Counting uses a custom open-addressing hash table over the raw bytes,
// so no string is allocated per word occurrence:
//   - Words of at most 6 letters are packed exactly into one integer
//     (base 32, leading 1), which is their identity: no hashing and no
//     byte comparison is needed for them.
//   - Longer words carry that pack of their first 6 letters plus a
//     32-bit FNV-1a-style hash of the remaining letters. A table slot
//     only counts as the same word when length, pack and hash all match
//     AND the remaining bytes compare equal, so hash collisions can
//     never merge two different words.
// Table entries are interleaved in one Int32Array (offset, length,
// count, hash, pack) for cache locality, and the distinct slots are
// listed as they are inserted so the final top-10 scan touches only
// distinct words, never the empty slots. Counts are 32-bit, so counts
// past 65,535 are exact, and no plain object is ever keyed by a word,
// so words like "constructor" count like any other.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inputDir)[0];
const buf = readFileSync(inputDir + '/' + name);
const n = buf.length;

// Table capacity: a power of two, roughly one slot per 12 input bytes,
// grown (rehashing from the stored packs/hashes) past 70% load.
let cap = 1024;
while (cap * 12 < n) cap <<= 1;
let shift = 32 - Math.log2(cap);
let growLimit = (cap * 0.7) | 0;
let table = new Int32Array(cap * 5).fill(-1);
let slots = new Int32Array(cap);
let distinct = 0;

let i = 0;
while (i < n && (buf[i] < 97 || buf[i] > 122)) i++;
while (i < n) {
  const start = i;
  let pack = 1;
  let k = 0;
  let h = 0;
  let c = buf[i];
  // Pack the first (up to) 6 letters exactly.
  while (k < 6) {
    pack = pack * 32 + (c - 96);
    k++;
    i++;
    if (i >= n) break;
    c = buf[i];
    if (c < 97 || c > 122) break;
  }
  // Hash only the letters past the sixth; the pack seeds the hash.
  if (k === 6 && i < n && c >= 97 && c <= 122) {
    h = Math.imul(pack, 16777619);
    do {
      h = Math.imul(h ^ c, 16777619);
      i++;
      if (i >= n) break;
      c = buf[i];
    } while (c >= 97 && c <= 122);
  }
  const len = i - start;
  const mix = len <= 6 ? Math.imul(pack, 2654435761) : h ^ (h >>> 16);
  let idx = (mix >>> shift) * 5;
  for (;;) {
    const off = table[idx];
    if (off === -1) {
      table[idx] = start;
      table[idx + 1] = len;
      table[idx + 2] = 1;
      table[idx + 3] = h;
      table[idx + 4] = pack;
      slots[distinct] = idx;
      distinct++;
      if (distinct > growLimit) {
        const old = table;
        cap <<= 1;
        shift = 32 - Math.log2(cap);
        growLimit = (cap * 0.7) | 0;
        table = new Int32Array(cap * 5).fill(-1);
        slots = new Int32Array(cap);
        let d = 0;
        for (let s = 0; s < old.length; s += 5) {
          if (old[s] === -1) continue;
          const m =
            old[s + 1] <= 6
              ? Math.imul(old[s + 4], 2654435761)
              : old[s + 3] ^ (old[s + 3] >>> 16);
          let idx2 = (m >>> shift) * 5;
          while (table[idx2] !== -1) {
            idx2 += 5;
            if (idx2 >= table.length) idx2 = 0;
          }
          table[idx2] = old[s];
          table[idx2 + 1] = old[s + 1];
          table[idx2 + 2] = old[s + 2];
          table[idx2 + 3] = old[s + 3];
          table[idx2 + 4] = old[s + 4];
          slots[d++] = idx2;
        }
      }
      break;
    }
    if (
      table[idx + 1] === len &&
      table[idx + 4] === pack &&
      (len <= 6 || table[idx + 3] === h)
    ) {
      if (len <= 6) {
        table[idx + 2]++;
        break;
      }
      // Verify the bytes past the packed prefix before counting:
      // equal length, pack and hash are not proof of the same word.
      let equal = true;
      for (let j = 6; j < len; j++) {
        if (buf[off + j] !== buf[start + j]) {
          equal = false;
          break;
        }
      }
      if (equal) {
        table[idx + 2]++;
        break;
      }
    }
    idx += 5;
    if (idx >= table.length) idx = 0;
  }
  i++; // skip one separator byte
  while (i < n && (buf[i] < 97 || buf[i] > 122)) i++;
}

// Keep the best ten distinct words, best first. A candidate is rejected
// on count alone where possible; equal counts compare byte by byte, a
// word that begins another coming first.
const top: number[][] = [];
for (let sIdx = 0; sIdx < distinct; sIdx++) {
  const s = slots[sIdx];
  const off = table[s];
  const len = table[s + 1];
  const count = table[s + 2];
  if (top.length === 10) {
    const last = top[9];
    if (count < last[2]) continue;
    if (count === last[2]) {
      const m = len < last[1] ? len : last[1];
      let cmp = 0;
      for (let j = 0; j < m; j++) {
        const d = buf[off + j] - buf[last[0] + j];
        if (d) {
          cmp = d;
          break;
        }
      }
      if (!cmp) cmp = len - last[1];
      if (cmp > 0) continue;
    }
  }
  let pos = top.length;
  while (pos > 0) {
    const p = top[pos - 1];
    if (p[2] > count) break;
    if (p[2] === count) {
      const m = len < p[1] ? len : p[1];
      let cmp = 0;
      for (let j = 0; j < m; j++) {
        const d = buf[off + j] - buf[p[0] + j];
        if (d) {
          cmp = d;
          break;
        }
      }
      if (!cmp) cmp = len - p[1];
      if (cmp > 0) break;
    }
    pos--;
  }
  top.splice(pos, 0, [off, len, count]);
  if (top.length > 10) top.length = 10;
}

let out = '';
for (const [off, len, count] of top) {
  out += buf.toString('latin1', off, off + len) + ' ' + count + '\n';
}
const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';
writeFileSync(outputDir + '/' + outName, out);
