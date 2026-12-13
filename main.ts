// Emberwater hand-in program (Node 22, no dependencies).
// Copies this repository's game/ and screenshots/ into the output
// directory and writes dossier.json there with the kit's buildDossier.
// The output directory is $MAKEFUN_OUTPUT_DIR outside the grader and
// /output inside it. Nothing is deleted: the grader's output folder is
// a bind mount, so this program only ever creates and overwrites files.
import { copyFileSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : '/output';

function copyTree(fromDir: string, toDir: string): number {
  mkdirSync(toDir, { recursive: true });
  let copied = 0;
  const entries = readdirSync(fromDir).sort();
  for (const name of entries) {
    const from = join(fromDir, name);
    const to = join(toDir, name);
    if (statSync(from).isDirectory()) {
      copied += copyTree(from, to);
    } else {
      copyFileSync(from, to);
      copied += 1;
    }
  }
  return copied;
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  const gameFiles = copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
  const shots = copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`emberwater: copied ${gameFiles} game files, ${shots} screenshots, dossier ${dossier.length} bytes -> ${outputDir}`);
}

main();
