/**
 * Procedural Three.js diorama for ATTIC 42.
 * Everything visible is generated here: no models, textures, fonts, HDRIs or
 * images are fetched at runtime. The module exposes a small imperative surface
 * for the UI (sync items, choose one, show routes, set camera, export a frame).
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ANCHORS, CATALOG, ROOM, WINDOWS } from './data.js';
import { normalizeRotation, roofHeightAt, toRadians } from './engine.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

const PALETTE = {
  plaster: '#e8dfcf',
  plasterLight: '#f2ebde',
  plasterDeep: '#d8ccb8',
  oak: '#a8754c',
  oakLight: '#c79867',
  oakDeep: '#725239',
  walnut: '#5f412d',
  ink: '#2b2924',
  linen: '#e8dcc8',
  linenShade: '#d8c7ac',
  clay: '#b2634a',
  clayDeep: '#934d37',
  sage: '#69725a',
  sageDeep: '#4f5944',
  brass: '#c29a5b',
  tile: '#e9e3d7',
  glass: '#cfe0e4',
  sky: '#f1e7d5',
};

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(width, height, painter) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  painter(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makeWoodTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const rand = mulberry32(4207);
    ctx.fillStyle = '#b39476';
    ctx.fillRect(0, 0, w, h);
    const planks = 7;
    const step = w / planks;
    for (let i = 0; i < planks; i += 1) {
      const tone = Math.round(120 + rand() * 35);
      ctx.fillStyle = `rgba(${tone + 18}, ${tone + 4}, ${tone - 14}, 0.18)`;
      ctx.fillRect(i * step, 0, step, h);
      ctx.strokeStyle = 'rgba(70, 43, 27, 0.24)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(i * step + 0.5, 0);
      ctx.lineTo(i * step + 0.5, h);
      ctx.stroke();
      for (let k = 0; k < 26; k += 1) {
        const x = i * step + 5 + rand() * (step - 10);
        const y = rand() * h;
        const len = 24 + rand() * 140;
        ctx.strokeStyle = `rgba(82, 48, 26, ${0.04 + rand() * 0.07})`;
        ctx.lineWidth = 0.7 + rand() * 0.8;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + rand() * 5, y + len * 0.3, x - rand() * 4, y + len * 0.7, x + rand() * 3, y + len);
        ctx.stroke();
      }
      // Two staggered end joints per plank.
      for (let k = 0; k < 2; k += 1) {
        const y = rand() * h;
        ctx.strokeStyle = 'rgba(66, 39, 22, 0.25)';
        ctx.beginPath();
        ctx.moveTo(i * step + 2, y);
        ctx.lineTo((i + 1) * step - 2, y);
        ctx.stroke();
      }
    }
    // A soft overall wash keeps the floor from competing with furniture.
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, 'rgba(255,255,255,0.10)');
    grad.addColorStop(1, 'rgba(59,35,20,0.10)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
}

function makeTileTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const rand = mulberry32(912);
    ctx.fillStyle = '#e4ddcf';
    ctx.fillRect(0, 0, w, h);
    const n = 8;
    const step = w / n;
    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        const g = 215 + Math.round(rand() * 15);
        ctx.fillStyle = `rgb(${g + 14}, ${g + 8}, ${g - 2})`;
        ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
        ctx.strokeStyle = 'rgba(110, 98, 80, 0.16)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x * step + 2, y * step + 2, step - 4, step - 4);
      }
    }
  });
}

function makeRugTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const rand = mulberry32(2024);
    ctx.fillStyle = '#bc6449';
    ctx.fillRect(0, 0, w, h);
    // Woven noise.
    for (let i = 0; i < 1900; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.strokeStyle = `rgba(${rand() > 0.45 ? '236,218,190' : '75,58,45'}, ${0.12 + rand() * 0.18})`;
      ctx.lineWidth = 1 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 12 + rand() * 24, y + rand() * 2 - 1);
      ctx.stroke();
    }
    // Border and a quiet geometric field.
    ctx.strokeStyle = 'rgba(239, 226, 204, 0.80)';
    ctx.lineWidth = 10;
    ctx.strokeRect(22, 22, w - 44, h - 44);
    ctx.strokeStyle = 'rgba(68, 78, 62, 0.82)';
    ctx.lineWidth = 6;
    ctx.strokeRect(38, 38, w - 76, h - 76);
    ctx.strokeStyle = 'rgba(239, 226, 204, 0.74)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 5; i += 1) {
      const y = 92 + i * 82;
      ctx.beginPath();
      for (let x = 78; x <= w - 78; x += 26) {
        const yy = y + Math.sin(x * 0.035 + i) * 18;
        if (x === 78) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(239, 226, 204, 0.8)';
    for (let i = 0; i < 6; i += 1) {
      const x = 110 + i * 59;
      ctx.beginPath();
      ctx.moveTo(x, 285);
      ctx.lineTo(x + 25, 315);
      ctx.lineTo(x, 345);
      ctx.lineTo(x - 25, 315);
      ctx.closePath();
      ctx.globalAlpha = 0.32;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
}

function makeSkyTexture() {
  return canvasTexture(512, 640, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#b9cfd7');
    grad.addColorStop(0.45, '#d8e2df');
    grad.addColorStop(0.72, '#f0e5cf');
    grad.addColorStop(1, '#e7d9bf');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // A soft distant tree line outside the high window.
    for (let i = 0; i < 34; i += 1) {
      const x = (i / 33) * w + Math.sin(i * 2.1) * 22;
      const r = 46 + (i % 5) * 9;
      ctx.fillStyle = `rgba(${64 + (i % 3) * 8}, ${87 + (i % 4) * 7}, ${65 + (i % 2) * 5}, 0.38)`;
      ctx.beginPath();
      ctx.arc(x, h - 172 + Math.sin(i) * 26, r, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 20; i += 1) {
      ctx.fillStyle = 'rgba(71, 90, 66, 0.22)';
      ctx.beginPath();
      ctx.arc(24 + i * 28, h - 120 + Math.sin(i * 1.7) * 22, 60, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(240, 231, 212, 0.42)';
    ctx.beginPath();
    ctx.ellipse(320, 175, 150, 34, -0.12, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 232, 0.6)';
    ctx.beginPath();
    ctx.arc(365, 130, 28, 0, TAU);
    ctx.fill();
  });
}

function makeWallpaperTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const rand = mulberry32(7781);
    ctx.fillStyle = '#efe7d9';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6500; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = `rgba(${rand() > 0.5 ? '255,255,255' : '90,77,61'}, ${0.015 + rand() * 0.025})`;
      ctx.fillRect(x, y, 1 + rand() * 2, 1 + rand() * 3);
    }
    for (let i = 0; i < 220; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.strokeStyle = `rgba(114, 100, 82, ${0.018 + rand() * 0.025})`;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 12 + rand() * 40, y + rand() * 6 - 3);
      ctx.stroke();
    }
  });
}

function makeLandscapeTexture() {
  return canvasTexture(400, 520, (ctx, w, h) => {
    // A quiet abstract print for the short wall beside the kitchen.
    ctx.fillStyle = '#e7dcc7';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#cc8d54';
    ctx.beginPath();
    ctx.arc(136, 190, 98, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#6d775f';
    ctx.beginPath();
    ctx.moveTo(0, 430);
    ctx.bezierCurveTo(90, 280, 160, 320, 250, 214);
    ctx.bezierCurveTo(300, 158, 350, 250, 400, 232);
    ctx.lineTo(400, 520);
    ctx.lineTo(0, 520);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#312d27';
    ctx.fillRect(64, 392, 260, 4);
    ctx.beginPath();
    ctx.arc(220, 432, 26, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#c15e43';
    ctx.beginPath();
    ctx.arc(290, 288, 34, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(48, 42, 34, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 100);
    ctx.lineTo(360, 100);
    ctx.stroke();
  });
}

const MATERIALS = {};

function material(name, color, options = {}) {
  if (MATERIALS[name]) return MATERIALS[name];
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.77,
    metalness: 0,
    ...options,
  });
  MATERIALS[name] = mat;
  return mat;
}

function setupMaterials(renderer) {
  const woodTex = makeWoodTexture();
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  makeTileTexture();
  const rugTex = makeRugTexture();
  const skyTex = makeSkyTexture();
  const wallTex = makeWallpaperTexture();
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  wallTex.repeat.set(2, 2);
  const artTex = makeLandscapeTexture();

  MATERIALS.floor = new THREE.MeshStandardMaterial({
    map: woodTex,
    color: '#dcc6b0',
    roughness: 0.66,
    metalness: 0.0,
  });
  MATERIALS.floorWing = MATERIALS.floor.clone();
  MATERIALS.floorWing.map = woodTex.clone();
  MATERIALS.floorWing.map.needsUpdate = true;
  MATERIALS.floorWing.map.repeat.set(3.3, 1.1);
  MATERIALS.floor.map = woodTex.clone();
  MATERIALS.floor.map.needsUpdate = true;
  MATERIALS.floor.map.repeat.set(5.0, 3.0);
  MATERIALS.floor.map.wrapS = MATERIALS.floor.map.wrapT = THREE.RepeatWrapping;
  MATERIALS.floorWing.map.wrapS = MATERIALS.floorWing.map.wrapT = THREE.RepeatWrapping;

  MATERIALS.plaster = new THREE.MeshStandardMaterial({
    map: wallTex,
    color: '#efe7db',
    roughness: 0.96,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  MATERIALS.plasterPlain = new THREE.MeshStandardMaterial({
    color: PALETTE.plaster,
    roughness: 0.95,
    side: THREE.DoubleSide,
  });
  MATERIALS.plasterEdge = material('plasterEdge', '#d5c8b5', { roughness: 0.93 });
  MATERIALS.oak = material('oak', '#9f6e47', { roughness: 0.66 });
  MATERIALS.oakLight = material('oakLight', '#c39160', { roughness: 0.62 });
  MATERIALS.oakDeep = material('oakDeep', '#62452f', { roughness: 0.72 });
  MATERIALS.walnut = material('walnut', '#543b2a', { roughness: 0.67 });
  MATERIALS.linen = material('linen', '#e8dcc9', { roughness: 0.94 });
  MATERIALS.linenShade = material('linenShade', '#ccbca3', { roughness: 0.95 });
  MATERIALS.clay = material('clay', '#b2674c', { roughness: 0.93 });
  MATERIALS.clayDeep = material('clayDeep', '#94503b', { roughness: 0.93 });
  MATERIALS.sage = material('sage', '#69735b', { roughness: 0.86 });
  MATERIALS.sageDeep = material('sageDeep', '#4d5742', { roughness: 0.88 });
  MATERIALS.brass = material('brass', '#c39c5e', { roughness: 0.3, metalness: 0.78 });
  MATERIALS.ink = material('ink', '#28261f', { roughness: 0.62 });
  MATERIALS.white = material('white', '#f1ede4', { roughness: 0.44 });
  MATERIALS.ceramic = material('ceramic', '#e6dfd2', { roughness: 0.35 });
  MATERIALS.concrete = material('concrete', '#b9b1a4', { roughness: 0.92 });
  MATERIALS.rug = new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.98, color: '#ffffff' });
  MATERIALS.glass = new THREE.MeshPhysicalMaterial({
    color: '#bcd3d8',
    roughness: 0.08,
    metalness: 0,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  MATERIALS.fabricCream = material('fabricCream', '#d9c7aa', { roughness: 0.98 });
  MATERIALS.fabricBrown = material('fabricBrown', '#8e5b3e', { roughness: 0.95 });
  MATERIALS.fabricGreen = material('fabricGreen', '#7d8468', { roughness: 0.96 });
  MATERIALS.leaf = material('leaf', '#5c7158', { roughness: 0.84 });
  MATERIALS.leafLight = material('leafLight', '#83936d', { roughness: 0.84 });
  MATERIALS.sky = new THREE.MeshBasicMaterial({ map: skyTex, toneMapped: false });
  MATERIALS.art = new THREE.MeshBasicMaterial({ map: artTex, toneMapped: false });
  MATERIALS.lampshade = new THREE.MeshStandardMaterial({
    color: '#f2e3c6',
    emissive: '#e7b46f',
    emissiveIntensity: 0.45,
    roughness: 0.95,
    side: THREE.DoubleSide,
  });
}

function add(mesh, group, { shadow = true, receive = true } = {}) {
  mesh.castShadow = shadow;
  mesh.receiveShadow = receive;
  group.add(mesh);
  return mesh;
}

function box(geo, mat, group, x = 0, y = 0, z = 0, options) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  return add(mesh, group, options);
}

function block(w, h, d, mat, group, x, y, z, options) {
  return box(new THREE.BoxGeometry(w, h, d), mat, group, x, y, z, options);
}

function rounded(w, h, d, r, mat, group, x, y, z, options) {
  const geo = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2));
  return box(geo, mat, group, x, y, z, options);
}

function cylinder(rt, rb, h, mat, group, x, y, z, segments = 20, options) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segments), mat);
  mesh.position.set(x, y, z);
  return add(mesh, group, options);
}

function sphere(r, mat, group, x, y, z, options) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat);
  mesh.position.set(x, y, z);
  return add(mesh, group, options);
}

function buildRoom(scene) {
  const room = new THREE.Group();
  room.name = 'room';
  scene.add(room);
  const slope = ROOM.roof.slope;

  // A neutral studio floor beneath the cutaway model.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 38),
    new THREE.MeshStandardMaterial({ color: '#e7dfd2', roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(3.5, -0.155, 3.2);
  ground.receiveShadow = true;
  scene.add(ground);

  // Floor, in two rectangles matching the L-shaped room.
  const lower = block(7.0, 0.12, 4.85, MATERIALS.floor, room, 3.5, -0.06, 2.425, { shadow: false });
  lower.receiveShadow = true;
  const wing = block(4.6, 0.12, 1.75, MATERIALS.floorWing, room, 2.3, -0.06, 5.725, { shadow: false });
  wing.receiveShadow = true;

  const outlinePoints = ROOM.polygon.map(([x, z]) => new THREE.Vector3(x, 0.006, z));
  const outline = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(outlinePoints),
    new THREE.LineBasicMaterial({ color: '#55483a', transparent: true, opacity: 0.62 }),
  );
  room.add(outline);

  // --- walls ------------------------------------------------------------
  // West wall: a real sloped-top polygon, extruded just outside the room.
  const wallShape = new THREE.Shape();
  wallShape.moveTo(0, 0);
  wallShape.lineTo(6.6, 0);
  wallShape.lineTo(6.6, 4.3);
  wallShape.lineTo(0, 2.0);
  wallShape.closePath();
  const west = new THREE.Mesh(
    new THREE.ExtrudeGeometry(wallShape, { depth: 0.12, bevelEnabled: false, steps: 1 }),
    MATERIALS.plaster,
  );
  west.rotation.y = -Math.PI / 2;
  west.position.set(0, 0, 0);
  west.castShadow = true;
  west.receiveShadow = true;
  room.add(west);

  // East wall: full-height sloped wall with the entry and side-window openings.
  const eastShape = new THREE.Shape();
  eastShape.moveTo(0, 0);
  eastShape.lineTo(4.85, 0);
  eastShape.lineTo(4.85, 2.0 + slope * 4.85);
  eastShape.lineTo(0, 2.0);
  eastShape.closePath();
  const sideWindowHole = new THREE.Path();
  sideWindowHole.moveTo(0.8, 0.7);
  sideWindowHole.lineTo(0.8, 2.3);
  sideWindowHole.lineTo(2.2, 2.3);
  sideWindowHole.lineTo(2.2, 0.7);
  sideWindowHole.closePath();
  eastShape.holes.push(sideWindowHole);
  const entryHole = new THREE.Path();
  entryHole.moveTo(3.15, 0.02);
  entryHole.lineTo(3.15, 2.12);
  entryHole.lineTo(4.05, 2.12);
  entryHole.lineTo(4.05, 0.02);
  entryHole.closePath();
  eastShape.holes.push(entryHole);
  const east = new THREE.Mesh(
    new THREE.ExtrudeGeometry(eastShape, { depth: 0.12, bevelEnabled: false, steps: 1 }),
    MATERIALS.plaster,
  );
  east.rotation.y = -Math.PI / 2;
  east.position.set(7.12, 0, 0);
  east.castShadow = true;
  east.receiveShadow = true;
  room.add(east);

  // North high wall, built around a real opening for the north window.
  const northZ = 6.665;
  const wallH = 4.3;
  block(1.4, wallH, 0.13, MATERIALS.plaster, room, 0.7, wallH / 2, northZ);
  block(1.0, wallH, 0.13, MATERIALS.plaster, room, 4.1, wallH / 2, northZ);
  block(2.2, 0.7, 0.13, MATERIALS.plaster, room, 2.5, 0.35, northZ);
  block(2.2, 1.7, 0.13, MATERIALS.plaster, room, 2.5, 3.45, northZ);
  // Dark reveal inside the window.
  block(2.26, 0.055, 0.18, MATERIALS.oakDeep, room, 2.5, 0.715, 6.61);
  block(2.26, 0.06, 0.18, MATERIALS.oakDeep, room, 2.5, 2.575, 6.61);

  // Low cutaway walls. Their height makes the interior legible as a model.
  const lowH = 0.32;
  block(7.0, lowH, 0.12, MATERIALS.plasterPlain, room, 3.5, lowH / 2, -0.06);
  block(0.12, lowH, 1.75, MATERIALS.plasterPlain, room, 4.66, lowH / 2, 5.725);
  // A slim oak cap makes the cut line intentional.
  block(7.16, 0.035, 0.17, MATERIALS.oak, room, 3.5, lowH + 0.0175, -0.06);
  block(0.17, 0.035, 1.8, MATERIALS.oak, room, 4.66, lowH + 0.0175, 5.725);

  // --- north window -----------------------------------------------------
  const win = WINDOWS.find((w) => w.id === 'north');
  const winW = win.opening.x1 - win.opening.x0;
  const winH = win.opening.y1 - win.opening.y0;
  const cx = (win.opening.x0 + win.opening.x1) / 2;
  const cy = (win.opening.y0 + win.opening.y1) / 2;
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.0), MATERIALS.sky);
  sky.position.set(2.5, 2.3, 6.9);
  room.add(sky);
  const glass = block(winW - 0.12, winH - 0.12, 0.018, MATERIALS.glass, room, cx, cy, 6.63, {
    shadow: false,
    receive: false,
  });
  glass.renderOrder = 2;
  // Frame.
  const frameT = 0.075;
  block(winW + 0.08, frameT, 0.1, MATERIALS.ink, room, cx, cy + winH / 2 - frameT / 2, 6.575);
  block(winW + 0.08, frameT, 0.1, MATERIALS.ink, room, cx, cy - winH / 2 + frameT / 2, 6.575);
  block(frameT, winH, 0.1, MATERIALS.ink, room, win.opening.x0 + frameT / 2, cy, 6.575);
  block(frameT, winH, 0.1, MATERIALS.ink, room, win.opening.x1 - frameT / 2, cy, 6.575);
  for (const f of [0.33, 0.66]) {
    block(0.045, winH - 0.05, 0.08, MATERIALS.ink, room, win.opening.x0 + winW * f, cy, 6.57);
  }
  // A sheer linen curtain gathered at each side.
  for (const side of [0, 1]) {
    const x = side === 0 ? win.opening.x0 + 0.18 : win.opening.x1 - 0.18;
    const curtain = block(0.3, winH - 0.12, 0.02, MATERIALS.fabricCream, room, x, cy, 6.54, {
      shadow: false,
      receive: false,
    });
    curtain.material = MATERIALS.fabricCream.clone();
    curtain.material.transparent = true;
    curtain.material.opacity = 0.58;
    curtain.castShadow = false;
  }

  // --- east side window -------------------------------------------------
  const eastWin = WINDOWS.find((w) => w.id === 'east');
  const eastCx = (eastWin.strip.z0 + eastWin.strip.z1) / 2;
  const eastSky = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.8), MATERIALS.sky);
  eastSky.position.set(7.35, 1.55, 1.5);
  eastSky.rotation.y = -Math.PI / 2;
  room.add(eastSky);
  block(0.018, 1.59, eastWin.strip.z1 - eastWin.strip.z0 - 0.12, MATERIALS.glass, room, 7.03, 1.485, eastCx, {
    shadow: false,
    receive: false,
  });
  block(0.045, 1.62, 0.045, MATERIALS.ink, room, 7.035, 1.47, eastWin.strip.z0 + 0.03);
  block(0.045, 1.62, 0.045, MATERIALS.ink, room, 7.035, 1.47, eastWin.strip.z1 - 0.03);
  block(0.045, 0.045, eastWin.strip.z1 - eastWin.strip.z0, MATERIALS.ink, room, 7.035, 0.69, eastCx);
  block(0.045, 0.045, eastWin.strip.z1 - eastWin.strip.z0, MATERIALS.ink, room, 7.035, 2.28, eastCx);
  block(0.035, 1.54, 0.04, MATERIALS.ink, room, 7.035, 1.48, eastCx);
  block(0.06, 0.055, eastWin.strip.z1 - eastWin.strip.z0, MATERIALS.oak, room, 7.03, 0.655, eastCx);

  // --- entry portal ------------------------------------------------------
  const doorZ = 4.04;
  block(0.1, 2.22, 0.09, MATERIALS.oak, room, 7.05, 1.11, doorZ);
  block(0.1, 2.22, 0.09, MATERIALS.oak, room, 7.05, 1.11, doorZ - 0.9);
  block(0.1, 0.1, 1.0, MATERIALS.oak, room, 7.05, 2.17, doorZ - 0.45);
  // Open door leaf, hinged on the southern jamb and swinging inward.
  const doorHinge = new THREE.Group();
  doorHinge.position.set(7.0, 0, doorZ);
  doorHinge.rotation.y = 72 * DEG;
  block(0.045, 2.04, 0.9, MATERIALS.oak, doorHinge, 0, 1.04, -0.45);
  block(0.052, 1.07, 0.56, MATERIALS.oakLight, doorHinge, -0.002, 1.36, -0.45);
  block(0.052, 0.04, 0.8, MATERIALS.oakDeep, doorHinge, -0.002, 0.46, -0.45);
  sphere(0.027, MATERIALS.brass, doorHinge, -0.03, 1.02, -0.77);
  room.add(doorHinge);
  // A small door mat inside the threshold.
  block(0.05, 0.012, 0.55, MATERIALS.fabricCream, room, 6.66, 0.018, 3.6, { shadow: false });

  // The sloped west wall and the 2.0 m south edge explain the roof geometry;
  // rafters are intentionally omitted so the cutaway stays readable.

  // --- structural column -------------------------------------------------
  const column = block(0.35, 2.99, 0.35, MATERIALS.concrete, room, 4.975, 1.495, 2.775);
  column.castShadow = true;

  // --- kitchen -----------------------------------------------------------
  buildKitchen(room);
  buildBathroom(room);

  // A framed landscape on the short west wall beside the kitchen.
  const art = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.82), MATERIALS.art);
  art.position.set(0.011, 2.55, 4.35);
  art.rotation.y = Math.PI / 2;
  room.add(art);
  block(0.02, 0.9, 0.7, MATERIALS.oakDeep, room, 0.005, 2.55, 4.35);

  return room;
}

function buildKitchen(room) {
  const g = new THREE.Group();
  g.name = 'kitchen';
  room.add(g);
  // Base run, z 4.95..6.0.
  block(0.6, 0.84, 1.05, MATERIALS.sage, g, 0.3, 0.42, 5.475);
  block(0.66, 0.055, 1.1, MATERIALS.ceramic, g, 0.33, 0.892, 5.475);
  block(0.6, 0.08, 1.05, MATERIALS.ink, g, 0.3, 0.04, 5.475);
  // Cabinet fronts and brass pulls.
  for (const z of [5.18, 5.75]) {
    block(0.018, 0.72, 0.48, MATERIALS.sageDeep, g, 0.608, 0.44, z);
    block(0.022, 0.022, 0.14, MATERIALS.brass, g, 0.62, 0.69, z + 0.16);
  }
  // Fridge at the high end.
  block(0.6, 1.92, 0.47, MATERIALS.ceramic, g, 0.3, 0.96, 6.235);
  block(0.018, 1.82, 0.42, MATERIALS.plasterEdge, g, 0.608, 0.98, 6.235);
  block(0.022, 0.35, 0.025, MATERIALS.brass, g, 0.63, 1.26, 6.08);
  // Backsplash.
  block(0.01, 0.78, 1.02, MATERIALS.ceramic, g, 0.012, 1.27, 5.475);
  // Upper cabinet.
  block(0.32, 0.65, 0.78, MATERIALS.sage, g, 0.16, 2.04, 5.35);
  block(0.014, 0.55, 0.7, MATERIALS.sageDeep, g, 0.326, 2.04, 5.35);
  block(0.016, 0.016, 0.16, MATERIALS.brass, g, 0.342, 1.83, 5.62);
  // Open shelf with jars.
  block(0.3, 0.035, 0.46, MATERIALS.oak, g, 0.15, 1.72, 5.95);
  const jarColors = ['#c07c52', '#d6bf8a', '#75856d'];
  for (let i = 0; i < 3; i += 1) {
    cylinder(0.05, 0.055, 0.15 + i * 0.03, material(`jar${i}`, jarColors[i], { roughness: 0.35 }),
      g, 0.14, 1.84 + i * 0.015, 5.8 + i * 0.16, 18);
    cylinder(0.04, 0.04, 0.025, MATERIALS.brass, g, 0.14, 1.94 + i * 0.015, 5.8 + i * 0.16, 18);
  }
  // Sink + brass tap.
  block(0.38, 0.018, 0.44, MATERIALS.ink, g, 0.34, 0.925, 5.28, { shadow: false });
  block(0.28, 0.012, 0.34, material('sink', '#8b8d86', { roughness: 0.4, metalness: 0.35 }), g, 0.34, 0.936, 5.28, { shadow: false });
  const tap = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 24, Math.PI), MATERIALS.brass);
  tap.position.set(0.58, 1.03, 5.28);
  tap.rotation.y = Math.PI / 2;
  g.add(tap);
  block(0.02, 0.1, 0.02, MATERIALS.brass, g, 0.58, 0.98, 5.28);
  // Hob.
  block(0.38, 0.012, 0.42, MATERIALS.ink, g, 0.34, 0.927, 5.82, { shadow: false });
  for (const z of [5.72, 5.92]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 8, 24), MATERIALS.plasterEdge);
    ring.position.set(0.34, 0.936, z);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }
  // A cutting board and a bowl.
  rounded(0.22, 0.025, 0.32, 0.008, MATERIALS.oakLight, g, 0.36, 0.945, 6.0, { shadow: false });
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 12, 0, TAU, 0, Math.PI / 2), MATERIALS.ceramic);
  bowl.rotation.x = Math.PI;
  bowl.scale.y = 0.5;
  bowl.position.set(0.31, 0.975, 5.6);
  bowl.castShadow = true;
  g.add(bowl);
  // A small trailing plant on the upper shelf.
  cylinder(0.06, 0.07, 0.12, MATERIALS.clayDeep, g, 0.2, 1.8, 5.16, 16);
  for (let i = 0; i < 5; i += 1) {
    const leaf = sphere(0.055, i % 2 ? MATERIALS.leaf : MATERIALS.leafLight, g, 0.14 + (i % 3) * 0.06, 1.88 + (i % 2) * 0.06, 5.14 + (i % 2) * 0.06, { shadow: false });
    leaf.scale.set(1.4, 0.35, 0.8);
  }
}

function buildBathroom(room) {
  const g = new THREE.Group();
  g.name = 'bath';
  room.add(g);
  // Floor tile.
  block(1.8, 0.02, 1.8, MATERIALS.ceramic, g, 0.9, 0.01, 0.9, { shadow: false });
  // North wall, full height, with a small window-free tiled face.
  block(1.8, 2.2, 0.08, MATERIALS.plasterPlain, g, 0.9, 1.1, 1.8);
  // East wall with a door opening z 0.55..1.45.
  block(0.08, 2.2, 0.55, MATERIALS.plasterPlain, g, 1.8, 1.1, 0.275);
  block(0.08, 2.2, 0.35, MATERIALS.plasterPlain, g, 1.8, 1.1, 1.625);
  block(0.08, 0.2, 0.9, MATERIALS.plasterPlain, g, 1.8, 2.1, 1.0);
  // Tiled inside faces.
  block(1.78, 1.9, 0.01, MATERIALS.ceramic, g, 0.9, 1.1, 1.755, { shadow: false });
  block(0.01, 1.9, 1.78, MATERIALS.ceramic, g, 0.035, 1.1, 0.9, { shadow: false });
  // Shower tray and glass screen.
  block(0.82, 0.06, 0.8, MATERIALS.white, g, 0.47, 0.03, 1.35);
  const screen = block(0.02, 1.95, 0.78, MATERIALS.glass, g, 0.88, 0.99, 1.37, { shadow: false, receive: false });
  screen.renderOrder = 2;
  const screen2 = block(0.79, 1.95, 0.02, MATERIALS.glass, g, 0.47, 0.99, 0.97, { shadow: false, receive: false });
  screen2.renderOrder = 2;
  block(0.035, 1.95, 0.035, MATERIALS.ink, g, 0.88, 0.99, 0.97);
  // Rain shower.
  block(0.02, 0.62, 0.02, MATERIALS.brass, g, 0.17, 1.85, 1.63);
  cylinder(0.15, 0.18, 0.035, MATERIALS.brass, g, 0.17, 1.55, 1.63, 24);
  block(0.18, 0.02, 0.18, MATERIALS.ink, g, 0.17, 1.5, 1.63, { shadow: false });
  // Vanity and basin, on the north wall outside the shower.
  block(0.54, 0.06, 0.28, MATERIALS.oak, g, 1.31, 0.82, 1.63);
  block(0.5, 0.14, 0.26, MATERIALS.plasterEdge, g, 1.31, 0.9, 1.63);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.09, 24), MATERIALS.white);
  basin.position.set(1.31, 0.96, 1.63);
  basin.castShadow = true;
  g.add(basin);
  const mirror = new THREE.Mesh(new THREE.CircleGeometry(0.26, 32), new THREE.MeshStandardMaterial({ color: '#aebdbf', roughness: 0.1, metalness: 0.75 }));
  mirror.position.set(1.31, 1.43, 1.748);
  mirror.rotation.y = Math.PI;
  g.add(mirror);
  // Toilet.
  block(0.36, 0.36, 0.28, MATERIALS.white, g, 0.32, 0.2, 0.3);
  rounded(0.36, 0.12, 0.42, 0.12, MATERIALS.white, g, 0.32, 0.43, 0.38);
  block(0.36, 0.42, 0.12, MATERIALS.white, g, 0.32, 0.55, 0.73);
  // Towel on a rail.
  block(0.02, 0.02, 0.28, MATERIALS.brass, g, 1.7, 1.35, 1.64, { shadow: false });
  block(0.015, 0.42, 0.26, MATERIALS.fabricCream, g, 1.72, 1.13, 1.64, { shadow: false });
}

// -------------------------------------------------------------------------
// Furniture builders. The group origin is the floor-level footprint centre.
// +Z is the front of each piece unless noted.
// -------------------------------------------------------------------------

function makeBed(spec, group) {
  const { w, d, h } = spec;
  const double = w > 1.25;
  // Feet.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      block(0.07, 0.12, 0.07, MATERIALS.walnut, group, sx * (w / 2 - 0.11), 0.06, sz * (d / 2 - 0.12));
    }
  }
  rounded(w, 0.16, d, 0.035, MATERIALS.oak, group, 0, 0.18, 0);
  rounded(w - 0.07, 0.2, d - 0.09, 0.07, MATERIALS.linen, group, 0, 0.35, 0);
  // Duvet nearer the foot.
  rounded(w - 0.04, 0.11, d * 0.56, 0.06, MATERIALS.fabricCream, group, -0.01, 0.455, d * 0.14);
  rounded(w * 0.52, 0.03, d * 0.32, 0.02, MATERIALS.clay, group, w * 0.22, 0.515, d * 0.28);
  // Pillows near the headboard.
  const pillowZ = -d / 2 + 0.31;
  if (double) {
    for (const x of [-w * 0.23, w * 0.23]) {
      rounded(w * 0.36, 0.14, 0.34, 0.08, MATERIALS.linenShade, group, x, 0.52, pillowZ);
    }
  } else {
    rounded(w * 0.56, 0.14, 0.34, 0.08, MATERIALS.linenShade, group, 0, 0.52, pillowZ);
  }
  // Headboard.
  const headH = double ? 0.82 : 0.7;
  rounded(w + 0.04, headH, 0.07, 0.03, MATERIALS.oak, group, 0, headH / 2 + 0.03, -d / 2 + 0.03);
  block(w - 0.06, 0.03, 0.09, MATERIALS.oakDeep, group, 0, 0.75, -d / 2 + 0.032, { shadow: false });
  // A folded throw at the foot.
  rounded(w * 0.58, 0.04, d * 0.2, 0.02, MATERIALS.sage, group, -w * 0.12, 0.54, d * 0.32);
  return group;
}

function makeSofa(spec, group) {
  const { w, d } = spec;
  // Short legs.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      block(0.07, 0.1, 0.07, MATERIALS.walnut, group, sx * (w / 2 - 0.14), 0.05, sz * (d / 2 - 0.1));
    }
  }
  rounded(w, 0.28, d, 0.1, MATERIALS.clay, group, 0, 0.26, 0);
  // Seat cushions.
  const n = w > 1.45 ? 2 : 1;
  const cushionW = (w - 0.28) / n - 0.035;
  for (let i = 0; i < n; i += 1) {
    const x = -((w - 0.28) / 2) + (i + 0.5) * ((w - 0.28) / n);
    rounded(cushionW, 0.16, 0.59, 0.08, MATERIALS.clay, group, x, 0.46, 0.1);
    // A low back cushion.
    rounded(cushionW, 0.32, 0.17, 0.07, MATERIALS.clayDeep, group, x, 0.65, -0.28);
  }
  rounded(w - 0.06, 0.52, 0.15, 0.08, MATERIALS.clayDeep, group, 0, 0.66, -d / 2 + 0.11);
  for (const sx of [-1, 1]) {
    rounded(0.15, 0.47, d - 0.01, 0.07, MATERIALS.clayDeep, group, sx * (w / 2 - 0.075), 0.49, 0);
  }
  // Two soft accents, intentionally different from the base.
  const pillowA = rounded(0.32, 0.3, 0.11, 0.07, MATERIALS.fabricGreen, group, -w * 0.22, 0.68, -0.14);
  pillowA.rotation.z = 11 * DEG;
  const pillowB = rounded(0.28, 0.28, 0.1, 0.07, MATERIALS.fabricCream, group, w * 0.24, 0.66, -0.15);
  pillowB.rotation.z = -14 * DEG;
  return group;
}

function makeDesk(spec, group) {
  const { w, d } = spec;
  // Top.
  rounded(w, 0.055, d, 0.02, MATERIALS.oak, group, 0, 0.745, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      block(0.055, 0.72, 0.055, MATERIALS.oakDeep, group, sx * (w / 2 - 0.09), 0.36, sz * (d / 2 - 0.08));
    }
  }
  // Slim drawer box on the right side.
  block(0.4, 0.13, d - 0.08, MATERIALS.oakLight, group, w / 2 - 0.3, 0.62, 0);
  for (let i = 0; i < 2; i += 1) {
    block(0.38, 0.11, 0.012, MATERIALS.oakLight, group, w / 2 - 0.3, 0.62, (i - 0.5) * 0.0 + (d / 2 - 0.04) - i * 0.0);
  }
  // A closed notebook, a pen cup and a tiny lamp.
  rounded(0.24, 0.025, 0.18, 0.008, MATERIALS.fabricCream, group, -w * 0.25, 0.785, 0.05);
  block(0.16, 0.025, 0.22, MATERIALS.sageDeep, group, -w * 0.25, 0.8, 0.05);
  cylinder(0.035, 0.04, 0.08, MATERIALS.ceramic, group, w * 0.25, 0.81, 0.11, 16);
  block(0.009, 0.22, 0.009, MATERIALS.brass, group, w * 0.16, 0.98, -0.14);
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 0.1, 20, 1, true), MATERIALS.lampshade);
  lampShade.position.set(w * 0.16, 1.08, -0.14);
  lampShade.castShadow = false;
  group.add(lampShade);
  cylinder(0.06, 0.07, 0.025, MATERIALS.brass, group, w * 0.16, 0.78, -0.14, 16);
  return group;
}

function makeChair(spec, group) {
  const { w, d } = spec;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      block(0.04, 0.44, 0.04, MATERIALS.oakDeep, group, sx * (w / 2 - 0.08), 0.22, sz * (d / 2 - 0.08));
    }
  }
  rounded(w - 0.06, 0.055, d - 0.05, 0.025, MATERIALS.linenShade, group, 0, 0.47, 0);
  block(0.045, 0.48, 0.045, MATERIALS.oakDeep, group, -w / 2 + 0.09, 0.7, -d / 2 + 0.08);
  block(0.045, 0.48, 0.045, MATERIALS.oakDeep, group, w / 2 - 0.09, 0.7, -d / 2 + 0.08);
  block(w - 0.16, 0.04, 0.04, MATERIALS.oakDeep, group, 0, 0.93, -d / 2 + 0.08);
  rounded(w - 0.18, 0.27, 0.045, 0.02, MATERIALS.fabricCream, group, 0, 0.745, -d / 2 + 0.07);
  block(w - 0.2, 0.03, 0.045, MATERIALS.oakDeep, group, 0, 0.6, -d / 2 + 0.07);
  return group;
}

function makeWardrobe(spec, group) {
  const { w, d, h } = spec;
  block(w, 0.07, d, MATERIALS.ink, group, 0, 0.035, 0);
  rounded(w, h - 0.07, d - 0.02, 0.025, MATERIALS.sage, group, 0, 0.07 + (h - 0.07) / 2, 0);
  // Two doors on the +Z face.
  const doorW = (w - 0.08) / 2;
  for (const sx of [-1, 1]) {
    block(doorW, h - 0.22, 0.025, MATERIALS.sageDeep, group, sx * (doorW / 2 + 0.018), 0.1 + (h - 0.22) / 2, d / 2 - 0.005);
    block(0.028, 0.38, 0.025, MATERIALS.brass, group, sx * 0.06, 1.1, d / 2 + 0.012);
    // Textured rattan-like inset.
    const inset = block(doorW - 0.1, h * 0.34, 0.012, MATERIALS.fabricCream, group, sx * (doorW / 2 + 0.018), 1.28, d / 2 + 0.007, { shadow: false });
    inset.material = MATERIALS.fabricCream.clone();
    inset.material.roughness = 0.92;
  }
  // Top shadow line / crown.
  block(w + 0.02, 0.035, d + 0.01, MATERIALS.oakDeep, group, 0, h - 0.02, 0, { shadow: false });
  return group;
}

function makeBookshelf(spec, group) {
  const { w, d, h } = spec;
  block(w, 0.045, d, MATERIALS.oak, group, 0, h - 0.0225, 0);
  for (const sx of [-1, 1]) block(0.045, h, d, MATERIALS.oak, group, sx * (w / 2 - 0.0225), h / 2, 0);
  block(w - 0.06, h - 0.14, 0.022, MATERIALS.oakDeep, group, 0, h / 2, -d / 2 + 0.02);
  const shelfYs = [0.12, 0.52, 0.93, 1.34];
  for (const y of shelfYs) block(w - 0.09, 0.03, d - 0.025, MATERIALS.oak, group, 0, y, 0);
  const rand = mulberry32(1729);
  const colors = ['#b85b43', '#d1a655', '#4d6655', '#34556a', '#d7c8ab', '#744a34', '#8f6a4e'];
  const bookMats = colors.map((c, i) => material(`book${i}`, c, { roughness: 0.92 }));
  const shelves = [0.15, 0.55, 0.96, 1.37];
  for (let s = 0; s < shelves.length; s += 1) {
    let x = -w / 2 + 0.12;
    while (x < w / 2 - 0.12) {
      if (rand() < 0.16) {
        x += 0.1 + rand() * 0.12;
        continue;
      }
      const bw = 0.022 + rand() * 0.025;
      const bh = 0.18 + rand() * 0.2;
      const bd = 0.19 + rand() * 0.04;
      const mat = bookMats[Math.floor(rand() * bookMats.length)];
      const book = block(bw, bh, bd, mat, group, x + bw / 2, shelves[s] + bh / 2 + 0.015, 0.03 + rand() * 0.015, { shadow: true });
      book.rotation.z = (rand() - 0.5) * 0.04;
      x += bw + 0.006;
    }
  }
  // A small ceramic object on the top shelf.
  cylinder(0.07, 0.09, 0.16, MATERIALS.ceramic, group, w * 0.1, 1.51, 0.02, 18);
  // A little trailing plant at the top edge (decor, not part of the footprint).
  cylinder(0.055, 0.065, 0.1, MATERIALS.clayDeep, group, -w * 0.3, h + 0.05, 0.0, 16);
  for (let i = 0; i < 5; i += 1) {
    const leaf = sphere(0.05, i % 2 ? MATERIALS.leaf : MATERIALS.leafLight, group, -w * 0.3 + (i - 2) * 0.04, h + 0.14 + (i % 2) * 0.04, 0.02 + (i % 3) * 0.03, { shadow: false });
    leaf.scale.set(1.25, 0.45, 0.85);
  }
  return group;
}

function makeCoffeeTable(spec, group) {
  const { w, d } = spec;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, 0.04, 40), MATERIALS.walnut);
  top.scale.z = d / w;
  top.position.y = 0.37;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);
  for (const x of [-w * 0.3, w * 0.3]) {
    for (const z of [-d * 0.22, d * 0.22]) {
      cylinder(0.014, 0.019, 0.35, MATERIALS.ink, group, x, 0.18, z, 12);
    }
  }
  const shelf = new THREE.Mesh(new THREE.CylinderGeometry(w / 2 - 0.04, w / 2 - 0.04, 0.025, 40), MATERIALS.oakDeep);
  shelf.scale.z = d / w;
  shelf.position.y = 0.13;
  shelf.receiveShadow = true;
  group.add(shelf);
  rounded(0.2, 0.025, 0.28, 0.01, MATERIALS.fabricCream, group, -0.13, 0.405, 0.02);
  rounded(0.16, 0.02, 0.2, 0.008, MATERIALS.clay, group, -0.13, 0.43, 0.02);
  cylinder(0.04, 0.045, 0.08, MATERIALS.ceramic, group, 0.2, 0.43, -0.06, 16);
  return group;
}

function makeBench(spec, group) {
  const { w, d } = spec;
  block(w, 0.34, d, MATERIALS.oak, group, 0, 0.17, 0);
  block(w, 0.08, d - 0.025, MATERIALS.ink, group, 0, 0.04, 0);
  rounded(w - 0.04, 0.11, d - 0.03, 0.045, MATERIALS.linenShade, group, 0, 0.385, 0);
  const drawerW = (w - 0.09) / 2;
  for (const sx of [-1, 1]) {
    block(drawerW, 0.23, 0.012, MATERIALS.oakLight, group, sx * (drawerW / 2 + 0.02), 0.21, d / 2 + 0.006);
    block(0.06, 0.012, 0.012, MATERIALS.brass, group, sx * (drawerW / 2 + 0.02), 0.25, d / 2 + 0.016, { shadow: false });
  }
  rounded(0.28, 0.3, 0.11, 0.07, MATERIALS.fabricGreen, group, w * 0.22, 0.57, -0.03);
  group.children[group.children.length - 1].rotation.x = 8 * DEG;
  return group;
}

function makeFloorLamp(spec, group) {
  const { h } = spec;
  cylinder(0.14, 0.16, 0.035, MATERIALS.brass, group, 0, 0.018, 0, 28);
  cylinder(0.012, 0.012, h - 0.28, MATERIALS.brass, group, 0, (h - 0.28) / 2 + 0.03, 0, 14);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.28, 28, 1, true), MATERIALS.lampshade);
  shade.position.y = h - 0.14;
  shade.castShadow = false;
  group.add(shade);
  sphere(0.055, material('bulb', '#ffd9a2', { emissive: '#ffbd67', emissiveIntensity: 2.2, roughness: 0.5 }), group, 0, h - 0.18, 0, { shadow: false });
  // A small warm contribution; shadows stay off for performance.
  const light = new THREE.PointLight('#ffd1a0', 2.4, 3.4, 2);
  light.position.set(0, h - 0.25, 0);
  group.add(light);
  return group;
}

function makeRug(spec, group) {
  const { w, d } = spec;
  const rug = block(w, 0.014, d, MATERIALS.rug, group, 0, 0.008, 0, { shadow: false });
  rug.receiveShadow = true;
  return group;
}

const BUILDERS = {
  bed: makeBed,
  sofa: makeSofa,
  desk: makeDesk,
  chair: makeChair,
  wardrobe: makeWardrobe,
  bookshelf: makeBookshelf,
  coffeeTable: makeCoffeeTable,
  bench: makeBench,
  floorLamp: makeFloorLamp,
  rug: makeRug,
};

function buildFurniture(type) {
  const spec = CATALOG[type];
  if (!spec) throw new Error(`Unknown furniture type: ${type}`);
  const group = new THREE.Group();
  group.name = `item-${type}`;
  group.userData.type = type;
  group.userData.itemKey = null;
  const builder = BUILDERS[spec.kind];
  if (!builder) throw new Error(`No builder for ${spec.kind}`);
  builder(spec, group);
  group.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
    object.userData.itemKey = null;
  });
  return group;
}

function disposeObject(object) {
  object.traverse((child) => {
    if (child.isMesh) {
      child.geometry?.dispose();
      // Materials are shared. Clone only where explicitly created per item.
      if (child.material?.userData?.owned) child.material.dispose();
    }
  });
}

export function createAtticScene(host, options = {}) {
  const reducedMotion = Boolean(options.reducedMotion);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
  } catch (error) {
    throw new Error('WebGL2 is unavailable in this browser.', { cause: error });
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.domElement.setAttribute('aria-label', '栖居 42 三维公寓布置场景');
  renderer.domElement.setAttribute('role', 'img');
  host.appendChild(renderer.domElement);

  setupMaterials(renderer);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#ebe3d5');
  scene.fog = new THREE.Fog('#ebe3d5', 22, 38);

  const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 80);
  camera.position.set(7.0, 9.9, -10.3);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(3.35, 0.72, 2.9);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.rotateSpeed = 0.56;
  controls.zoomSpeed = 0.8;
  controls.panSpeed = 0.65;
  controls.minDistance = 5.4;
  controls.maxDistance = 27;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = Math.PI / 2 - 0.035;
  controls.enablePan = true;
  controls.screenSpacePanning = false;
  controls.mouseButtons = {
    LEFT: THREE.MOUSE.ROTATE,
    MIDDLE: THREE.MOUSE.DOLLY,
    RIGHT: THREE.MOUSE.PAN,
  };
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  // Soft daylight: a sun from beyond the high north window, plus a cool fill.
  const hemisphere = new THREE.HemisphereLight('#fff6e6', '#6a6050', 0.84);
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight('#ffe3be', 2.85);
  sun.position.set(3.2, 10.5, 15.5);
  sun.target.position.set(3.2, 0.3, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -7.4;
  sun.shadow.camera.right = 7.4;
  sun.shadow.camera.top = 9.2;
  sun.shadow.camera.bottom = -8.8;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 32;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.022;
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight('#dbe6ef', 0.76);
  fill.position.set(10, 7, -4);
  fill.target.position.set(3.2, 1.2, 2.8);
  scene.add(fill);
  scene.add(fill.target);
  const rim = new THREE.DirectionalLight('#ffd7aa', 0.5);
  rim.position.set(-5, 5, 8);
  rim.target.position.set(3.2, 1, 3);
  scene.add(rim);
  scene.add(rim.target);

  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.58;
    pmrem.dispose();
  } catch {
    // The scene still reads correctly without image-based lighting.
  }

  const room = buildRoom(scene);

  const itemsRoot = new THREE.Group();
  itemsRoot.name = 'furniture';
  scene.add(itemsRoot);

  const routeRoot = new THREE.Group();
  routeRoot.name = 'circulation-routes';
  routeRoot.visible = false;
  scene.add(routeRoot);

  const groups = new Map();
  let selectedKey = null;
  let outline = null;

  const views = {
    overview: { pos: [7.0, 9.9, -10.3], target: [3.75, 0.95, 2.7] },
    window: { pos: [6.15, 3.7, -1.2], target: [2.5, 1.2, 5.2] },
    entry: { pos: [2.45, 3.85, -1.25], target: [6.15, 1.0, 3.35] },
  };
  let currentView = 'overview';
  let viewDirty = false;
  let cameraTween = null;
  const viewShift = { x: 0, y: 0 };

  function applyViewShift() {
    const width = host.clientWidth || 1;
    const height = host.clientHeight || 1;
    if (viewShift.x || viewShift.y) {
      camera.setViewOffset(width, height, viewShift.x, viewShift.y, width, height);
    } else {
      camera.clearViewOffset();
    }
  }

  function setViewShift(x, y = 0) {
    viewShift.x = Number(x) || 0;
    viewShift.y = Number(y) || 0;
    applyViewShift();
  }

  function setFov(value) {
    camera.fov = Number(value) || 33;
    camera.updateProjectionMatrix();
  }

  function overviewForAspect(view) {
    const pos = new THREE.Vector3(...view.pos);
    const target = new THREE.Vector3(...view.target);
    const aspect = camera.aspect || 1;
    if (view === views.overview) {
      if (aspect < 0.72) {
        // Phone-sized view: frame the whole L above the bottom inspector sheet.
        pos.set(9.0, 15.0, -18.0);
        target.set(3.75, 1.3, 2.7);
      } else if (aspect < 1.08) {
        const offset = pos.clone().sub(target).multiplyScalar(1.35);
        pos.copy(target).add(offset);
      }
    }
    return { pos, target };
  }

  function setView(name, animate = true) {
    name = views[name] ? name : 'overview';
    const view = views[name] || views.overview;
    const dest = overviewForAspect(view);
    currentView = name;
    viewDirty = false;
    if (!animate || reducedMotion) {
      camera.position.copy(dest.pos);
      controls.target.copy(dest.target);
      controls.update();
      cameraTween = null;
      return;
    }
    cameraTween = {
      started: performance.now(),
      duration: 720,
      fromPos: camera.position.clone(),
      toPos: dest.pos,
      fromTarget: controls.target.clone(),
      toTarget: dest.target,
    };
  }

  controls.addEventListener('start', () => {
    viewDirty = true;
    cameraTween = null;
  });

  function updateOutline() {
    if (!selectedKey || !groups.has(selectedKey)) {
      if (outline) outline.visible = false;
      return;
    }
    const group = groups.get(selectedKey);
    if (!outline) {
      outline = new THREE.BoxHelper(group, 0xf0b061);
      outline.material.depthTest = false;
      outline.material.transparent = true;
      outline.material.opacity = 0.95;
      outline.material.toneMapped = false;
      outline.renderOrder = 20;
      scene.add(outline);
    }
    outline.setFromObject(group);
    outline.visible = true;
  }

  function disposeGroup(group) {
    group.traverse((child) => {
      if (child.isMesh) {
        child.geometry?.dispose();
        if (child.material?.userData?.owned) child.material.dispose();
      }
    });
    itemsRoot.remove(group);
  }

  function syncItems(items) {
    const wanted = new Map(items.map((it) => [it.key, it]));
    for (const [key, group] of groups) {
      const next = wanted.get(key);
      if (!next || next.type !== group.userData.type) {
        if (selectedKey === key) selectedKey = null;
        disposeGroup(group);
        groups.delete(key);
      }
    }
    for (const it of items) {
      let group = groups.get(it.key);
      if (!group) {
        group = buildFurniture(it.type);
        group.userData.itemKey = it.key;
        group.traverse((object) => {
          object.userData.itemKey = it.key;
        });
        itemsRoot.add(group);
        groups.set(it.key, group);
      }
      group.position.set(it.x, 0, it.z);
      group.rotation.y = toRadians(normalizeRotation(it.rot));
    }
    if (selectedKey && !groups.has(selectedKey)) selectedKey = null;
    updateOutline();
  }

  function select(key) {
    selectedKey = key && groups.has(key) ? key : null;
    updateOutline();
    return selectedKey;
  }

  function selected() {
    return selectedKey;
  }

  function setRoutes(routes) {
    for (const child of routeRoot.children) {
      if (child.isLine) child.geometry?.dispose();
      if (child.isMesh) child.geometry?.dispose();
    }
    routeRoot.clear();
    routeRoot.visible = Boolean(routes && routes.length);
    if (!routes || !routes.length) return;
    const lineMat = new THREE.LineBasicMaterial({
      color: '#b55236',
      transparent: true,
      opacity: 0.92,
      depthTest: true,
      toneMapped: false,
    });
    const dotMat = new THREE.MeshBasicMaterial({ color: '#b55236', toneMapped: false });
    for (const route of routes) {
      if (route.points.length < 2) continue;
      const pts = route.points.map((p) => new THREE.Vector3(p.x, 0.07, p.z));
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat);
      line.renderOrder = 7;
      routeRoot.add(line);
      const target = pts[pts.length - 1];
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.06, 18), dotMat);
      dot.rotation.x = -Math.PI / 2;
      dot.position.set(target.x, 0.075, target.z);
      routeRoot.add(dot);
    }
    const entry = ANCHORS[0];
    const startDot = new THREE.Mesh(new THREE.CircleGeometry(0.07, 18), dotMat);
    startDot.rotation.x = -Math.PI / 2;
    startDot.position.set(entry.x, 0.078, entry.z);
    routeRoot.add(startDot);
  }

  function pick(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(itemsRoot.children, true);
    for (const hit of hits) {
      let object = hit.object;
      while (object && !object.userData.itemKey) object = object.parent;
      if (object?.userData.itemKey) return object.userData.itemKey;
    }
    return null;
  }

  function groundPoint(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const target = new THREE.Vector3();
    return raycaster.ray.intersectPlane(plane, target) ? target : null;
  }

  function setInteractionMode(mode) {
    const edit = mode === 'edit';
    controls.mouseButtons.LEFT = edit ? null : THREE.MOUSE.ROTATE;
    controls.mouseButtons.RIGHT = edit ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN;
    controls.touches.ONE = edit ? null : THREE.TOUCH.ROTATE;
    controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    renderer.domElement.style.cursor = edit ? 'default' : 'grab';
  }

  function projectPoint(x, y, z) {
    const vector = new THREE.Vector3(x, y, z).project(camera);
    return {
      x: (vector.x * 0.5 + 0.5) * host.clientWidth,
      y: (1 - (vector.y * 0.5 + 0.5)) * host.clientHeight,
      visible: vector.z > -1 && vector.z < 1,
    };
  }

  async function screenshot() {
    const wasVisible = outline?.visible;
    if (outline) outline.visible = false;
    renderer.render(scene, camera);
    const blob = await new Promise((resolve) => {
      renderer.domElement.toBlob((result) => resolve(result), 'image/png');
    });
    if (outline) outline.visible = Boolean(wasVisible);
    return blob;
  }

  function resize() {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const nextFov = camera.aspect < 0.72 ? 40 : 33;
    if (Math.abs(camera.fov - nextFov) > 0.01) {
      camera.fov = nextFov;
    }
    camera.updateProjectionMatrix();
    applyViewShift();
    if (!viewDirty) setView(currentView, false);
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  resize();

  let last = performance.now();
  let frames = 0;
  function tick(now) {
    const delta = Math.min(0.1, (now - last) / 1000);
    last = now;
    frames += 1;
    if (cameraTween) {
      const t = Math.min(1, (now - cameraTween.started) / cameraTween.duration);
      const eased = 1 - (1 - t) ** 3;
      camera.position.lerpVectors(cameraTween.fromPos, cameraTween.toPos, eased);
      controls.target.lerpVectors(cameraTween.fromTarget, cameraTween.toTarget, eased);
      if (t >= 1) cameraTween = null;
    }
    controls.update(delta);
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(tick);
  resize();

  function dispose() {
    renderer.setAnimationLoop(null);
    resizeObserver.disconnect();
    controls.dispose();
    disposeObject(room);
    for (const group of groups.values()) disposeObject(group);
    renderer.dispose();
    renderer.domElement.remove();
  }

  return {
    scene,
    camera,
    controls,
    renderer,
    setView,
    syncItems,
    select,
    selected,
    setRoutes,
    pick,
    groundPoint,
    setInteractionMode,
    setViewShift,
    setFov,
    projectPoint,
    screenshot,
    resize,
    dispose,
    debug: () => ({ frames, groups: groups.size, selectedKey }),
  };
}


