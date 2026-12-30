/**
 * ATTIC 42 — authored data for a compact L-shaped attic apartment.
 * All dimensions are metres. X runs east, Z runs north, Y is up.
 * This file is the single source of truth for both the 2D plan and 3D scene.
 */

export const ROOM = {
  name: '栖居 42',
  subtitle: '斜顶公寓 · 三态布置',
  area: 42.0,
  polygon: [
    [0, 0],
    [7.0, 0],
    [7.0, 4.85],
    [4.6, 4.85],
    [4.6, 6.6],
    [0, 6.6],
  ],
  roof: {
    eave: 2.0,
    slope: (4.3 - 2.0) / 6.6,
    high: 4.3,
  },
  bounds: { x0: 0, x1: 7.0, z0: 0, z1: 6.6 },
};

// Fixed architectural and service elements. Furniture must not overlap these.
export const FIXED = [
  {
    id: 'bath',
    label: '卫浴',
    short: '卫',
    kind: 'bath',
    x0: 0,
    z0: 0,
    x1: 1.8,
    z1: 1.8,
  },
  {
    id: 'kitchen',
    label: '开放厨房',
    short: '厨',
    kind: 'kitchen',
    x0: 0,
    z0: 4.95,
    x1: 0.65,
    z1: 6.5,
  },
  {
    id: 'column',
    label: '结构柱',
    short: '柱',
    kind: 'column',
    x0: 4.8,
    z0: 2.6,
    x1: 5.15,
    z1: 2.95,
  },
];

// Keep-clear spaces required for doors and the kitchen working aisle.
export const RESERVED = [
  {
    id: 'door-swing',
    label: '入户门扇',
    x0: 6.05,
    z0: 3.05,
    x1: 7.0,
    z1: 4.05,
  },
  {
    id: 'bath-access',
    label: '卫浴门前',
    x0: 1.8,
    z0: 0.55,
    x1: 2.55,
    z1: 1.45,
  },
  {
    id: 'kitchen-aisle',
    label: '厨房操作带',
    x0: 0.65,
    z0: 4.85,
    x1: 1.35,
    z1: 6.6,
  },
];

export const WINDOWS = [
  {
    id: 'north',
    label: '北向高窗',
    wall: 'north',
    strip: { x0: 1.4, z0: 6.05, x1: 3.6, z1: 6.6 },
    maxHeight: 0.95,
    opening: { x0: 1.4, x1: 3.6, y0: 0.7, y1: 2.6 },
  },
  {
    id: 'east',
    label: '东向侧窗',
    wall: 'east',
    strip: { x0: 6.5, z0: 0.8, x1: 7.0, z1: 2.2 },
    maxHeight: 0.95,
    opening: { x0: 6.5, x1: 7.0, y0: 0.7, y1: 2.3 },
  },
];

// Required circulation targets. A 0.70 m wide route must connect all three.
export const ANCHORS = [
  { id: 'entry', label: '入口', x: 5.85, z: 3.55 },
  { id: 'kitchen', label: '厨房', x: 1.18, z: 5.42 },
  { id: 'bath', label: '卫浴', x: 2.28, z: 1.05 },
];

