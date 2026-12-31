import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyPresetCategory,
  detectResourceType,
  diffLibraryIndex,
  inferAdobeApp,
  mergeMetadataWithFile,
} from './library';

test('detectResourceType routes preset and audio formats accurately', () => {
  assert.equal(detectResourceType('ffx', 'Shakes/Smooth.ffx', 'custom'), 'preset');
  assert.equal(detectResourceType('prfpset', 'Transitions/Whip.prfpset', 'custom'), 'preset');
  assert.equal(detectResourceType('mogrt', 'Titles/Clean.mogrt', 'custom'), 'preset');
  assert.equal(detectResourceType('cube', 'LUTs/Film.cube', 'custom'), 'preset');
  assert.equal(detectResourceType('wav', 'Whoosh_01.wav', 'sfx'), 'sfx');
  assert.equal(detectResourceType('mp3', 'Night_Drive.mp3', 'music'), 'music');
  assert.equal(detectResourceType('wav', 'SFX/Heavy_Impact.wav', 'custom'), 'sfx');
  assert.equal(detectResourceType('mp3', 'Music/LoFi_Beat.mp3', 'custom'), 'music');
  assert.equal(detectResourceType('txt', 'readme.txt', 'custom'), null);
});

test('inferAdobeApp maps formats to real Adobe compatibility', () => {
  assert.equal(inferAdobeApp('ffx'), 'After Effects');
  assert.equal(inferAdobeApp('prfpset'), 'Premiere Pro');
  assert.equal(inferAdobeApp('mogrt'), 'Both');
  assert.equal(inferAdobeApp('cube'), 'Both');
  assert.equal(inferAdobeApp('ffx', 'Both'), 'Both');
});

test('classifyPresetCategory matches expected categories', () => {
  assert.equal(classifyPresetCategory('smooth_camera_shake', 'ffx'), 'Shakes');
  assert.equal(classifyPresetCategory('kinetic_title_pack', 'mogrt'), 'Text');
  assert.equal(classifyPresetCategory('kodak_2383', 'cube'), 'LUTs');
  assert.equal(classifyPresetCategory('analog_vhs_glitch', 'ffx'), 'Glitch & Distortion');
  assert.equal(classifyPresetCategory('unknown_effect_01', 'ffx'), 'Other');
});

test('mergeMetadataWithFile never fabricates missing metadata', () => {
  const item = mergeMetadataWithFile({
    id: 'r1',
    folderId: 'f1',
    filePath: '/lib/my_preset.ffx',
    relativePath: 'my_preset.ffx',
    fileName: 'my_preset.ffx',
    sizeBytes: 2048,
    mtimeMs: 1000,
    folderRole: 'presets',
    metadata: null,
  });

  assert.equal(item.name, 'my preset');
  assert.equal(item.author, null);
  assert.equal(item.description, null);
  assert.equal(item.bpm, null);
  assert.equal(item.durationSec, null);
  assert.equal(item.hasMetadataFile, false);
});

test('diffLibraryIndex detects added, unchanged, updated, moved, and missing files', () => {
  const base1 = mergeMetadataWithFile({
    id: 'a1',
    folderId: 'f1',
    filePath: '/lib/old_shake.ffx',
    relativePath: 'old_shake.ffx',
    fileName: 'old_shake.ffx',
    sizeBytes: 4096,
    mtimeMs: 1000,
    folderRole: 'presets',
  });
  const base2 = mergeMetadataWithFile({
    id: 'a2',
    folderId: 'f1',
    filePath: '/lib/deleted.wav',
    relativePath: 'deleted.wav',
    fileName: 'deleted.wav',
    sizeBytes: 8192,
    mtimeMs: 2000,
    folderRole: 'sfx',
  });
  const base3 = mergeMetadataWithFile({
    id: 'a3',
    folderId: 'f1',
    filePath: '/lib/keep.ffx',
    relativePath: 'keep.ffx',
    fileName: 'keep.ffx',
    sizeBytes: 1024,
    mtimeMs: 3000,
    folderRole: 'presets',
  });

  const movedShake = { ...base1, id: 'temp-moved', filePath: '/lib/sub/old_shake.ffx', relativePath: 'sub/old_shake.ffx' };
  const unchangedKeep = { ...base3, id: 'temp-keep' };
  const brandNew = mergeMetadataWithFile({
    id: 'temp-new',
    folderId: 'f1',
    filePath: '/lib/new_lut.cube',
    relativePath: 'new_lut.cube',
    fileName: 'new_lut.cube',
    sizeBytes: 512,
    mtimeMs: 4000,
    folderRole: 'presets',
  });

  const diff = diffLibraryIndex([base1, base2, base3], [movedShake, unchangedKeep, brandNew], new Set(['f1']));
  assert.equal(diff.added, 1);
  assert.equal(diff.unchanged, 1);
  assert.equal(diff.moved, 1);
  assert.equal(diff.missing, 1);

  const movedItem = diff.resources.find((r) => r.filePath === '/lib/sub/old_shake.ffx');
  assert.equal(movedItem?.id, 'a1');
  assert.equal(movedItem?.status, 'moved');
  assert.equal(movedItem?.previousPath, '/lib/old_shake.ffx');

  const missingItem = diff.resources.find((r) => r.id === 'a2');
  assert.equal(missingItem?.status, 'missing');
});
