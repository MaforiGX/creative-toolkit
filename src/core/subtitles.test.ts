import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SUBTITLE_STYLE,
  exportSrt,
  exportSubtitleJson,
  exportVtt,
  formatSrtTime,
  parseTimecode,
  shiftCueTimestamps,
} from './subtitles';

test('formatSrtTime formats hours, minutes, seconds, and milliseconds accurately', () => {
  assert.equal(formatSrtTime(0), '00:00:00,000');
  assert.equal(formatSrtTime(65.432), '00:01:05,432');
  assert.equal(formatSrtTime(3661.9999), '01:01:02,000');
});

test('parseTimecode parses mm:ss and hh:mm:ss.mmm strings', () => {
  assert.equal(parseTimecode('01:05.500'), 65.5);
  assert.equal(parseTimecode('00:02:10,250'), 130.25);
  assert.equal(parseTimecode('invalid'), null);
  assert.equal(parseTimecode('00:75:00'), null);
});

test('exportSrt, exportVtt, and exportSubtitleJson produce valid outputs', () => {
  const cues = [
    { id: '2', startSec: 3.5, endSec: 6.0, text: 'Второй титр' },
    { id: '1', startSec: 0.2, endSec: 2.8, text: 'Первый титр' },
  ];

  const srt = exportSrt(cues);
  assert.match(srt, /^1\n00:00:00,200 --> 00:00:02,800\nПервый титр/);
  assert.match(srt, /2\n00:00:03,500 --> 00:00:06,000\nВторой титр/);

  const vtt = exportVtt(cues);
  assert.match(vtt, /^WEBVTT\n\n00:00:00\.200 --> 00:00:02\.800/);

  const parsed = JSON.parse(exportSubtitleJson(cues, DEFAULT_SUBTITLE_STYLE, 'ru'));
  assert.equal(parsed.cues.length, 2);
  assert.equal(parsed.language, 'ru');
});

test('shiftCueTimestamps shifts safely without going negative', () => {
  const shifted = shiftCueTimestamps([{ id: '1', startSec: 0.5, endSec: 2.0, text: 'Hi' }], -1.0);
  assert.equal(shifted[0].startSec, 0);
  assert.equal(shifted[0].endSec, 1);
});
