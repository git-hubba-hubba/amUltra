import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readContent } from '../src/import-content.js';
const file = (name, text) => ({ originalname: name, buffer: Buffer.from(text) });
test('text and unfamiliar UTF-8 formats produce reviewable source-backed drafts', async () => {
 const drafts = await readContent(file('tasks.custom', '# Launch\n- Prepare report\n2. Review the release'));
 assert.equal(drafts.length, 3);
 assert.equal(drafts[0].original.kind, 'unrecognized');
 assert.equal(drafts[1].draft.title, 'Prepare report');
 assert.equal(drafts[2].draft.title, 'Review the release');
 assert.ok(drafts.every(item => item.warnings.length));
});
test('HTML is treated as text and scripts are not task content', async () => {
 const drafts = await readContent(file('tasks.html', '<script>runCode()</script><p>Prepare report</p>'));
 assert.equal(drafts.length, 1);
 assert.equal(drafts[0].draft.title, 'Prepare report');
});
test('unsupported binaries and empty files require admin interpretation', async () => {
 for (const source of [file('archive.zip', 'binary'), file('empty.txt', ''), file('data.bin', '\0\x01')]) {
  const drafts = await readContent(source);
  assert.equal(drafts[0].original.kind, 'unrecognized');
  assert.ok(drafts[0].warnings.length);
 }
});
test('PDF extraction preserves evidence and separates unrecognized content for admin review', async () => {
 const drafts = await readContent(file('source.pdf', '%PDF-1.4 test fixture'), { model: async ({ blocks }) => {
  assert.equal(blocks[1].type, 'document');
  return { tasks: [{ title: 'Prepare report', description: 'Prepare the release report', evidence: 'Prepare report', locator: 'Page 1' }], unrecognized: ['Unreadable diagram'] };
 } });
 assert.equal(drafts[0].original.locator, 'Page 1');
 assert.equal(drafts[1].original.kind, 'unrecognized');
 assert.ok(drafts.every(item => item.warnings.length));
});
