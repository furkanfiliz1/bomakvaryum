const { test } = require('node:test');
const assert = require('node:assert/strict');
const store = require('./helpers/store.cjs');
test('resize preserves irregular outline, origin and original geometry', () => {
  const { load } = store();
  const { resizeOutline, extent } = load('src/v2/utils/layout.ts');
  const original = [{ x: 10, z: 20 }, { x: 110, z: 20 }, { x: 110, z: 70 }, { x: 60, z: 120 }, { x: 10, z: 120 }];
  const resized = resizeOutline(original, 200, 50);
  assert.equal(JSON.stringify(extent(resized)), JSON.stringify({ x: 10, z: 20, w: 200, d: 50 }));
  assert.equal(resized.length, 5);
  assert.equal(resized[3].x, 110);
  assert.equal(original[3].x, 60);
  assert.throws(() => resizeOutline(original, 0, 50), /ölçü/);
  assert.throws(() => resizeOutline(original, 100, NaN), /ölçü/);
});
