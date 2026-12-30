import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANCHORS,
  CATALOG,
  FIXED,
  MODES,
  RESERVED,
  ROOM,
  WINDOWS,
} from '../src/data.js';
import {
  circulation,
  cloneItems,
  evaluate,
  normalizeRotation,
  pointInRoom,
  preset,
  rectInRoom,
  rectOf,
  roofHeightAt,
  serializeScheme,
  totalPrice,
} from '../src/engine.js';

test('authored plans: three schemes, all checks pass', () => {
  for (const code of ['A', 'B', 'C']) {
    const items = preset(code);
    const result = evaluate(code, items);
    assert.equal(result.valid, true, `${code}: ${result.violations.map((v) => `${v.label}: ${v.detail}`).join(' | ')}`);
    assert.equal(result.passed, 9);
    assert.equal(result.totalChecks, 9);
    assert.equal(result.circulation.reached.length, 2);
    assert.ok(result.circulation.ok);
    assert.deepEqual(result.circulation.missing, []);
    assert.equal(result.routes.length, 2);
    assert.ok(result.metrics.usedArea > 0);
    assert.ok(result.metrics.budget <= result.metrics.budgetCap);
    assert.ok(result.metrics.pathLength > 0);
  }
});

test('all three presets are unique and within the authored budgets', () => {
  const keys = new Set();
  for (const code of ['A', 'B', 'C']) {
    const mode = MODES[code];
    const items = preset(code);
    assert.ok(items.length >= 8);
    for (const it of items) {
      assert.ok(CATALOG[it.type], `unknown ${it.type}`);
      assert.ok(!keys.has(it.key + code));
      keys.add(it.key + code);
    }
    assert.ok(totalPrice(items) <= mode.budget);
    assert.equal(MODES[code].requirements.length >= 4, true);
  }
});

test('room is exactly 42.0 m² and all fixed anchors are inside', () => {
  assert.equal(ROOM.area, 42.0);
  assert.ok(pointInRoom(3.5, 3.5));
  assert.ok(pointInRoom(4.0, 6.0));
  assert.ok(!pointInRoom(5.0, 5.5));
  assert.ok(!pointInRoom(-0.1, 0));
  assert.equal(roofHeightAt(0), 2.0);
  assert.ok(Math.abs(roofHeightAt(6.6) - 4.3) < 1e-9);
  for (const a of ANCHORS) assert.ok(pointInRoom(a.x, a.z));
  for (const win of WINDOWS) assert.ok(pointInRoom((win.strip.x0 + win.strip.x1) / 2, (win.strip.z0 + win.strip.z1) / 2));
  for (const f of [...FIXED, ...RESERVED]) assert.ok(f.x1 > f.x0 && f.z1 > f.z0);
});

test('rotation swaps footprint dimensions and normalizes to 0/90/180/270', () => {
  const bed = { type: 'bed140', x: 3, z: 3, rot: 90 };
  const r = rectOf(bed);
  assert.equal(r.w, 2.0);
  assert.equal(r.d, 1.4);
  assert.equal(normalizeRotation(450), 90);
  assert.equal(normalizeRotation(-90), 270);
  assert.equal(rectInRoom(r), true);
});

test('reserved door swing is actually enforced', () => {
  const items = cloneItems(preset('A'));
  const table = items.find((it) => it.key === 'coffee');
  table.x = 6.55;
  table.z = 3.55;
  const result = evaluate('A', items);
  const check = result.checks.find((c) => c.id === 'reserved');
  assert.equal(check.ok, false);
  assert.match(check.detail, /茶几/);
  assert.equal(result.valid, false);
});

test('removing a required chair fails the programme check', () => {
  const items = preset('A').filter((it) => it.key !== 'chair');
  const result = evaluate('A', items);
  const check = result.checks.find((c) => c.id === 'programs');
  assert.equal(check.ok, false);
  assert.ok(result.program.rows.some((row) => row.label === '工作' && !row.ok));
});

test('tall wardrobe cannot enter the low edge of the sloped roof', () => {
  const items = cloneItems(preset('A'));
  const wardrobe = items.find((it) => it.key === 'wardrobe');
  wardrobe.z = 0.95;
  const result = evaluate('A', items);
  const check = result.checks.find((c) => c.id === 'roof');
  assert.equal(check.ok, false);
  assert.match(check.detail, /高柜/);
});

test('a floor lamp taller than 0.95 m in a window strip is flagged', () => {
  const items = cloneItems(preset('A'));
  const lamp = items.find((it) => it.key === 'lamp');
  lamp.x = 1.6;
  lamp.z = 6.25;
  const result = evaluate('A', items);
  const check = result.checks.find((c) => c.id === 'windows');
  assert.equal(check.ok, false);
  assert.match(check.detail, /北向高窗/);
});

test('path route length is on the same grid as the BFS', () => {
  const items = preset('A');
  const result = circulation(items);
  assert.equal(result.ok, true);
  assert.ok(result.length > 5);
  for (const route of result.routes) {
    assert.ok(route.points.length > 2);
    for (const p of route.points) assert.ok(pointInRoom(p.x, p.z));
  }
});

test('portable JSON snapshot has stable schema and no internal state', () => {
  const items = preset('C');
  const result = evaluate('C', items);
  const out = serializeScheme('C', items, result);
  assert.equal(out.schema, 'attic42-layout/1');
  assert.equal(out.items.length, items.length);
  assert.equal(out.summary.valid, true);
  assert.equal(JSON.parse(JSON.stringify(out)).items[0].key, items[0].key);
});
