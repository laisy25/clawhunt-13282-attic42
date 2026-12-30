import {
  CATALOG,
  FIXED,
  MODES,
  MODE_ORDER,
  RESERVED,
  ROOM,
} from './data.js';
import {
  cloneItems,
  evaluate,
  normalizeRotation,
  preset,
  rectOf,
  serializeScheme,
} from './engine.js';
import { createAtticScene } from './scene.js';
import './style.css';

const $ = (selector) => document.querySelector(selector);

const dom = {
  canvasHost: $('#canvasHost'),
  modeTabs: $('#modeTabs'),
  routeToggle: $('#routeToggle'),
  interactionToggle: $('#interactionToggle'),
  interactionIcon: $('#interactionIcon'),
  interactionLabel: $('#interactionLabel'),
  undoBtn: $('#undoBtn'),
  redoBtn: $('#redoBtn'),
  resetBtn: $('#resetBtn'),
  minimap: $('#minimap'),
  areaLabel: $('#areaLabel'),
  programCount: $('#programCount'),
  programList: $('#programList'),
  remainingLabel: $('#remainingLabel'),
  budgetValue: $('#budgetValue'),
  budgetCap: $('#budgetCap'),
  budgetFill: $('#budgetFill'),
  inspector: $('#inspector'),
  statusPill: $('#statusPill'),
  checksCount: $('#checksCount'),
  checksList: $('#checksList'),
  metricsGrid: $('#metricsGrid'),
  exportJson: $('#exportJson'),
  exportPng: $('#exportPng'),
  modeQuote: $('#modeQuote'),
  modeBlurb: $('#modeBlurb'),
  hint: $('#hint'),
  viewChips: document.querySelectorAll('.view-chips button'),
  toast: $('#toast'),
  fallback: $('#fallback'),
  rightPanel: $('.right-panel'),
};

const ITEM_COLORS = {
  bed140: '#a86e48',
  bed180: '#9f6544',
  guestBed: '#b37d55',
  desk140: '#b78153',
  desk160: '#af7950',
  chair: '#b9895e',
  wardrobe: '#69735b',
  bookshelf: '#a57148',
  sofa: '#b3654c',
  coffeeTable: '#6f5039',
  bench: '#aa7a4d',
  floorLamp: '#c39a57',
  rug: '#be684e',
};

const state = {
  modeCode: 'A',
  items: preset('A'),
  selectedKey: 'desk',
  result: null,
  interaction: 'edit',
  routesVisible: false,
  scene: null,
  history: [],
  cursor: 0,
  drag: null,
  clickCandidate: null,
  view: 'overview',
  toastTimer: null,
  renderQueued: false,
  raf: 0,
};

function currentMode() {
  return MODES[state.modeCode];
}

function selectedItem() {
  return state.items.find((item) => item.key === state.selectedKey) || null;
}

function fallbackSelection(items = state.items) {
  return items.find((item) => item.key === 'desk')?.key || items.find((item) => item.key === 'sofa')?.key || items[0]?.key || null;
}

function modeTabMarkup() {
  return MODE_ORDER.map((code) => {
    const mode = MODES[code];
    return `
      <button class="mode-tab" type="button" role="tab" data-mode="${code}" aria-selected="false">
        <span class="mode-code">${mode.code}</span>
        <span>
          <span class="mode-name">${mode.name}</span>
          <span class="mode-en">${mode.en}</span>
        </span>
      </button>
    `;
  }).join('');
}

function snap() {
  return cloneItems(state.items);
}

function resetHistory() {
  state.history = [snap()];
  state.cursor = 0;
}

function pushHistory() {
  const next = snap();
  if (JSON.stringify(next) === JSON.stringify(state.history[state.cursor])) return false;
  state.history = state.history.slice(0, state.cursor + 1);
  state.history.push(next);
  if (state.history.length > 60) state.history.shift();
  state.cursor = state.history.length - 1;
  return true;
}

function updateHistoryButtons() {
  dom.undoBtn.disabled = state.cursor <= 0;
  dom.redoBtn.disabled = state.cursor >= state.history.length - 1;
}

function setSceneState() {
  if (!state.scene) return;
  state.scene.syncItems(state.items);
  state.scene.select(state.selectedKey);
  state.scene.setRoutes(state.routesVisible ? state.result?.routes || null : null);
}

function recompute() {
  state.result = evaluate(state.modeCode, state.items);
  setSceneState();
  updateHistoryButtons();
}

