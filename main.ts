// Banner of the Hollow Vale — hand-in program for the make.fun
// turn-based tactics bounty.
//
// The game is the static site under game/ (index.html plus ES modules, no
// build step, no network). This program copies game/ and screenshots/ from
// beside this file into the output directory and writes dossier.json there
// with the vendored make.fun library — the summary the judge reads.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:      node serve.ts --port 8902   then open the printed address

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps: 3-4 screenshots of at most 256 KiB, game/ within its
// file and byte budgets, and the dossier text capped for the judge view.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryTree(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(here, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shots = join(here, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(outputDir, 'screenshots'), { recursive: true });
  }
}

function writeDossier(): boolean {
  try {
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
    return true;
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: dossier refused — ${err.message}`);
    console.error('main.ts: check screenshots/ (3-4 images, each at most 256 KiB) and game/ size, then run again.');
    process.exitCode = 1;
    return false;
  }
}

// A quick preflight so a missing or oversized screenshot is named here, in
// plain words, instead of surfacing only as a dossier refusal.
function preflightScreenshots(): string[] {
  const dir = join(here, 'screenshots');
  if (!existsSync(dir)) return ['screenshots/ is missing — the entry needs 3 or 4 images'];
  const images = readdirSync(dir).filter((name) => !name.startsWith('.'));
  const problems: string[] = [];
  if (images.length < 3 || images.length > 4) {
    problems.push(`screenshots/ holds ${images.length} images — the gate wants 3 or 4`);
  }
  for (const name of images) {
    const bytes = statSync(join(dir, name)).size;
    if (bytes > caps.screenshots.max_bytes) {
      problems.push(`screenshots/${name} is ${bytes} bytes — over the 256 KiB cap`);
    }
  }
  return problems;
}

const problems = preflightScreenshots();
for (const problem of problems) console.error(`main.ts: ${problem}`);
copyEntryTree();
if (writeDossier()) {
  if (problems.length) process.exitCode = 1;
  const shots = readdirSync(join(outputDir, 'screenshots')).length;
  console.log(`main.ts: game/, ${shots} screenshots and dossier.json written to ${outputDir}`);
}
