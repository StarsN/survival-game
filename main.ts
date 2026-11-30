// Emberwild — the hand-in (Node 22, standard library only). The game is this
// directory's game/ folder, plain static files a desktop browser loads offline,
// and the program hands it in: it copies game/ and screenshots/ beside this file
// to /output and writes /output/dossier.json, the summary the judge reads, with
// the vendored make.fun library. Nothing here waits, fetches, or runs a server:
// strictly synchronous copies and one dossier write, so the run finishes in
// well under the grader's ten seconds.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, chmodSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The grader hands us an empty /output; a local re-run clears only our own entries.
mkdirSync(out, { recursive: true });
for (const name of ['game', 'screenshots']) {
  const target = join(out, name);
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
}
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
// A file copied out of the read-only repository keeps its read-only mode; make
// the copies writable so nothing downstream trips over their permissions.
for (const name of ['game', 'screenshots']) {
  chmodSync(join(out, name), 0o755);
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse
// an entry the scorer would refuse (more than 4 screenshots or one over 256 KiB;
// more than 993 files in game/ or 48 MiB of game files in all).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).length;
  console.log(`main.ts: handed in game/ + ${shots} screenshots, dossier.json ${dossier.length} bytes`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
