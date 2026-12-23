import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyDoc, todayIn, mergeDocs, textFor, isPosted, todayList, stats, icsFor } from '../public/logic.js';

const ch = { id: 'c1', u: 1, name: 'Sample', platforms: ['youtube', 'instagram'] };
const vid = (id, o = {}) => ({ id, u: 1, channelId: 'c1', title: id, date: '2026-12-23', status: 'ready', caption: 'hi', posted: {}, ...o });
const doc = (...videos) => ({ ...emptyDoc(), channels: [ch], videos });

test('late unposted video stays on Today, late posted one does not', () => {
  const d = doc(vid('late', { date: '2026-12-20' }), vid('done', { date: '2026-12-20', posted: { youtube: 1, instagram: 1 } }), vid('soon', { date: '2026-12-30' }));
  assert.deepEqual(todayList(d, '2026-12-23').map((x) => x.video.id), ['late']);
});
test('channel without TikTok is posted without it', () => assert.equal(isPosted(vid('a', { posted: { youtube: 1, instagram: 1 } }), ch), true));
test('merge keeps both edits and does not undo a delete', () => {
  const m = mergeDocs(doc(vid('a', { u: 5, deleted: true }), vid('b')), doc(vid('a', { u: 2 }), vid('c')));
  assert.equal(m.videos.find((v) => v.id === 'a').deleted, true);
  assert.equal(m.videos.length, 3);
});
test('today is the Philippine date', () => assert.equal(todayIn('Asia/Manila', new Date('2026-12-22T17:00:00Z')), '2026-12-23'));
test('platform caption overrides the main one', () => {
  assert.equal(textFor(vid('a', { overrides: { tiktok: 'tt' } }), 'tiktok'), 'tt');
  assert.equal(textFor(vid('a'), 'youtube'), 'hi');
});
test('stats', () => {
  const s = stats(doc(vid('a'), vid('b', { date: '2026-12-24', caption: '', status: 'idea' })), '2026-12-23');
  assert.deepEqual(s, { ready: 1, needCaption: 1, nextEmptyDay: '2026-12-25' });
});
test('calendar file uses Manila time and escapes commas', () => {
  const t = icsFor(vid('a', { title: 'One, two', time: '18:00' }), ch);
  assert.match(t, /DTSTART:20261223T100000Z/);
  assert.match(t, /SUMMARY:Post: One\\, two/);
});