function applyMode(modeCode, { announce = true } = {}) {
  if (!MODES[modeCode] || modeCode === state.modeCode) return;
  state.modeCode = modeCode;
  state.items = preset(modeCode);
  state.selectedKey = fallbackSelection();
  state.routesVisible = false;
  state.drag = null;
  state.clickCandidate = null;
  resetHistory();
  state.result = evaluate(modeCode, state.items);
  setSceneState();
  renderAll();
  if (announce) showToast(`已载入 ${MODES[modeCode].name} 方案 · 可继续拖动`);
}

function resetMode() {
  state.items = preset(state.modeCode);
  state.selectedKey = fallbackSelection();
  state.routesVisible = false;
  state.drag = null;
  state.clickCandidate = null;
  resetHistory();
  state.result = evaluate(state.modeCode, state.items);
  setSceneState();
  renderAll();
  showToast(`已恢复 ${currentMode().name} 的原始布置`);
}

function selectItem(key) {
  state.selectedKey = key || null;
  state.scene?.select(state.selectedKey);
  renderData();
}

function rotateSelected() {
  const item = selectedItem();
  if (!item) return;
  item.rot = normalizeRotation(item.rot + 90);
  recompute();
  pushHistory();
  renderChrome();
  renderData();
  state.scene?.select(state.selectedKey);
}

function removeSelected() {
  const item = selectedItem();
  if (!item) return;
  const label = CATALOG[item.type].label;
  state.items = state.items.filter((entry) => entry.key !== item.key);
  state.selectedKey = fallbackSelection();
  recompute();
  pushHistory();
  renderChrome();
  renderData();
  showToast(`已移除「${label}」 · Ctrl+Z 可撤销`);
}

function undo() {
  if (state.cursor <= 0) return;
  state.cursor -= 1;
  state.items = cloneItems(state.history[state.cursor]);
  if (!state.items.some((item) => item.key === state.selectedKey)) {
    state.selectedKey = fallbackSelection();
  }
  state.result = evaluate(state.modeCode, state.items);
  setSceneState();
  renderAll();
  showToast('已撤销');
}

function redo() {
  if (state.cursor >= state.history.length - 1) return;
  state.cursor += 1;
  state.items = cloneItems(state.history[state.cursor]);
  if (!state.items.some((item) => item.key === state.selectedKey)) {
    state.selectedKey = fallbackSelection();
  }
  state.result = evaluate(state.modeCode, state.items);
  setSceneState();
  renderAll();
  showToast('已重做');
}

function toggleRoutes() {
  state.routesVisible = !state.routesVisible;
  state.scene?.setRoutes(state.routesVisible ? state.result?.routes || null : null);
  renderChrome();
  renderData();
  showToast(state.routesVisible ? '显示入口通往厨房、卫浴的 0.70m 动线' : '已隐藏动线');
}

function toggleInteraction() {
  state.interaction = state.interaction === 'edit' ? 'orbit' : 'edit';
  state.scene?.setInteractionMode(state.interaction);
  if (state.interaction === 'orbit') state.clickCandidate = null;
  renderChrome();
  showToast(state.interaction === 'edit' ? '布置模式：拖动家具，右键环视' : '环视模式：左键旋转，点击家具可查看');
}

function updateViewChips() {
  dom.viewChips.forEach((button) => {
    button.classList.toggle('active', button.dataset.view === state.view);
  });
}

function setView(view) {
  state.view = view;
  state.scene?.setView(view, true);
  updateViewChips();
}