// Furniture catalogue. w is along local X, d along local Z before rotation.
export const CATALOG = {
  bed140: {
    label: '1.4m 橡木床',
    kind: 'bed',
    w: 1.4,
    d: 2.0,
    h: 0.55,
    price: 2180,
    storage: 0,
    tint: '#a46b49',
    note: '胡桃木框、亚麻床品；床头朝南。',
  },
  bed180: {
    label: '1.8m 宽床',
    kind: 'bed',
    w: 1.8,
    d: 2.0,
    h: 0.55,
    price: 2980,
    storage: 0,
    tint: '#9a6347',
    note: '双人尺寸；需在斜顶下留足 2.28m 最高点。',
  },
  guestBed: {
    label: '0.9m 折叠客床',
    kind: 'bed',
    w: 0.9,
    d: 1.9,
    h: 0.45,
    price: 1480,
    storage: 80,
    tint: '#b07a54',
    note: '收合后作长凳；展开为 0.9m 单人床。',
  },
  desk140: {
    label: '1.4m 工作桌',
    kind: 'desk',
    w: 1.4,
    d: 0.65,
    h: 0.75,
    price: 1280,
    storage: 45,
    tint: '#b0794e',
    note: '浅橡木桌面，右侧双抽屉。',
  },
  desk160: {
    label: '1.6m 双人工作桌',
    kind: 'desk',
    w: 1.6,
    d: 0.7,
    h: 0.75,
    price: 1580,
    storage: 60,
    tint: '#a97147',
    note: '足够两人并排使用，中央保留过线孔。',
  },
  chair: {
    label: '藤编工作椅',
    kind: 'chair',
    w: 0.55,
    d: 0.55,
    h: 0.86,
    price: 480,
    storage: 0,
    tint: '#b98555',
    note: '藤编靠背与实木腿；移动时请整件抬起。',
  },
  wardrobe: {
    label: '1.8m 高柜',
    kind: 'wardrobe',
    w: 1.8,
    d: 0.6,
    h: 2.2,
    price: 3280,
    storage: 900,
    tint: '#69735b',
    note: '斜顶下需净高 2.28m；柜门朝房间开启。',
  },
  bookshelf: {
    label: '1.2m 书架',
    kind: 'bookshelf',
    w: 1.2,
    d: 0.35,
    h: 1.85,
    price: 1180,
    storage: 320,
    tint: '#a26d45',
    note: '可调层板，底部留 120mm 踢脚。',
  },
  sofa: {
    label: '双人模块沙发',
    kind: 'sofa',
    w: 1.65,
    d: 0.85,
    h: 0.78,
    price: 2680,
    storage: 0,
    tint: '#b6674d',
    note: '可拆洗陶土色织物，坐深 0.56m。',
  },
  coffeeTable: {
    label: '椭圆茶几',
    kind: 'coffeeTable',
    w: 0.9,
    d: 0.5,
    h: 0.38,
    price: 680,
    storage: 0,
    tint: '#6b4d37',
    note: '烟熏橡木，椭圆台面。',
  },
  bench: {
    label: '收纳长凳',
    kind: 'bench',
    w: 1.15,
    d: 0.42,
    h: 0.46,
    price: 780,
    storage: 180,
    tint: '#aa7a4d',
    note: '掀盖收纳，也可作换鞋凳。',
  },
  floorLamp: {
    label: '黄铜落地灯',
    kind: 'floorLamp',
    w: 0.32,
    d: 0.32,
    h: 1.58,
    price: 420,
    storage: 0,
    tint: '#c69a55',
    note: '3000K 暖光；灯罩离地 1.42m。',
  },
  rug: {
    label: '手织羊毛地毯',
    kind: 'rug',
    w: 2.0,
    d: 1.5,
    h: 0.02,
    price: 590,
    storage: 0,
    tint: '#b45f43',
    nonSolid: true,
    note: '地毯不计碰撞，可压在家具下方。',
  },
};

const item = (key, type, x, z, rot = 0) => ({ key, type, x, z, rot });

/**
 * Three authored schemes. Coordinates are furniture centres, rotations are
 * multiples of 90 degrees. Each scheme was checked against the same engine
 * that runs in the browser (see tests/engine.test.mjs).
 */
