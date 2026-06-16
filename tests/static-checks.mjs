import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(join(root, path), 'utf8');

function files(dir) {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(dir, name);
    const full = join(root, path);
    return statSync(full).isDirectory() ? files(path) : [path];
  });
}

const required = [
  'index.html',
  'style.css',
  'src/main.js',
  'src/editor/editorCore.js',
  'src/editor/editorUI.js',
  'src/editor/shapeLibrary.js',
  'src/editor/exportPackage.js',
  'src/editor/importPackage.js',
  'src/mapStorage.js',
  'tools/import-editor-package.mjs',
  'README.md'
];

required.forEach((path) => assert.ok(read(path).length > 0, `${path} should exist`));

const defaultShapes = read('src/data/defaultShapes.js');
const shapeIds = [...defaultShapes.matchAll(/\['([^']+)',/g)].map((match) => match[1]);
assert.ok(shapeIds.length >= 100, `expected at least 100 built-in shapes, found ${shapeIds.length}`);

const sourceText = files('src').map(read).join('\n');
[
  'InstantDB',
  'publishPresence',
  'monster',
  'survivor',
  'puzzleStation',
  'spawnRole',
  'round system',
  'attack range'
].forEach((term) => {
  assert.ok(!sourceText.toLowerCase().includes(term.toLowerCase()), `source should not contain gameplay term: ${term}`);
});

assert.ok(sourceText.includes('IndexedDB') || read('src/mapStorage.js').includes('indexedDB'), 'storage should use IndexedDB');
assert.ok(read('src/editor/exportPackage.js').includes('codex_import_prompt.txt'), 'export should include Codex prompt');
assert.ok(read('src/editor/editorCore.js').includes('KeyM'), 'M key should toggle the editor menu');

console.log('Static checks passed.');
