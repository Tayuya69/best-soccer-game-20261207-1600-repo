// Hand-in program for Ember City vs Tide United.
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json with the kit's buildDossier. Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "/output");

// Gate caps for this bounty: 160 KiB dossier text, 3-4 screenshots of at most
// 256 KiB each, at most 993 game entries totalling 48 MiB, paths <= 1000 bytes.
const CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function requireDir(name: string): string {
  const path = join(repoRoot, name);
  if (!existsSync(path) || !statSync(path).isDirectory()) {
    throw new Error(`missing ${name}/ directory next to main.ts`);
  }
  return path;
}

function countFiles(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    total += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return total;
}

function main(): void {
  const gameDir = requireDir("game");
  const shotsDir = requireDir("screenshots");
  if (!existsSync(join(gameDir, "index.html"))) {
    throw new Error("game/index.html is missing");
  }
  const shotNames = readdirSync(shotsDir).filter((n) => !n.startsWith(".")).sort();
  const shotCount = shotNames.length;
  if (shotCount < 3 || shotCount > 4) {
    throw new Error(`screenshots/ must hold 3 or 4 images, found ${shotCount}`);
  }
  // The first screenshot by name is the cover the judge sees large; name it in
  // the report and refuse any image over the 256 KiB gate cap before copying.
  for (const name of shotNames) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > CAPS.screenshots.max_bytes) {
      throw new Error(`screenshots/${name} is ${bytes} bytes, over the 256 KiB cap`);
    }
  }
  console.log(`cover screenshot: ${shotNames[0]}`);

  // Build the dossier first: if the gate library refuses, nothing is copied.
  const dossier = buildDossier(repoRoot, CAPS);

  mkdirSync(outputDir, { recursive: true });
  for (const name of ["game", "screenshots"]) {
    rmSync(join(outputDir, name), { recursive: true, force: true });
    cpSync(join(repoRoot, name), join(outputDir, name), { recursive: true });
  }
  writeFileSync(join(outputDir, "dossier.json"), dossier);

  console.log(`Ember City vs Tide United handed in to ${outputDir}`);
  console.log(`game files: ${countFiles(gameDir)}, screenshots: ${shotCount}, dossier bytes: ${dossier.length}`);
}

main();

// Post-write read-back verification: confirm the hand-in actually landed on
// disk (dossier plus copied game and screenshots) before reporting success.
{
  const dossierPath = join(outputDir, "dossier.json");
  const checks: Array<[string, string]> = [
    ["dossier.json", dossierPath],
    ["game/index.html", join(outputDir, "game", "index.html")],
    ["screenshots/", join(outputDir, "screenshots")],
  ];
  for (const [label, path] of checks) {
    if (!existsSync(path)) throw new Error(`read-back failed: ${label} missing from output`);
  }
  const dossierBytes = statSync(dossierPath).size;
  if (dossierBytes <= 0) throw new Error("read-back failed: dossier.json is empty");
  const copiedShots = readdirSync(join(outputDir, "screenshots")).filter((n) => !n.startsWith(".")).length;
  console.log(`read-back ok: dossier.json ${dossierBytes} bytes, ${copiedShots} screenshots copied`);
}
