import { $ } from '../core/utils.js';
import { store } from '../core/state.js';

export const canvasState = {
  cv: null,
  ctx: null,
  W: 0,
  H: 0,
  DPR: 1,
  L: {},
  layers: { bg: null, sky: null, frame: null, tree: null }
};

export function initCanvas() {
  canvasState.cv = $('#scene');
  canvasState.ctx = canvasState.cv.getContext('2d');
}

export function makeLayer() {
  const c = document.createElement('canvas');
  c.width = Math.round(canvasState.W * canvasState.DPR);
  c.height = Math.round(canvasState.H * canvasState.DPR);
  const g = c.getContext('2d');
  g.setTransform(canvasState.DPR, 0, 0, canvasState.DPR, 0, 0);
  return { c, g };
}

export function computeLayout() {
  const w = canvasState.W, h = canvasState.H;
  const winW = Math.min(w * 0.86, h * 0.5);
  const winH = winW * 1.28;
  const winX = (w - winW) / 2;
  const winY = h * 0.1;
  const frameW = Math.max(8, w * 0.027);

  const L = {
    w, h,
    win: { x: winX, y: winY, w: winW, h: winH },
    frameW,
    glass: { x: winX + frameW, y: winY + frameW, w: winW - frameW * 2, h: winH - frameW * 2 },
    sillY: winY + winH,
    sillH: Math.max(18, h * 0.031)
  };
  L.pot = { w: winW * 0.36, h: winH * 0.19, cx: w / 2 + winW * 0.015 };
  L.pot.baseY = L.sillY + L.sillH * 0.52;
  L.pot.topY = L.pot.baseY - L.pot.h;
  L.treeBase = { x: L.pot.cx, y: L.pot.topY + L.pot.h * 0.1 };
  L.treeMaxH = Math.max(60, (L.pot.topY - L.win.y) * 0.98);
  L.candle = { x: L.win.x + L.win.w * 0.095, y: L.sillY + L.sillH * 0.25 };
  L.cat = { x: L.win.x + L.win.w * 0.245, y: L.sillY + L.sillH * 0.34, s: L.pot.w * 0.42 };
  canvasState.L = L;
}

export function clearLayers() {
  canvasState.layers.bg = null;
  canvasState.layers.sky = null;
  canvasState.layers.frame = null;
  canvasState.layers.tree = null;
  store.dirty.bg = true;
  store.dirty.sky = true;
  store.dirty.frame = true;
  store.dirty.tree = true;
}