function showToast(message) {
  if (!dom.toast) return;
  window.clearTimeout(state.toastTimer);
  dom.toast.textContent = message;
  dom.toast.classList.add('show');
  state.toastTimer = window.setTimeout(() => dom.toast.classList.remove('show'), 2400);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function renderChrome() {
  dom.modeTabs.querySelectorAll('[data-mode]').forEach((button) => {
    const active = button.dataset.mode === state.modeCode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
  });
  dom.modeQuote.textContent = currentMode().line;
  dom.modeBlurb.textContent = currentMode().blurb;
  dom.routeToggle.classList.toggle('active', state.routesVisible);
  dom.routeToggle.setAttribute('aria-pressed', String(state.routesVisible));
  dom.interactionIcon.textContent = state.interaction === 'edit' ? '✥' : '◎';
  dom.interactionLabel.textContent = state.interaction === 'edit' ? '布置' : '环视';
  dom.hint.textContent =
    state.interaction === 'edit'
      ? '拖动家具 · R 旋转 · 右键环视 · 滚轮缩放'
      : '左键环视 · 右键平移 · 滚轮缩放 · 点击选中';
  updateHistoryButtons();
  updateViewChips();
}

function renderPrograms() {
  const { program } = state.result;
  dom.programCount.textContent = `${program.done}/${program.total}`;
  dom.programList.innerHTML = program.rows
    .map(
      (row) => `
      <div class="program-row ${row.ok ? 'good' : 'bad'}">
        <span class="program-indicator" aria-hidden="true">${row.ok ? '✓' : '·'}</span>
        <span class="program-text">
          <b>${row.label}</b>
          <small>${row.ok ? row.hint : `缺少：${row.missing.join('、')}`}</small>
        </span>
      </div>
    `,
    )
    .join('');
}

function renderBudget() {
  const { budget, budgetCap, remaining } = state.result.metrics;
  const mode = currentMode();
  const ratio = Math.min(100, (budget / budgetCap) * 100);
  dom.budgetValue.textContent = `¥${budget.toLocaleString('zh-CN')}`;
  dom.budgetCap.textContent = `/ ¥${budgetCap.toLocaleString('zh-CN')}`;
  dom.remainingLabel.textContent = remaining >= 0 ? `余 ¥${remaining.toLocaleString('zh-CN')}` : `超 ¥${Math.abs(remaining).toLocaleString('zh-CN')}`;
  dom.budgetFill.style.width = `${ratio.toFixed(1)}%`;
  dom.budgetFill.classList.toggle('over', remaining < 0);
  dom.budgetCap.setAttribute('title', `${mode.name}方案家具预算上限`);
}

function renderInspector() {
  const item = selectedItem();
  if (!item) {
    dom.inspector.innerHTML = `
      <div class="inspector-empty">
        点击三维家具或左侧平面图中的色块，查看尺寸、预算与可执行操作。<br />
        当前没有选中家具。
      </div>
    `;
    return;
  }
  const spec = CATALOG[item.type];
  const rect = rectOf(item);
  const storage = spec.storage > 0 ? `<span class="meta-tag">收纳 ${spec.storage} L</span>` : '';
  const nonSolid = spec.nonSolid ? '<span class="meta-tag">不参与碰撞</span>' : '';
  dom.inspector.innerHTML = `
    <div class="inspector-card">
      <div class="inspector-kicker">
        <span class="inspector-swatch" style="--swatch:${ITEM_COLORS[item.type] || spec.tint}"></span>
        ${item.key.toUpperCase()} · ${spec.kind.toUpperCase()}
      </div>
      <div class="inspector-head">
        <h3 class="inspector-name">${spec.label}</h3>
        <span class="inspector-price">¥${spec.price.toLocaleString('zh-CN')}</span>
      </div>
      <p class="inspector-note">${spec.note}</p>
      <div class="inspector-meta">
        <span class="meta-tag">${rect.w.toFixed(2)} × ${rect.d.toFixed(2)} m</span>
        <span class="meta-tag">高 ${spec.h.toFixed(2)} m</span>
        ${storage}
        ${nonSolid}
        <span class="meta-tag">X ${item.x.toFixed(2)} · Z ${item.z.toFixed(2)} · ${normalizeRotation(item.rot)}°</span>
      </div>
      <div class="inspector-actions">
        <button class="mini-button" type="button" data-action="rotate">旋转 90° <span aria-hidden="true">· R</span></button>
        <button class="mini-button danger" type="button" data-action="remove">移除 <span aria-hidden="true">· Del</span></button>
      </div>
    </div>
  `;
}

function renderChecks() {
  const { checks, passed, totalChecks } = state.result;
  dom.checksCount.textContent = `${passed}/${totalChecks}`;
  dom.checksList.innerHTML = checks
    .map(
      (check) => `
      <div class="check ${check.ok ? 'ok' : 'bad'}">
        <span class="check-mark" aria-hidden="true">${check.ok ? '✓' : '!'}</span>
        <span class="check-body">
          <span class="check-label">${check.label}</span>
          <span class="check-detail">${check.detail}</span>
        </span>
      </div>
    `,
    )
    .join('');
}

function renderMetrics() {
  const { metrics } = state.result;
  const path = metrics.pathLength == null ? '断点' : `${metrics.pathLength.toFixed(1)} m`;
  const remaining = metrics.remaining >= 0 ? `余 ¥${metrics.remaining.toLocaleString('zh-CN')}` : `超 ¥${Math.abs(metrics.remaining).toLocaleString('zh-CN')}`;
  dom.metricsGrid.innerHTML = `
    <div class="metric"><b>${metrics.usedArea.toFixed(1)} ㎡</b><span>家具投影面积</span></div>
    <div class="metric"><b>${metrics.storage.toLocaleString('zh-CN')} L</b><span>可见收纳</span></div>
    <div class="metric"><b>${path}</b><span>三目标动线合计</span></div>
    <div class="metric"><b>${remaining}</b><span>家具预算</span></div>
  `;
}

function renderStatus() {
  const { valid, violations } = state.result;
  dom.statusPill.classList.toggle('bad', !valid);
  dom.statusPill.textContent = valid ? '可交付' : `${violations.length} 项待调整`;
  dom.areaLabel.textContent = `${ROOM.area.toFixed(1)} M²`;
}

function renderMinimap() {
  const routeMarkup =
    state.routesVisible && state.result.routes?.length
      ? state.result.routes
          .map(
            (route) =>
              `<polyline class="plan-route" points="${route.points
                .map((p) => `${p.x.toFixed(2)},${(6.6 - p.z).toFixed(2)}`)
                .join(' ')}" />`,
          )
          .join('')
      : '';
  const sorted = [...state.items].sort((a, b) => {
    const aRug = a.type === 'rug' ? -1 : 0;
    const bRug = b.type === 'rug' ? -1 : 0;
    if (aRug !== bRug) return aRug - bRug;
    if (a.key === state.selectedKey) return 1;
    if (b.key === state.selectedKey) return -1;
    return 0;
  });
  const itemMarkup = sorted
    .map((item) => {
      const spec = CATALOG[item.type];
      const r = rectOf(item);
      return `<rect class="plan-item${item.key === state.selectedKey ? ' selected' : ''}${spec.nonSolid ? ' rug' : ''}" data-item="${item.key}" role="button" tabindex="0" aria-label="选择${spec.label}" x="${r.x0}" y="${(6.6 - r.z1).toFixed(3)}" width="${r.w}" height="${r.d}" fill="${ITEM_COLORS[item.type] || spec.tint}"><title>${spec.label}</title></rect>`;
    })
    .join('');

  dom.minimap.innerHTML = `
    <svg viewBox="0 0 7 6.6" role="group" aria-label="42 平方米 L 形公寓的当前布置平面">
      <path class="plan-room" d="M0 0 H7 V4.85 H4.6 V6.6 H0 Z" />
      ${RESERVED.map(
        (zone) =>
          `<rect class="plan-reserved" x="${zone.x0}" y="${(6.6 - zone.z1).toFixed(2)}" width="${zone.x1 - zone.x0}" height="${zone.z1 - zone.z0}" />`,
      ).join('')}
      ${itemMarkup}
      ${FIXED.map(
        (zone) =>
          `<rect class="plan-fixed ${zone.kind}" x="${zone.x0}" y="${(6.6 - zone.z1).toFixed(2)}" width="${zone.x1 - zone.x0}" height="${zone.z1 - zone.z0}" />`,
      ).join('')}
      <line class="plan-window" x1="1.4" y1="0.05" x2="3.6" y2="0.05" />
      <line class="plan-window" x1="6.96" y1="4.4" x2="6.96" y2="5.8" />
      ${routeMarkup}
      <text class="plan-static-label" x="0.9" y="0.9">卫浴</text>
      <text class="plan-static-label" x="0.32" y="1.25" transform="rotate(90 0.32 1.25)">厨房</text>
      <g class="plan-compass" transform="translate(6.45 0.55)" aria-hidden="true">
        <path d="M0 -0.26 L0.13 0.06 L0 0.0 L-0.13 0.06 Z" />
      </g>
      <text class="plan-compass-text" x="6.45" y="0.97" aria-hidden="true">N</text>
    </svg>
  `;
}

function renderViewChips() {
  updateViewChips();
}

function renderData() {
  if (!state.result) return;
  renderPrograms();
  renderBudget();
  renderInspector();
  renderChecks();
  renderMetrics();
  renderStatus();
  renderMinimap();
}

function renderAll() {
  renderChrome();
  renderData();
}

// ---------------------------------------------------------------------------
// Scene updates that should not rebuild the whole UI on every pointer move.
// ---------------------------------------------------------------------------

function queueDragRender() {
  if (state.renderQueued) return;
  state.renderQueued = true;
  state.raf = window.requestAnimationFrame(() => {
    state.renderQueued = false;
    renderData();
  });
}

// ---------------------------------------------------------------------------
// Pointer interaction
// ---------------------------------------------------------------------------

function onPointerDown(event) {
  if (!state.scene || event.button !== 0) return;
  if (state.interaction === 'edit') {
    const key = state.scene.pick(event);
    if (key) {
      event.preventDefault();
      if (state.selectedKey !== key) {
        state.selectedKey = key;
        state.scene.select(key);
        renderData();
      }
      const item = state.items.find((entry) => entry.key === key);
      const ground = state.scene.groundPoint(event);
      if (!item || !ground) return;
      state.drag = {
        key,
        pointerId: event.pointerId,
        offsetX: item.x - ground.x,
        offsetZ: item.z - ground.z,
        moved: false,
      };
      state.clickCandidate = null;
      state.scene.renderer.domElement.setPointerCapture?.(event.pointerId);
      return;
    }
    state.clickCandidate = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      downButton: event.button,
    };
    return;
  }
  state.clickCandidate = {
    pointerId: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    downButton: event.button,
  };
}

