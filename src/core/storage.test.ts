import test from 'node:test';
import assert from 'node:assert/strict';
import { formatBytes, formatDuration, isPathInsideBase, isSafeMediaUrl } from './storage';

test('formatBytes and formatDuration render clean values', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(null), '—');
  assert.equal(formatDuration(125), '2:05');
  assert.equal(formatDuration(null), '—');
});

test('isSafeMediaUrl allows relative/blob/http(s) and blocks dangerous schemes', () => {
  assert.equal(isSafeMediaUrl('/api/media?id=1'), true);
  assert.equal(isSafeMediaUrl('blob:http://localhost/abc'), true);
  assert.equal(isSafeMediaUrl('javascript:alert(1)'), false);
  assert.equal(isSafeMediaUrl('data:text/html,<script>'), false);
  assert.equal(isSafeMediaUrl('//evil.example/x'), false);
});

test('isPathInsideBase enforces directory boundary check', () => {
  assert.equal(isPathInsideBase('/data/library/sub/a.wav', '/data/library', '/'), true);
  assert.equal(isPathInsideBase('/data/library-evil/a.wav', '/data/library', '/'), false);
});
