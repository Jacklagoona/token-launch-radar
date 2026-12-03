import * as fs from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const root = fileURLToPath(new URL('.', import.meta.url));

function option(name: string, fallback: string): string {
  const prefix = `--${name}=`;
  const exact = process.argv.findIndex((value) => value === `--${name}`);
  if (exact >= 0 && process.argv[exact + 1]) return process.argv[exact + 1]!;
  const pair = process.argv.find((value) => value.startsWith(prefix));
  return pair === undefined ? fallback : pair.slice(prefix.length);
}

function copyDirectory(source: string, destination: string): string[] {
  if (!fs.existsSync(source)) return [];
  fs.mkdirSync(destination, { recursive: true });
  const names: string[] = [];
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || !entry.isFile()) continue;
    fs.copyFileSync(join(source, entry.name), join(destination, entry.name));
    names.push(entry.name);
  }
  return names;
}

const requestedInput = option('input', '/input');
const snapshotFile = requestedInput.endsWith('.json') ? requestedInput : join(requestedInput, 'snapshot.json');
if (!fs.existsSync(snapshotFile)) {
  process.stderr.write(`token radar: snapshot not found at ${snapshotFile}\n`);
  process.exit(2);
}

const outputDirectory = option('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const snapshot = parseSnapshot(fs.readFileSync(snapshotFile, 'utf8'));
const result = buildRadar(snapshot);
const problem = boardIssue(result.board, snapshot);
if (problem !== null) {
  process.stderr.write(`token radar: refusing invalid board: ${problem}\n`);
  process.exit(1);
}

fs.mkdirSync(outputDirectory, { recursive: true });
fs.writeFileSync(join(outputDirectory, 'board.json'), `${JSON.stringify({ rows: result.board })}\n`);
fs.writeFileSync(join(outputDirectory, 'data.js'), dataScript(result.radar));
copyDirectory(join(root, 'dashboard'), join(outputDirectory, 'dashboard'));

const screenshotNames = copyDirectory(join(root, 'screenshots'), join(outputDirectory, 'screenshots'));
const safeName = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;
if (screenshotNames.length < 3) {
  process.stderr.write(`token radar: expected three screenshots, found ${screenshotNames.length}\n`);
  process.exit(1);
}
for (const name of screenshotNames) {
  if (!safeName.test(name)) {
    process.stderr.write(`token radar: invalid screenshot name: ${name}\n`);
    process.exit(1);
  }
}

const dossier = buildDossier(outputDirectory, {
  text_max_bytes: 65_536,
  screenshots: { max: 4, max_bytes: 524_288 },
  dashboard: { max_files: 400, max_bytes: 4_194_304 },
});
fs.writeFileSync(join(outputDirectory, 'dossier.json'), dossier);

process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} watchlist entries, ` +
  `${result.board.length} scored rows\noutput: ${outputDirectory}\n`,
);
