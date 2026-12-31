import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeMetadataWithFile } from './library';
import { searchResources } from './search';

const sample = [
  mergeMetadataWithFile({
    id: '1',
    folderId: 'f1',
    filePath: '/a/smooth_shake.ffx',
    relativePath: 'Shakes/smooth_shake.ffx',
    fileName: 'smooth_shake.ffx',
    sizeBytes: 1200,
    mtimeMs: 1,
    folderRole: 'presets',
    metadata: { name: 'Smooth Shake', author: 'Alexey K.', category: 'Shakes', application: 'After Effects', tags: ['camera', 'handheld'] },
  }),
  mergeMetadataWithFile({
    id: '2',
    folderId: 'f1',
    filePath: '/a/prism_wipe.prfpset',
    relativePath: 'Transitions/prism_wipe.prfpset',
    fileName: 'prism_wipe.prfpset',
    sizeBytes: 2400,
    mtimeMs: 2,
    folderRole: 'presets',
    metadata: { name: 'Prism Light Wipe', author: 'Elena M.', category: 'Transitions', application: 'Premiere Pro', tags: ['flash', 'prism'] },
  }),
  mergeMetadataWithFile({
    id: '3',
    folderId: 'f2',
    filePath: '/s/deep_whoosh.wav',
    relativePath: 'deep_whoosh.wav',
    fileName: 'deep_whoosh.wav',
    sizeBytes: 88200,
    mtimeMs: 3,
    folderRole: 'sfx',
    metadata: { name: 'Deep Whoosh', tags: ['transition', 'air'] },
  }),
];

test('searchResources matches by name, author, tag, and format', () => {
  assert.equal(searchResources(sample, { query: 'smooth' })[0]?.id, '1');
  assert.equal(searchResources(sample, { query: 'elena' })[0]?.id, '2');
  assert.equal(searchResources(sample, { query: 'handheld' })[0]?.id, '1');
  assert.equal(searchResources(sample, { query: '.wav' })[0]?.id, '3');
});

test('searchResources filters by Adobe app compatibility and type', () => {
  const aeOnly = searchResources(sample, { app: 'After Effects', types: ['preset'] });
  assert.deepEqual(aeOnly.map((r) => r.id), ['1']);

  const pproOnly = searchResources(sample, { app: 'Premiere Pro', types: ['preset'] });
  assert.deepEqual(pproOnly.map((r) => r.id), ['2']);

  const sfxOnly = searchResources(sample, { types: ['sfx'] });
  assert.deepEqual(sfxOnly.map((r) => r.id), ['3']);
});

test('searchResources hides missing files unless includeMissing is true', () => {
  const withMissing = [...sample, { ...sample[0], id: '4', name: 'Ghost Preset', status: 'missing' as const }];
  assert.equal(searchResources(withMissing, { query: 'ghost' }).length, 0);
  assert.equal(searchResources(withMissing, { query: 'ghost', includeMissing: true }).length, 1);
});
