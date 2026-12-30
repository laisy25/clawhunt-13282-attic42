/**
 * Pure geometry, programme and circulation checks for ATTIC 42.
 * No DOM, no Three.js. The browser and the Node tests import the same code.
 */

import {
  ANCHORS,
  CATALOG,
  FIXED,
  MODES,
  RESERVED,
  ROOM,
  WINDOWS,
} from './data.js';

export const PATH_WIDTH = 0.7;
export const PATH_RADIUS = PATH_WIDTH / 2;
const CELL = 0.1;
const EPS = 1e-6;

export const toRadians = (deg) => (deg * Math.PI) / 180;
export const normalizeRotation = (rot) => ((Math.round((Number(rot) || 0) / 90) * 90) % 360 + 360) % 360;

/** Axis-aligned footprint for a placed item. */
export function rectOf(item) {
  const spec = CATALOG[item.type];
  if (!spec) throw new Error(`Unknown furniture type: ${item.type}`);
  const swapped = normalizeRotation(item.rot) % 180 === 90;
  const w = swapped ? spec.d : spec.w;
  const d = swapped ? spec.w : spec.d;
  return {
    x0: item.x - w / 2,
    x1: item.x + w / 2,
    z0: item.z - d / 2,
    z1: item.z + d / 2,
    w,
    d,
    spec,
  };
}

export function pointInRoom(x, z) {
  const inLower = x >= -EPS && x <= ROOM.bounds.x1 + EPS && z >= -EPS && z <= 4.85 + EPS;
  const inWing = x >= -EPS && x <= 4.6 + EPS && z >= 4.85 - EPS && z <= ROOM.bounds.z1 + EPS;
  return inLower || inWing;
}

export function rectInRoom(r) {
  return (
    pointInRoom(r.x0, r.z0) &&
    pointInRoom(r.x1, r.z0) &&
    pointInRoom(r.x0, r.z1) &&
    pointInRoom(r.x1, r.z1)
  );
}

export function rectsOverlap(a, b, padding = 0) {
  return (
    a.x0 < b.x1 + padding - EPS &&
    a.x1 > b.x0 - padding + EPS &&
    a.z0 < b.z1 + padding - EPS &&
    a.z1 > b.z0 - padding + EPS
  );
}

export function roofHeightAt(z) {
  return ROOM.roof.eave + ROOM.roof.slope * z;
}

export function cloneItems(items) {
  return items.map((it) => ({ key: it.key, type: it.type, x: it.x, z: it.z, rot: normalizeRotation(it.rot) }));
}

export function preset(code) {
  const mode = MODES[code];
  if (!mode) throw new Error(`Unknown mode: ${code}`);
  return cloneItems(mode.items);
}

export function typeCounts(items) {
  const counts = new Map();
  for (const it of items) counts.set(it.type, (counts.get(it.type) || 0) + 1);
  return counts;
}

export function programStatus(mode, items) {
  const counts = typeCounts(items);
  const rows = mode.requirements.map((req) => {
    const missing = [];
    for (const part of req.items) {
      if ((counts.get(part.type) || 0) < part.count) {
        const need = part.count - (counts.get(part.type) || 0);
        missing.push(`${CATALOG[part.type].label} ×${need}`);
      }
    }
    return {
      label: req.label,
      hint: req.hint,
      ok: missing.length === 0,
      missing,
    };
  });
  return {
    rows,
    ok: rows.every((r) => r.ok),
    done: rows.filter((r) => r.ok).length,
    total: rows.length,
  };
}

export function totalPrice(items) {
  return items.reduce((sum, it) => sum + (CATALOG[it.type]?.price || 0), 0);
}

export function totalStorage(items) {
  return items.reduce((sum, it) => sum + (CATALOG[it.type]?.storage || 0), 0);
}

function isSolid(it) {
  return !CATALOG[it.type]?.nonSolid;
}

function windowIsClear(win, items) {
  return items.every((it) => {
    if (!isSolid(it)) return true;
    const r = rectOf(it);
    if (r.spec.h <= win.maxHeight + EPS) return true;
    return !rectsOverlap(r, win.strip);
  });
}

/**
 * Breadth-first search on a 0.1 m grid. The 0.35 m clearance added around every
 * solid item or fixed obstacle is what turns a point path into a 0.70 m route.
 */