function onPointerMove(event) {
  if (!state.scene) return;
  if (state.drag && event.pointerId === state.drag.pointerId) {
    const ground = state.scene.groundPoint(event);
    if (!ground) return;
    const item = state.items.find((entry) => entry.key === state.drag.key);
    if (!item) return;
    const nextX = Math.round(clamp(ground.x + state.drag.offsetX, 0, 7) * 10) / 10;
    const nextZ = Math.round(clamp(ground.z + state.drag.offsetZ, 0, 6.6) * 10) / 10;
    if (nextX === item.x && nextZ === item.z) return;
    item.x = nextX;
    item.z = nextZ;
    state.drag.moved = true;
    state.result = evaluate(state.modeCode, state.items);
    state.scene.syncItems(state.items);
    if (state.routesVisible) state.scene.setRoutes(state.result.routes);
    queueDragRender();
    return;
  }
  if (
    state.clickCandidate &&
    event.pointerId === state.clickCandidate.pointerId &&
    Math.hypot(event.clientX - state.clickCandidate.x, event.clientY - state.clickCandidate.y) > 5
  ) {
    state.clickCandidate.moved = true;
  }
}

function onPointerUp(event) {
  if (!state.scene) return;
  if (state.drag && event.pointerId === state.drag.pointerId) {
    const drag = state.drag;
    state.scene.renderer.domElement.releasePointerCapture?.(event.pointerId);
    state.drag = null;
    if (drag.moved) {
      state.selectedKey = drag.key;
      state.result = evaluate(state.modeCode, state.items);
      state.scene.syncItems(state.items);
      if (state.routesVisible) state.scene.setRoutes(state.result.routes);
      pushHistory();
      renderChrome();
      renderData();
      state.scene.select(drag.key);
    }
    return;
  }
  if (state.clickCandidate && event.pointerId === state.clickCandidate.pointerId) {
    const candidate = state.clickCandidate;
    state.clickCandidate = null;
    if (event.type === 'pointercancel') return;
    if (candidate.moved) return;
    if (event.button !== 0) return;
    const key = state.scene.pick(event);
    if (key) {
      selectItem(key);
    } else if (state.interaction === 'edit' || state.interaction === 'orbit') {
      selectItem(null);
    }
  }
}

