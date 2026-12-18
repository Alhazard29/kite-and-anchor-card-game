// Kite & Anchor hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and
// writes dossier.json there with the vendored make.fun library, so the
// judge reads exactly the files this repository ships. Deterministic:
// the same repository always produces the same output bytes.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps mirror the sealed gate: game/ entry and byte limits, screenshot
// count and size, and the dossier text cap that shapes dossier.json.
const gateCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  if (!existsSync(from)) throw new Error(`missing ${name}/ beside main.ts`);
  cpSync(from, join(outputDir, name), { recursive: true });
}

// Fail loudly before copying if the hand-in is incomplete, so a local
// run shows the problem the sealed gate would otherwise report as 0.
function preflight(): { gameFiles: number; screenshots: number } {
  const indexHtml = join(repoRoot, 'game', 'index.html');
  if (!existsSync(indexHtml)) throw new Error('game/index.html is missing');
  const shots = readdirSync(join(repoRoot, 'screenshots'))
    .filter((name) => /\.(png|jpe?g)$/i.test(name));
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`screenshots/ must hold 3 or 4 images, found ${shots.length}`);
  }
  for (const shot of shots) {
    const bytes = statSync(join(repoRoot, 'screenshots', shot)).size;
    if (bytes > gateCaps.screenshots!.max_bytes!) {
      throw new Error(`screenshots/${shot} is ${bytes} bytes, over the 256 KiB cap`);
    }
  }
  const indexBytes = statSync(indexHtml).size;
  if (indexBytes > 1048576) {
    throw new Error(`game/index.html is ${indexBytes} bytes, over the 1 MiB cap`);
  }
  // Mirror the sealed gate's game/ caps locally: entry count and total
  // bytes, so an oversized tree fails here instead of scoring 0 there.
  const measure = (dir: string): { files: number; bytes: number } =>
    readdirSync(dir, { withFileTypes: true }).reduce(
      (acc, entry) => {
        const child = join(dir, entry.name);
        if (entry.isDirectory()) {
          const sub = measure(child);
          return { files: acc.files + sub.files, bytes: acc.bytes + sub.bytes };
        }
        return { files: acc.files + 1, bytes: acc.bytes + statSync(child).size };
      },
      { files: 0, bytes: 0 },
    );
  const game = measure(join(repoRoot, 'game'));
  if (game.files > gateCaps.game_max_files!) {
    throw new Error(`game/ holds ${game.files} files, over the ${gateCaps.game_max_files} cap`);
  }
  if (game.bytes > gateCaps.game_max_bytes!) {
    throw new Error(`game/ is ${game.bytes} bytes, over the ${gateCaps.game_max_bytes} cap`);
  }
  return { gameFiles: game.files, screenshots: shots.length };
}

const summary = preflight();
mkdirSync(outputDir, { recursive: true });
copyTree('game');
copyTree('screenshots');
const dossier = buildDossier(outputDir, gateCaps);
writeFileSync(join(outputDir, 'dossier.json'), dossier, { mode: 0o644 });
console.log(`kite-and-anchor: ${summary.gameFiles} game files, `
  + `${summary.screenshots} screenshots, dossier ${dossier.length} bytes`);
