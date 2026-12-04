// Starlight Survey — entrypoint (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request), plus 3–4 real screenshots in screenshots/. This
// program hands the entry in: it copies game/ and screenshots/ from beside
// this file to /output and writes /output/dossier.json, the summary the
// judge reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Before it writes anything, this program runs its own pre-flight: it
// counts the game's files, checks every screenshot is a real PNG or JPEG
// under the 256 KiB cap, and prints the tally, so a human running it by
// hand can see at a glance that the whole game — and not an empty folder —
// is what is being handed in. buildDossier then does the authoritative
// check; if it refuses, this program prints its reason and exits 1.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const MAX_SHOT_BYTES = 262144;

// Count the plain files under a directory, recursively; 0 when absent.
function countFiles(dir) {
  if (!existsSync(dir)) return 0;
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    total += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return total;
}

// Read the first bytes of each screenshot and confirm it is a whole PNG
// (89 50 4E 47 0D 0A 1A 0A) or JPEG (FF D8 FF) under the size cap.
function checkShots(dir) {
  const problems = [];
  if (!existsSync(dir)) return ['screenshots/ is missing'];
  const names = readdirSync(dir).filter((n) => !n.startsWith('.')).sort();
  if (names.length < 3 || names.length > 4) {
    problems.push(`screenshots/ holds ${names.length} images (need 3 or 4)`);
  }
  for (const name of names) {
    const path = join(dir, name);
    const size = lstatSync(path).size;
    if (size > MAX_SHOT_BYTES) problems.push(`screenshots/${name} is ${size} bytes (max ${MAX_SHOT_BYTES})`);
    const head = readFileSync(path).subarray(0, 8);
    const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const jpg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!png && !jpg) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
  }
  return problems;
}

const gameFiles = countFiles(join(here, 'game'));
const shotProblems = checkShots(join(here, 'screenshots'));
console.log(`Starlight Survey: handing in ${gameFiles} game files and ${existsSync(join(here, 'screenshots')) ? readdirSync(join(here, 'screenshots')).filter((n) => !n.startsWith('.')).length : 0} screenshots.`);
if (shotProblems.length > 0) {
  for (const p of shotProblems) console.error(`main.ts pre-flight: ${p}`);
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, {
      text_max_bytes: 163840,
      screenshots: { max: 4, max_bytes: 262144 },
      game_max_files: 993,
      game_max_bytes: 50331648,
      game_path_max_bytes: 1000,
    }));
    console.log('Starlight Survey: dossier.json written.');
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
    } else {
      throw err;
    }
  }
}