// ---------------------------------------------------------------------------
// Static bindings
// ---------------------------------------------------------------------------

function bindEvents() {
  dom.modeTabs.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-mode]');
    if (!button) return;
    applyMode(button.dataset.mode);
  });

  dom.minimap.addEventListener('click', (event) => {
    const target = event.target.closest?.('[data-item]');
    if (!target) return;
    selectItem(target.getAttribute('data-item'));
  });

  dom.minimap.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target.closest?.('[data-item]');
    if (!target) return;
    event.preventDefault();
    selectItem(target.getAttribute('data-item'));
  });

  dom.rightPanel.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-action]');
    if (!button) return;
    if (button.dataset.action === 'rotate') rotateSelected();
    if (button.dataset.action === 'remove') removeSelected();
  });

  dom.routeToggle.addEventListener('click', toggleRoutes);
  dom.interactionToggle.addEventListener('click', toggleInteraction);
  dom.undoBtn.addEventListener('click', undo);
  dom.redoBtn.addEventListener('click', redo);
  dom.resetBtn.addEventListener('click', resetMode);

  dom.exportJson.addEventListener('click', () => {
    const json = serializeScheme(state.modeCode, state.items, state.result);
    const blob = new Blob([`${JSON.stringify(json, null, 2)}\n`], { type: 'application/json' });
    downloadBlob(blob, `attic42-${state.modeCode.toLowerCase()}-layout.json`);
    showToast('已导出当前布置 JSON');
  });

  dom.exportPng.addEventListener('click', async () => {
    if (!state.scene) {
      showToast('当前浏览器未能创建三维画布');
      return;
    }
    dom.exportPng.disabled = true;
    try {
      const blob = await state.scene.screenshot();
      if (blob) {
        downloadBlob(blob, `attic42-${state.modeCode.toLowerCase()}-${state.view}.png`);
        showToast('已保存当前三维视图');
      } else {
        showToast('截图失败，请确认浏览器允许 Canvas 导出');
      }
    } finally {
      dom.exportPng.disabled = false;
    }
  });

  dom.viewChips.forEach((button) => {
    button.addEventListener('click', () => setView(button.dataset.view));
  });

  const canvas = state.scene?.renderer.domElement;
  if (canvas) {
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  window.addEventListener('resize', updateViewShift);

  window.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    const key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && key === 'z') {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && key === 'y') {
      event.preventDefault();
      redo();
      return;
    }
    if (event.key === 'Escape') {
      selectItem(null);
      return;
    }
    if ((event.key === 'r' || event.key === 'R') && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (state.selectedKey) {
        event.preventDefault();
        rotateSelected();
      }
      return;
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      if (state.selectedKey) {
        event.preventDefault();
        removeSelected();
      }
      return;
    }
    if (['1', '2', '3'].includes(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      applyMode(MODE_ORDER[Number(event.key) - 1]);
    }
  });
}

