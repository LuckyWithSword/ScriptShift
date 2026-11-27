import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getNextIdleGesture,
  getTapReaction,
  shouldSkipOpening,
} from './mascotGestures';

test('getNextIdleGesture cycles playful gestures for empty and typing states', () => {
  assert.equal(getNextIdleGesture('empty', 0), 'wave');
  assert.equal(getNextIdleGesture('empty', 1), 'peek');
  assert.equal(getNextIdleGesture('empty', 2), 'hop');
  assert.equal(getNextIdleGesture('empty', 3), 'wiggle');
  assert.equal(getNextIdleGesture('empty', 4), 'wave');

  assert.equal(getNextIdleGesture('typing', 0), 'peek');
  assert.equal(getNextIdleGesture('typing', 1), 'wiggle');
  assert.equal(getNextIdleGesture('typing', 2), 'heart');

  assert.equal(getNextIdleGesture('done', 0), 'heart');
  assert.equal(getNextIdleGesture('sleepy', 2), 'none');
});

test('getTapReaction cycles adorable phrases and gestures on repeated taps', () => {
  const first = getTapReaction(0);
  const second = getTapReaction(1);
  const fifth = getTapReaction(4);

  assert.equal(first.gesture, 'heart');
  assert.ok(first.bubble.length > 0);
  assert.notEqual(first.bubble, second.bubble);
  assert.deepEqual(first, fifth);
});

test('shouldSkipOpening respects autostart query param and reduced motion', () => {
  assert.equal(shouldSkipOpening('', false), false);
  assert.equal(shouldSkipOpening('?foo=bar', false), false);
  assert.equal(shouldSkipOpening('?autostart=1', false), true);
  assert.equal(shouldSkipOpening('', true), true);
});
