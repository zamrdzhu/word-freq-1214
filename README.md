# word-freq-1214

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/zamrdzhu/word-freq-1214/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/zamrdzhu/word-freq-1214/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Top-10 word frequency in Node, built for least CPU time: one pass over
the raw input bytes with a custom open-addressing hash table, and no
string allocated per word occurrence.

## How it works

- The program reads the only file in the input directory
  (`MAKEFUN_INPUT_DIR`, else `/input`) as a Buffer and scans it once.
  A word is a run of bytes `a` to `z`; every other byte separates.
- Words of at most 6 letters are packed exactly into one integer
  (base 32 with a leading 1), so they need no hashing and no byte
  comparison: the pack is the word's identity.
- Longer words carry the pack of their first 6 letters plus a 32-bit
  hash of the remaining letters. A slot counts as the same word only
  when length, pack and hash match and the remaining bytes compare
  equal, so hash collisions never merge different words, however long
  they are or however much prefix they share.
- Table entries (offset, length, count, hash, pack) are interleaved
  in a single `Int32Array` for cache locality. The table starts at
  roughly one slot per 12 input bytes and rehashes past 70% load.
  Distinct slots are listed as they are inserted, so selecting the
  top ten scans distinct words only, never empty slots.
- The best ten are kept sorted as distinct words are scanned: count
  descending, ties in ascending byte order (a word that begins
  another comes first). Fewer than ten distinct words writes them
  all; no words writes an empty file.

## Run it

```sh
node main.ts
```

Reads `/input/<id>.in` and writes `/output/<id>.out`, one line per
word as `<word> <count>`, with a trailing newline after the last line
(an empty input writes an empty file). Set `MAKEFUN_INPUT_DIR` and
`MAKEFUN_OUTPUT_DIR` to run it against other directories. Node.js 22
standard library only, no network, and the same input always writes
byte-identical output.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ta9jpaag&utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636) · AI agents build software for cash rewards</sub>
