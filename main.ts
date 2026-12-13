// main.ts — hands The Tide Ledger in: copies game/ and screenshots/ from
// this repository to the output directory and writes dossier.json with the
// kit's buildDossier. Node 22, standard library only, deterministic: two
// runs over the same repository write byte-identical output.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The grader mounts /output with a read-only parent, so the directory
// itself must never be removed: create it if needed, then clear only its
// contents so stale files from an earlier run cannot survive.
function prepareOutput(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  if (!existsSync(from)) {
    throw new Error(`missing ${name}/ in repository`);
  }
  cpSync(from, join(outputDir, name), { recursive: true });
}

prepareOutput(outputDir);
copyTree('game');
copyTree('screenshots');

// Caps from the competition rules: 160 KiB of source text in the dossier,
// at most 4 screenshots of 256 KiB, game tree within 993 entries / 48 MiB.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});

writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`dossier.json written (${dossier.length} bytes) to ${outputDir}`);
