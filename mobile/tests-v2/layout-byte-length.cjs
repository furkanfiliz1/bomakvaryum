const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

for (const path of ['src/v2/utils/layout.ts', '../web/src/utils/layout.ts']) {
  test(path + ': plan byte count matches UTF-8 without TextEncoder', async () => {
    const source = fs.readFileSync(path, 'utf8');
    const start = source.indexOf('export function planByteLength(');
    const end = source.indexOf('export function validatePlan(', start);
    assert.ok(start >= 0 && end > start);
    const code = ts.transpileModule(source.slice(start, end), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
    }).outputText;
    const { planByteLength } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
    for (const name of ['', 'Çift odası', '🐟', '漢字', '\\n', '\ud800', 'ş'.repeat(340000)]) {
      const plan = { floors: [{ name }], rooms: [], racks: [], tanks: [], counters: {} };
      assert.equal(planByteLength(plan), Buffer.byteLength(JSON.stringify(plan), 'utf8'));
    }
  });
}