export function circulation(items) {
  const cols = Math.round(ROOM.bounds.x1 / CELL);
  const rows = Math.round(ROOM.bounds.z1 / CELL);
  const size = cols * rows;
  const blocked = new Uint8Array(size);

  const markRect = (rect, padding) => {
    const i0 = Math.max(0, Math.ceil((rect.x0 - padding) / CELL - 0.5));
    const i1 = Math.min(cols - 1, Math.floor((rect.x1 + padding) / CELL - 0.5));
    const j0 = Math.max(0, Math.ceil((rect.z0 - padding) / CELL - 0.5));
    const j1 = Math.min(rows - 1, Math.floor((rect.z1 + padding) / CELL - 0.5));
    for (let j = j0; j <= j1; j += 1) {
      for (let i = i0; i <= i1; i += 1) blocked[j * cols + i] = 1;
    }
  };

  for (const f of FIXED) markRect(f, PATH_RADIUS);
  for (const it of items) {
    if (isSolid(it)) markRect(rectOf(it), PATH_RADIUS);
  }

  const cellOf = (x, z) => ({
    i: Math.round(x / CELL - 0.5),
    j: Math.round(z / CELL - 0.5),
  });
  const isFree = (i, j) =>
    i >= 0 &&
    j >= 0 &&
    i < cols &&
    j < rows &&
    !blocked[j * cols + i] &&
    pointInRoom((i + 0.5) * CELL, (j + 0.5) * CELL);

  const start = cellOf(ANCHORS[0].x, ANCHORS[0].z);
  if (!isFree(start.i, start.j)) {
    return {
      ok: false,
      routes: [],
      reached: [],
      missing: ANCHORS.map((a) => a.label).filter((_, i) => i > 0),
      length: null,
      reason: '入口落点被占据',
    };
  }

  const parent = new Int32Array(size).fill(-2);
  const startIndex = start.j * cols + start.i;
  parent[startIndex] = -1;
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;
  queue[tail++] = startIndex;
  const directions = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (head < tail) {
    const current = queue[head++];
    const ci = current % cols;
    const cj = Math.floor(current / cols);
    for (const [di, dj] of directions) {
      const ni = ci + di;
      const nj = cj + dj;
      if (!isFree(ni, nj)) continue;
      const next = nj * cols + ni;
      if (parent[next] !== -2) continue;
      parent[next] = current;
      queue[tail++] = next;
    }
  }

  const routes = [];
  const reached = [];
  const missing = [];
  let length = 0;

  for (const anchor of ANCHORS) {
    const target = cellOf(anchor.x, anchor.z);
    if (!isFree(target.i, target.j)) {
      if (anchor.id !== 'entry') missing.push(anchor.label);
      continue;
    }
    const targetIndex = target.j * cols + target.i;
    if (parent[targetIndex] === -2) {
      if (anchor.id !== 'entry') missing.push(anchor.label);
      continue;
    }
    if (anchor.id === 'entry') continue;
    reached.push(anchor.label);
    const points = [];
    let cursor = targetIndex;
    while (cursor !== -1) {
      const i = cursor % cols;
      const j = Math.floor(cursor / cols);
      points.push({ x: (i + 0.5) * CELL, z: (j + 0.5) * CELL });
      cursor = parent[cursor];
    }
    points.reverse();
    routes.push({ id: anchor.id, label: anchor.label, points });
    length += (points.length - 1) * CELL;
  }

  return {
    ok: missing.length === 0,
    routes,
    reached,
    missing,
    length: missing.length === 0 ? length : null,
    reason: missing.length === 0 ? '入口可达厨房与卫浴' : `无法到达：${missing.join('、')}`,
  };
}

/**
 * Evaluate one complete scheme against all nine visible checks.
 * Returns machine-readable results plus per-grid routes for the 3D overlay.
 */
