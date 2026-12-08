// Dockside Lights Cup — the hand-in program (Node 22, standard library only).
// It copies this directory's game/ and screenshots/ to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored make.fun
// library. Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for
// /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program is deterministic: it writes the same bytes every run, because it
// copies files as they are and lets buildDossier do all the summarising. Before
// it copies anything it runs a small preflight of its own — the game page is
// there, the screenshots are 3 or 4 and inside their size cap — and prints a
// one-line summary of what it handed in, so a local run shows the shape of the
// entry before it is submitted.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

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

/** Every plain file under a directory, with its size, walked depth-first. */
function walkFiles(dir: string, prefix: string): { path: string; bytes: number }[] {
  const found: { path: string; bytes: number }[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) found.push(...walkFiles(join(dir, entry.name), rel));
    else if (entry.isFile()) found.push({ path: rel, bytes: statSync(join(dir, entry.name)).size });
  }
  return found;
}

/** The preflight: the faults this program can see before buildDossier runs. */
function preflight(): string[] {
  const faults: string[] = [];
  const index = join(here, 'game', 'index.html');
  if (!existsSync(index)) faults.push('game/index.html is missing (the page a browser opens)');
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) {
    faults.push('screenshots/ is missing (it holds the game screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length < 3) faults.push(`screenshots/ holds ${shots.length} image(s), need 3 or 4`);
    if (shots.length > 4) faults.push(`screenshots/ holds ${shots.length} images (max 4): ${shots.join(', ')}`);
    for (const name of shots) {
      const bytes = statSync(join(shotsDir, name)).size;
      if (bytes > 262144) faults.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
      if (!/\.(png|jpe?g)$/i.test(name)) faults.push(`screenshots/${name} is not a PNG or JPEG`);
    }
  }
  return faults;
}

const faults = preflight();
if (faults.length > 0) {
  console.error(`main.ts: preflight failed (${faults.length} fault${faults.length === 1 ? '' : 's'}):`);
  for (const fault of faults) console.error(`  ${fault}`);
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }

  if (process.exitCode !== 1) {
    const gameFiles = walkFiles(join(out, 'game'), '');
    const gameBytes = gameFiles.reduce((sum, f) => sum + f.bytes, 0);
    const shotFiles = walkFiles(join(out, 'screenshots'), '');
    const dossierBytes = statSync(join(out, 'dossier.json')).size;
    console.log(
      `dockside-lights-cup: handed in ${gameFiles.length} game files (${gameBytes} bytes), `
      + `${shotFiles.length} screenshots, dossier.json ${dossierBytes} bytes.`,
    );
  }
}
