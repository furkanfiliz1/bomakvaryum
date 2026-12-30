const { test } = require('node:test');
const assert = require('node:assert/strict');
const store = require('./helpers/store.cjs');

test('sale plan options group eligible stock by current partition and preserve merged slot identity', () => {
  const { load } = store();
  const { stockTargetKey, stockTargetOptions, targetFront } = load('src/v2/utils/targetGeometry.ts');
  const tanks = [
    { id: 't', name: 'E1', isActive: true, partitions: [
      { id: 'left', slots: ['left', 'old-left'], share: 5000 },
      { id: 'right', slots: ['right'], share: 5000 },
    ] },
    { id: 'u', name: 'E2', isActive: true },
    { id: 'v', name: 'E3', isActive: false },
  ];
  const stocks = [
    { id: 's1', tankId: 't', sectionId: 'old-left', quantity: 12 },
    { id: 's2', tankId: 't', sectionId: 'left', quantity: 350 },
    { id: 's3', tankId: 'u', quantity: 20 },
    { id: 's4', tankId: 't', sectionId: 'unknown', quantity: 1 },
    { id: 's5', tankId: 'v', quantity: 5 },
  ];
  const options = stockTargetOptions(stocks, tanks);
  assert.equal(JSON.stringify(options.map(o => o.id)), JSON.stringify(['t|left', 'u|main']));
  assert.equal(stockTargetKey(stocks[0], tanks), 't|left');
  assert.equal(stockTargetKey(stocks[3], tanks), '');
  assert.equal(stockTargetKey(stocks[4], tanks), '');
  assert.equal(stocks.filter(s => stockTargetKey(s, tanks) === 't|left').length, 2);
  const rack = { id: 'r', w: 100, shelfHeights: [10] };
  const plan = { tanks: [{ id: 't', rackId: 'r', level: 0, w: 100, h: 40, x: 0 }] };
  const front = targetFront(plan, rack, tanks, options, stocks);
  assert.equal(front.parts.length, 2);
  assert.equal(front.parts[0].enabled, true);
  assert.equal(front.parts[0].occupied, true);
  assert.equal(front.parts[1].enabled, false);
  assert.equal(front.parts[1].occupied, false);
});