export function evaluate(code, items) {
  const mode = MODES[code];
  if (!mode) throw new Error(`Unknown mode: ${code}`);
  const solid = items.filter(isSolid);

  const outside = items.filter((it) => !rectInRoom(rectOf(it)));
  const fixedHits = [];
  for (const it of solid) {
    const r = rectOf(it);
    for (const f of FIXED) {
      if (rectsOverlap(r, f)) fixedHits.push(`${r.spec.label} × ${f.label}`);
    }
  }
  const reservedHits = [];
  for (const it of solid) {
    const r = rectOf(it);
    for (const zone of RESERVED) {
      if (rectsOverlap(r, zone)) reservedHits.push(`${r.spec.label} × ${zone.label}`);
    }
  }
  const overlaps = [];
  for (let a = 0; a < solid.length; a += 1) {
    for (let b = a + 1; b < solid.length; b += 1) {
      if (rectsOverlap(rectOf(solid[a]), rectOf(solid[b]))) {
        overlaps.push(`${rectOf(solid[a]).spec.label} × ${rectOf(solid[b]).spec.label}`);
      }
    }
  }
  const roofHits = [];
  for (const it of solid) {
    const r = rectOf(it);
    const available = roofHeightAt(r.z0);
    const needed = r.spec.h + 0.08;
    if (needed > available + EPS) {
      roofHits.push(`${r.spec.label} 需 ${needed.toFixed(2)}m，此处 ${available.toFixed(2)}m`);
    }
  }
  const windowHits = [];
  for (const win of WINDOWS) {
    if (!windowIsClear(win, items)) windowHits.push(win.label);
  }
  const program = programStatus(mode, items);
  const budget = totalPrice(items);
  const circulationResult = circulation(items);

  const checks = [
    {
      id: 'bounds',
      label: '房间边界',
      ok: outside.length === 0,
      detail: outside.length === 0 ? `${items.length} 件家具均在 L 形边界内` : `${outside.map((it) => CATALOG[it.type].label).join('、')} 超出边界`,
    },
    {
      id: 'fixed',
      label: '固定体块',
      ok: fixedHits.length === 0,
      detail: fixedHits.length === 0 ? '未碰卫浴、厨房与结构柱' : fixedHits.join('；'),
    },
    {
      id: 'reserved',
      label: '门扇与操作带',
      ok: reservedHits.length === 0,
      detail: reservedHits.length === 0 ? '入户门、卫浴门、厨房操作带畅通' : reservedHits.join('；'),
    },
    {
      id: 'overlap',
      label: '家具碰撞',
      ok: overlaps.length === 0,
      detail: overlaps.length === 0 ? '实体家具两两不重叠' : overlaps.join('；'),
    },
    {
      id: 'roof',
      label: '斜顶净高',
      ok: roofHits.length === 0,
      detail: roofHits.length === 0 ? '最高点 + 0.08m 均在斜顶之下' : roofHits.join('；'),
    },
    {
      id: 'windows',
      label: '窗边净空',
      ok: windowHits.length === 0,
      detail: windowHits.length === 0 ? '两扇窗前带（0.50–0.55m）无高家具' : `${windowHits.join('、')} 被高家具遮挡`,
    },
    {
      id: 'budget',
      label: '家具预算',
      ok: budget <= mode.budget + EPS,
      detail: `¥${budget.toLocaleString('zh-CN')} / ¥${mode.budget.toLocaleString('zh-CN')}`,
    },
    {
      id: 'programs',
      label: '空间程序',
      ok: program.ok,
      detail: `${program.done}/${program.total} 组空间程序齐备`,
    },
    {
      id: 'circulation',
      label: '0.70m 主通道',
      ok: circulationResult.ok,
      detail: circulationResult.reason,
    },
  ];

  const routes = circulationResult.routes;
  return {
    mode: code,
    valid: checks.every((c) => c.ok),
    checks,
    passed: checks.filter((c) => c.ok).length,
    totalChecks: checks.length,
    violations: checks.filter((c) => !c.ok),
    program,
    routes,
    circulation: circulationResult,
    metrics: {
      usedArea: solid.reduce((sum, it) => sum + rectOf(it).w * rectOf(it).d, 0),
      budget,
      budgetCap: mode.budget,
      remaining: mode.budget - budget,
      storage: totalStorage(items),
      pathLength: circulationResult.length,
      windowsClear: WINDOWS.length - windowHits.length,
      windowsTotal: WINDOWS.length,
    },
  };
}

/** Produce a compact, portable description of the current scheme. */
export function serializeScheme(code, items, result) {
  const mode = MODES[code];
  return {
    schema: 'attic42-layout/1',
    mode: code,
    name: `${mode.code} · ${mode.name}`,
    exportedAt: new Date().toISOString(),
    units: { length: 'm', currency: 'CNY' },
    items: items.map((it) => {
      const r = rectOf(it);
      return {
        key: it.key,
        type: it.type,
        label: r.spec.label,
        x: Number(it.x.toFixed(3)),
        z: Number(it.z.toFixed(3)),
        rot: normalizeRotation(it.rot),
        footprint: { w: r.w, d: r.d },
        height: r.spec.h,
        price: r.spec.price,
      };
    }),
    summary: result
      ? {
          valid: result.valid,
          passedChecks: result.passed,
          totalChecks: result.totalChecks,
          metrics: result.metrics,
        }
      : undefined,
  };
}

export const CONSTANTS = {
  cell: CELL,
  epsilon: EPS,
  pathWidth: PATH_WIDTH,
  pathRadius: PATH_RADIUS,
};
