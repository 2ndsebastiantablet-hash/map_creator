#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const zipPath = process.argv[2];

function fail(message) {
  console.error(`[import-editor-package] ${message}`);
  process.exit(1);
}

function readUInt32(buffer, offset) {
  return buffer.readUInt32LE(offset);
}

function readUInt16(buffer, offset) {
  return buffer.readUInt16LE(offset);
}

function findEndOfCentralDirectory(buffer) {
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i -= 1) {
    if (readUInt32(buffer, i) === 0x06054b50) return i;
  }
  fail('Invalid ZIP: end of central directory not found.');
}

function unzipToMemory(filePath) {
  const buffer = readFileSync(filePath);
  const eocd = findEndOfCentralDirectory(buffer);
  const entryCount = readUInt16(buffer, eocd + 10);
  let centralOffset = readUInt32(buffer, eocd + 16);
  const entries = new Map();
  for (let i = 0; i < entryCount; i += 1) {
    if (readUInt32(buffer, centralOffset) !== 0x02014b50) fail('Invalid ZIP central directory.');
    const method = readUInt16(buffer, centralOffset + 10);
    const compressedSize = readUInt32(buffer, centralOffset + 20);
    const fileNameLength = readUInt16(buffer, centralOffset + 28);
    const extraLength = readUInt16(buffer, centralOffset + 30);
    const commentLength = readUInt16(buffer, centralOffset + 32);
    const localHeaderOffset = readUInt32(buffer, centralOffset + 42);
    const name = buffer.subarray(centralOffset + 46, centralOffset + 46 + fileNameLength).toString('utf8');
    centralOffset += 46 + fileNameLength + extraLength + commentLength;
    if (name.endsWith('/')) continue;
    if (readUInt32(buffer, localHeaderOffset) !== 0x04034b50) fail(`Invalid local ZIP header for ${name}`);
    const localNameLength = readUInt16(buffer, localHeaderOffset + 26);
    const localExtraLength = readUInt16(buffer, localHeaderOffset + 28);
    const dataOffset = localHeaderOffset + 30 + localNameLength + localExtraLength;
    const compressed = buffer.subarray(dataOffset, dataOffset + compressedSize);
    if (method === 0) entries.set(name, Buffer.from(compressed));
    else if (method === 8) entries.set(name, Buffer.from(inflateRawSync(compressed)));
    else fail(`Unsupported ZIP compression method ${method} for ${name}`);
  }
  return entries;
}

function sanitizeFileName(name) {
  return String(name || 'asset').replace(/[^a-z0-9._-]/gi, '_');
}

if (!zipPath) fail('Usage: node tools/import-editor-package.mjs package.zip');
if (!existsSync(zipPath)) fail(`ZIP does not exist: ${zipPath}`);
if (extname(zipPath).toLowerCase() !== '.zip') fail('Expected a .zip package.');

const entries = unzipToMemory(zipPath);
const manifestBytes = entries.get('manifest.json');
if (!manifestBytes) fail('Package is missing manifest.json.');
const manifest = JSON.parse(manifestBytes.toString('utf8').replace(/^\uFEFF/, ''));
if (!/^[a-z0-9_-]+$/i.test(manifest.mapId || '')) fail(`Invalid mapId: ${manifest.mapId}`);

const outputDir = join(repoRoot, 'imported_packages', manifest.mapId);
mkdirSync(outputDir, { recursive: true });
const copied = [];
for (const [entry, bytes] of entries.entries()) {
  if (entry === 'manifest.json' || entry === 'codex_import_prompt.txt' || entry.endsWith('.keep')) continue;
  const folder = entry.split('/')[0] || 'assets';
  const destinationDir = join(outputDir, folder);
  mkdirSync(destinationDir, { recursive: true });
  const destination = join(destinationDir, sanitizeFileName(basename(entry)));
  writeFileSync(destination, bytes);
  copied.push(destination);
}
writeFileSync(join(outputDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
if (entries.has('codex_import_prompt.txt')) writeFileSync(join(outputDir, 'codex_import_prompt.txt'), entries.get('codex_import_prompt.txt'));

console.log('Map Creator package import summary');
console.log(`Map: ${manifest.mapId}`);
console.log(`Display name: ${manifest.displayName || manifest.mapId}`);
console.log(`Objects: ${(manifest.objects || []).length}`);
console.log(`Copied assets: ${copied.length}`);
copied.forEach((file) => console.log(`  ${file}`));
console.log(`Wrote: ${outputDir}`);
