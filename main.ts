// Emberfall — Survive the Wilds. The hand-in program (Node 22, standard
// library only): it copies game/ and screenshots/ from beside this file to
// /output and writes /output/dossier.json with the vendored make.fun library.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, INDEX_HTML_MAX_BYTES, GAME_PATH_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
// Clear any previous run's trees first: cpSync overwrites but never deletes,
// so a file removed from the repo would otherwise linger in /output.
rmSync(join(out, 'game'), { recursive: true, force: true });
rmSync(join(out, 'screenshots'), { recursive: true, force: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the dossier bytes; the
// rest refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; game/ over 993 files or 48 MiB, or a path over 1000 bytes).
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
  console.log(`dossier written: ${join(out, 'dossier.json')} (${dossier.length.toLocaleString('en-US')} bytes)`);
  console.log(summaryLine(out));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, err));
  process.exitCode = 1;
}

// One line of what was handed in, so a local run shows the shape at a glance.
function summaryLine(dir: string): string {
  let files = 0;
  let bytes = 0;
  const walk = (base: string): void => {
    for (const item of readdirSync(base, { withFileTypes: true })) {
      const full = join(base, item.name);
      if (item.isDirectory()) walk(full);
      else if (item.isFile()) {
        files++;
        bytes += lstatSync(full).size;
      }
    }
  };
  walk(join(dir, 'game'));
  const shots = existsSync(join(dir, 'screenshots'))
    ? readdirSync(join(dir, 'screenshots')).filter((n) => !n.startsWith('.')).length
    : 0;
  return `handed in: game/ ${files} files, ${bytes.toLocaleString('en-US')} bytes; screenshots/ ${shots} images`;
}

// ---- refusal report: every rule buildDossier would refuse, one line each ----
// buildDossier stops at the first refusal it meets; this walks the same trees
// and lists all of them, so a local run shows everything to fix at once.

function refusalReport(dir: string, err: Error): string {
  const found: string[] = [];
  const fmt = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(dir, 'game');

  const walk = (base: string, rel: string, counts: { entries: number; bytes: number }): void => {
    let items;
    try {
      items = readdirSync(rel === '' ? base : join(base, rel), { withFileTypes: true });
    } catch {
      found.push(`dossier: game/${rel === '' ? '' : rel + '/'} cannot be read`);
      return;
    }
    for (const item of items) {
      const path = rel === '' ? item.name : `${rel}/${item.name}`;
      if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
        found.push(`dossier cap: game/${path} is a path of ${fmt(Buffer.byteLength(path))} bytes (max ${fmt(GAME_PATH_MAX_BYTES)})`);
      }
      counts.entries++;
      const full = join(base, path);
      const st = lstatSync(full);
      if (st.isDirectory()) walk(base, path, counts);
      else if (st.isFile()) counts.bytes += st.size;
      else found.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
  };

  if (!existsSync(gameDir)) {
    found.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  } else {
    const counts = { entries: 0, bytes: 0 };
    walk(gameDir, '', counts);
    const maxFiles = caps.game_max_files ?? Infinity;
    const maxBytes = caps.game_max_bytes ?? Infinity;
    if (counts.entries > maxFiles) {
      found.push(`dossier cap: game/ has ${fmt(counts.entries)} files and directories (max ${fmt(maxFiles)})`);
    }
    if (counts.bytes > maxBytes) {
      found.push(`dossier cap: game/'s files come to ${fmt(counts.bytes)} bytes (max ${fmt(maxBytes)})`);
    }
    const indexPath = join(gameDir, 'index.html');
    if (!existsSync(indexPath)) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (lstatSync(indexPath).size > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: game/index.html is ${fmt(lstatSync(indexPath).size)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) {
      found.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)}): ${shots.join(', ')}`);
    }
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const path = join(shotsDir, name);
      if (lstatSync(path).size > maxShotBytes) {
        found.push(`dossier cap: screenshots/${name} is ${fmt(lstatSync(path).size)} bytes (max ${fmt(maxShotBytes)})`);
      }
      const head = readFileSync(path).subarray(0, 8);
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }

  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
