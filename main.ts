// Hands Bramble Buggies in: copies game/ and screenshots/ to the output folder and writes the
// dossier beside them with make.fun's own library.
// Try it locally with:  MAKEFUN_OUTPUT_DIR=out node main.ts   (and play with:  node serve.ts)
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repository = dirname(fileURLToPath(import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The limits the bounty publishes for a game entry.
const limits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyDeliverables(folders: string[]): void {
  mkdirSync(output, { recursive: true });
  for (const folder of folders) cpSync(join(repository, folder), join(output, folder), { recursive: true });
}

function writeDossier(): void {
  try {
    writeFileSync(join(output, 'dossier.json'), buildDossier(output, limits));
  } catch (error) {
    if (!(error instanceof DossierError)) throw error;
    console.error(`No dossier written: ${error.message}`);
    process.exitCode = 1;
  }
}

copyDeliverables(['game', 'screenshots']);
writeDossier();