function updateViewShift() {
  if (!state.scene) return;
  const width = window.innerWidth;
  if (width > 1120) state.scene.setViewShift(40, -20);
  else if (width > 980) state.scene.setViewShift(30, -18);
  else if (width > 820) state.scene.setViewShift(0, -10);
  else state.scene.setViewShift(0, window.innerHeight >= window.innerWidth ? 130 : 80);
}

function bindScene() {
  state.scene = createAtticScene(dom.canvasHost, {
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  });
  state.scene.setInteractionMode(state.interaction);
  state.scene.syncItems(state.items);
  state.scene.select(state.selectedKey);
  state.scene.setView(state.view, false);
  state.scene.setRoutes(null);
  updateViewShift();
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function installApi() {
  window.__ATTIC42__ = {
    getState: () => ({
      mode: state.modeCode,
      modeName: currentMode().name,
      items: cloneItems(state.items),
      selectedKey: state.selectedKey,
      interaction: state.interaction,
      routesVisible: state.routesVisible,
      view: state.view,
      valid: state.result.valid,
      passed: state.result.passed,
      totalChecks: state.result.totalChecks,
      checks: state.result.checks.map(({ id, label, ok, detail }) => ({ id, label, ok, detail })),
      metrics: state.result.metrics,
    }),
    setMode: (code) => applyMode(code, { announce: false }),
    resetMode,
    select: (key) => selectItem(key),
    setView: (view) => setView(view),
    setCamera: (pos, target) => {
      if (!state.scene) return;
      state.scene.camera.position.set(pos[0], pos[1], pos[2]);
      state.scene.controls.target.set(target[0], target[1], target[2]);
      state.scene.controls.update();
    },
    setViewShift: (x, y) => state.scene?.setViewShift(x, y),
    setFov: (value) => state.scene?.setFov(value),
    projectPoint: (x, y, z) => state.scene?.projectPoint(x, y, z) || null,
    toggleRoutes,
    rotateSelected,
    removeSelected,
    setItem: (key, x, z, rot = 0) => {
      const item = state.items.find((entry) => entry.key === key);
      if (!item) return false;
      item.x = x;
      item.z = z;
      item.rot = normalizeRotation(rot);
      recompute();
      pushHistory();
      renderChrome();
      renderData();
      return true;
    },
    getSceneDebug: () => state.scene?.debug() || null,
    hasScene: () => Boolean(state.scene),
  };
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

function boot() {
  dom.modeTabs.innerHTML = modeTabMarkup();
  state.items = preset(state.modeCode);
  state.selectedKey = fallbackSelection();
  state.result = evaluate(state.modeCode, state.items);
  resetHistory();
  try {
    bindScene();
  } catch (error) {
    console.error(error);
    state.scene = null;
    dom.fallback.hidden = false;
  }
  bindEvents();
  renderAll();
  installApi();
}

boot();