export const MODES = {
  A: {
    code: 'A',
    name: '独居',
    en: 'SOLO',
    numeral: '01',
    line: '一个人住，也要留出完整的工作日。',
    blurb: '睡眠、工作、储物与会客四组程序，沿斜顶的低侧安放睡眠，把高窗留给长桌。',
    budget: 13500,
    requirements: [
      { label: '睡眠', hint: '1.4m 床', items: [{ type: 'bed140', count: 1 }] },
      { label: '工作', hint: '1.4m 桌 + 1 椅', items: [{ type: 'desk140', count: 1 }, { type: 'chair', count: 1 }] },
      { label: '储物', hint: '高柜 + 书架', items: [{ type: 'wardrobe', count: 1 }, { type: 'bookshelf', count: 1 }] },
      { label: '会客', hint: '双人沙发', items: [{ type: 'sofa', count: 1 }] },
    ],
    items: [
      item('bed', 'bed140', 3.45, 1.3),
      item('desk', 'desk140', 2.7, 6.025),
      item('chair', 'chair', 2.4, 5.325),
      item('wardrobe', 'wardrobe', 0.3, 3.05, 90),
      item('bookshelf', 'bookshelf', 4.175, 5.6, 270),
      item('sofa', 'sofa', 5.325, 0.775),
      item('coffee', 'coffeeTable', 5.3, 1.7),
      item('lamp', 'floorLamp', 6.35, 2.5),
      item('rug', 'rug', 4.9, 1.4),
    ],
  },
  B: {
    code: 'B',
    name: '双人',
    en: 'SHARED',
    numeral: '02',
    line: '两把椅子并排，生活也并排。',
    blurb: '把 1.8m 床与双人桌都放进主空间，衣柜退到低侧端头，沙发与茶几关系不变。',
    budget: 15000,
    requirements: [
      { label: '睡眠', hint: '1.8m 床', items: [{ type: 'bed180', count: 1 }] },
      { label: '协同', hint: '1.6m 双人桌 + 2 椅', items: [{ type: 'desk160', count: 1 }, { type: 'chair', count: 2 }] },
      { label: '储物', hint: '高柜 + 书架', items: [{ type: 'wardrobe', count: 1 }, { type: 'bookshelf', count: 1 }] },
      { label: '会客', hint: '双人沙发', items: [{ type: 'sofa', count: 1 }] },
    ],
    items: [
      item('bed', 'bed180', 3.65, 1.3),
      item('desk', 'desk160', 2.65, 6.0),
      item('chair-1', 'chair', 2.2, 5.325),
      item('chair-2', 'chair', 3.05, 5.325),
      item('wardrobe', 'wardrobe', 0.3, 3.05, 90),
      item('bookshelf', 'bookshelf', 4.175, 5.6, 270),
      item('sofa', 'sofa', 5.475, 0.775),
      item('coffee', 'coffeeTable', 5.4, 1.7),
      item('lamp', 'floorLamp', 6.35, 2.5),
      item('rug', 'rug', 5.0, 1.4),
    ],
  },
  C: {
    code: 'C',
    name: '留客',
    en: 'GUEST',
    numeral: '03',
    line: '平时是工作间，周五晚上多一张床。',
    blurb: '0.9m 客床滑到高窗下，主床与工作角不动；长凳负责客人的行李与换衣。',
    budget: 14500,
    requirements: [
      { label: '主卧', hint: '1.4m 床', items: [{ type: 'bed140', count: 1 }] },
      { label: '留宿', hint: '0.9m 客床', items: [{ type: 'guestBed', count: 1 }] },
      { label: '工作', hint: '1.4m 桌 + 1 椅', items: [{ type: 'desk140', count: 1 }, { type: 'chair', count: 1 }] },
      { label: '储物', hint: '高柜 + 书架', items: [{ type: 'wardrobe', count: 1 }, { type: 'bookshelf', count: 1 }] },
      { label: '会客', hint: '双人沙发', items: [{ type: 'sofa', count: 1 }] },
    ],
    items: [
      item('bed', 'bed140', 3.45, 1.3),
      item('guest', 'guestBed', 2.95, 6.1, 90),
      item('desk', 'desk140', 6.625, 1.0, 270),
      item('chair', 'chair', 5.9, 0.95, 90),
      item('wardrobe', 'wardrobe', 0.3, 3.05, 90),
      item('bookshelf', 'bookshelf', 4.175, 5.6, 270),
      item('sofa', 'sofa', 6.025, 2.225),
      item('bench', 'bench', 3.55, 2.65),
      item('lamp', 'floorLamp', 0.45, 4.4),
      item('rug', 'rug', 5.0, 1.5),
    ],
  },
};

export const MODE_ORDER = ['A', 'B', 'C'];

// A few authored notes for the rubric's quantitative targets.
export const QUANTITATIVE = {
  roomArea: 42.0,
  mainPathWidth: 0.7,
  roofClearance: 0.08,
  windowHeadroom: 0.95,
  budgetA: 13500,
  budgetB: 15000,
  budgetC: 14500,
  requiredCollisionChecks: ['bath', 'kitchen', 'column', 'door-swing', 'bath-access', 'kitchen-aisle'],
};
