import { CONFIG } from '../data/config.js';
import { COPY } from '../data/copy.js';
import { clamp, mulberry32, TAU } from '../core/utils.js';
import { store, activeGrowth, currentSpecies, seasonKey } from '../core/state.js';
import { canvasState, makeLayer } from './layout.js';

export const PALETTE = {
  branchDark: 'rgba(34,25,19,0.55)',
  branchMid: 'rgba(70,51,38,0.36)',
  branchWarm: 'rgba(120,88,62,0.2)',
  leaf: ['#6b8a55', '#7b9a62', '#5d7a4a', '#8aa56d', '#6f8f59'],
  flower: '#e8bcc8',
  fruit: '#c9764f'
};

export const PALETTE_INK = {
  branchDark: 'rgba(52,40,30,0.92)',
  branchMid: 'rgba(92,70,50,0.45)',
  branchWarm: 'rgba(136,106,76,0.22)',
  leaf: ['#8aa877', '#7b9a66', '#98b585', '#6d8a5c', '#8fae7b'],
  flower: '#d99fae',
  fruit: '#c07a52'
};

export function buildTree(maxDepth, seed) {
  const rnd = mulberry32(seed || 0x5EED17);
  const segs = [], leaves = [], tips = [];

  function grow(x, y, a, len, wid, depth) {
    const n = depth === 0 ? 4 : 2;
    let cx = x, cy = y, ang = a;
    for (let i = 0; i < n; i++) {
      const L0 = len / n;
      const na = ang + (rnd() - 0.5) * 0.11;
      const nx = cx + Math.cos(na) * L0;
      const ny = cy - Math.sin(na) * L0;
      segs.push({ x1: cx, y1: cy, x2: nx, y2: ny, w: wid * (1 - 0.42 * (i / n)), d: depth });
      cx = nx; cy = ny; ang = na;
    }
    if (depth >= maxDepth) {
      tips.push({ x: cx, y: cy, d: depth });
      const k = 3 + Math.floor(rnd() * 3);
      for (let j = 0; j < k; j++) {
        leaves.push({
          x: cx + (rnd() - 0.5) * 0.075, y: cy + (rnd() - 0.5) * 0.058,
          r: 0.019 + rnd() * 0.017, a: rnd() * TAU, t: rnd(), d: depth
        });
      }
      return;
    }
    const kids = depth === 0 ? 2 : (rnd() < 0.18 ? 3 : 2);
    const spread = depth === 0 ? 0.34 : 0.26 + rnd() * 0.14;
    const bias = depth === 0 ? (rnd() - 0.5) * 0.26 : 0;
    for (let i = 0; i < kids; i++) {
      const f = kids === 1 ? 0.5 : i / (kids - 1);
      let a2 = ang + (f - 0.5) * 2 * spread + bias + (rnd() - 0.5) * 0.1;
      a2 += (Math.PI / 2 - a2) * 0.28;
      grow(cx, cy, a2, len * (0.75 + rnd() * 0.07), wid * 0.63, depth + 1);
    }
    if (depth >= 2) {
      const n2 = 3 + Math.floor(rnd() * 2);
      for (let q = 0; q < n2; q++) {
        leaves.push({
          x: cx + (rnd() - 0.5) * 0.08, y: cy + (rnd() - 0.5) * 0.065,
          r: 0.014 + rnd() * 0.013, a: rnd() * TAU, t: rnd(), d: depth
        });
      }
    }
  }
  grow(0, 0, Math.PI / 2, 0.30, 0.045, 0);
  let minY = 0, maxX = 0.001;
  segs.forEach((s) => {
    minY = Math.min(minY, s.y1, s.y2);
    maxX = Math.max(maxX, Math.abs(s.x1), Math.abs(s.x2));
  });
  return { segs, leaves, tips, extent: -minY, halfW: maxX };
}

const SPECIES_TREES = {};
export function getTree() {
  const sp = currentSpecies();
  if (!SPECIES_TREES[sp.id]) SPECIES_TREES[sp.id] = buildTree(6, sp.seed);
  return SPECIES_TREES[sp.id];
}

export function growthT() {
  return Math.pow(clamp(activeGrowth() / CONFIG.maxGrowth, 0, 1), 0.4);
}

export function allowedDepth(t) {
  return clamp(2 + Math.floor(t * 4.6), 2, 6);
}

export function stageIndex(g) {
  const val = g == null ? activeGrowth() : g;
  let idx = 0;
  for (let i = 0; i < CONFIG.stages.length; i++) if (val >= CONFIG.stages[i].at) idx = i;
  return idx;
}

export function treeScale() {
  const tr = getTree();
  const L = canvasState.L;
  const byHeight = growthT() * L.treeMaxH / tr.extent;
  const byWidth = (L.glass.w * 0.52) / (tr.halfW + 0.05);
  return Math.max(24, Math.min(byHeight, byWidth));
}

export function treePal() {
  const s = COPY.seasons[seasonKey()] || COPY.seasons.spring;
  const sp = currentSpecies();
  const p = { ...PALETTE };
  p.leaf = sp.leaf || s.leaf;
  p.flower = sp.flower || s.flower;
  p.snow = s.snow;
  p.bloom = sp.id === 'sakura' ? true : s.bloom;
  p.fruit = sp.id === 'lemon' ? sp.fruit : (s.fruit ? (sp.fruit || PALETTE.fruit) : false);
  return p;
}

export function inkPal() {
  const s = COPY.seasons[seasonKey()] || COPY.seasons.spring;
  const sp = currentSpecies();
  const p = { ...PALETTE_INK };
  p.leaf = sp.leaf || s.leaf;
  p.flower = sp.flower || PALETTE_INK.flower;
  p.bloom = sp.id === 'sakura' ? true : s.bloom;
  p.fruit = sp.id === 'lemon' ? sp.fruit : (s.fruit ? PALETTE_INK.fruit : false);
  return p;
}

export function drawTreeShape(g, opt) {
  const tree = opt.tree || getTree();
  const stage = opt.stage == null ? stageIndex() : opt.stage;
  const { ox, oy, k, t, alpha, pal, sway } = opt;
  const allowed = allowedDepth(t);
  const leafRamp = clamp(t * 5.5, 0, 1);

  g.save();
  g.translate(ox, oy);
  if (sway) g.rotate(sway);
  g.lineCap = 'round';

  const passes = [
    { c: pal.branchDark, a: 0.94, w: 0.92, blur: 0.5 },
    { c: pal.branchMid, a: 0.72, w: 1.08, blur: 1.3 },
    { c: pal.branchWarm, a: 0.52, w: 1.4, blur: 2.5 }
  ];
  // 枝干微弧渲染：比僵硬直线更有生长感
  for (let p = 0; p < passes.length; p++) {
    const ps = passes[p];
    g.globalAlpha = alpha * ps.a;
    g.strokeStyle = ps.c;
    g.filter = ps.blur ? 'blur(' + ps.blur + 'px)' : 'none';
    for (let i = 0; i < tree.segs.length; i++) {
      const s = tree.segs[i];
      if (s.d > allowed) continue;
      const mx = (s.x1 + s.x2) * 0.5 * k + ((i % 2 ? 1 : -1) * 0.004 * k);
      const my = (s.y1 + s.y2) * 0.5 * k;
      g.lineWidth = Math.max(0.65, s.w * k * ps.w);
      g.beginPath();
      g.moveTo(s.x1 * k, s.y1 * k);
      g.quadraticCurveTo(mx, my, s.x2 * k, s.y2 * k);
      g.stroke();
    }
  }
  g.filter = 'none';

  // 面向左侧蜡烛的主干暖黄受光轮廓边（Rim Light）
  g.globalAlpha = alpha * 0.24;
  g.strokeStyle = '#ffdfb0';
  for (let i = 0; i < tree.segs.length; i++) {
    const s = tree.segs[i];
    if (s.d > Math.min(2, allowed)) continue;
    const off = Math.max(0.7, s.w * k * 0.34);
    g.lineWidth = Math.max(0.6, s.w * k * 0.24);
    g.beginPath();
    g.moveTo(s.x1 * k - off, s.y1 * k);
    g.lineTo(s.x2 * k - off * 0.85, s.y2 * k);
    g.stroke();
  }

  // 根基微张 + 一小簇柔和青苔，让主干自然扎进土里
  if (t > 0.08) {
    const rw = Math.max(2.6, 0.046 * k);
    g.globalAlpha = alpha * 0.85;
    g.fillStyle = pal.branchDark;
    g.beginPath();
    g.moveTo(-rw * 1.15, 2);
    g.quadraticCurveTo(-rw * 0.45, -rw * 0.9, -rw * 0.35, -rw * 1.5);
    g.lineTo(rw * 0.35, -rw * 1.5);
    g.quadraticCurveTo(rw * 0.45, -rw * 0.9, rw * 1.15, 2);
    g.closePath();
    g.fill();

    g.globalAlpha = alpha * 0.42;
    g.fillStyle = pal.leaf[0];
    g.beginPath();
    g.ellipse(-rw * 0.85, 0.5, rw * 0.72, rw * 0.28, -0.1, 0, TAU);
    g.ellipse(rw * 0.72, 1, rw * 0.55, rw * 0.22, 0.12, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;

  const spId = opt.speciesId || (store.S && store.S.species) || 'hope';
  function drawOneLeaf(cx, cy, rw, rh, ang) {
    if (spId === 'ginkgo') {
      g.save(); g.translate(cx, cy); g.rotate(ang);
      g.beginPath();
      g.moveTo(0, rh * 0.8);
      g.quadraticCurveTo(-rw * 1.15, -rh * 0.2, -rw * 0.72, -rh * 0.92);
      g.quadraticCurveTo(-rw * 0.16, -rh * 1.05, 0, -rh * 0.56);
      g.quadraticCurveTo(rw * 0.16, -rh * 1.05, rw * 0.72, -rh * 0.92);
      g.quadraticCurveTo(rw * 1.15, -rh * 0.2, 0, rh * 0.8);
      g.closePath(); g.fill();
      g.restore();
    } else if (spId === 'pine') {
      g.save(); g.translate(cx, cy); g.rotate(ang * 0.35);
      g.beginPath();
      g.moveTo(0, -rh * 1.35);
      g.lineTo(rw * 1.05, rh * 0.85);
      g.lineTo(0, rh * 0.42);
      g.lineTo(-rw * 1.05, rh * 0.85);
      g.closePath(); g.fill();
      g.restore();
    } else {
      g.beginPath();
      g.ellipse(cx, cy, rw, rh, ang, 0, TAU);
      g.fill();
    }
  }

  // 三层立体水彩树冠：底层暗部影叶 → 中层主色水彩 → 受光柔亮高光叶
  if (leafRamp > 0.02) {
    // 1) 底层暗影叶（向右下方微偏，拉开树冠纵深）
    g.globalAlpha = alpha * 0.34 * leafRamp;
    g.filter = 'blur(' + Math.max(1.4, k * 0.008) + 'px)';
    g.fillStyle = 'rgba(14,22,20,.85)';
    for (let i = 0; i < tree.leaves.length; i += 2) {
      const lf = tree.leaves[i];
      if (lf.d > allowed) continue;
      const rw = Math.max(2.4, lf.r * k * 1.55), rh = Math.max(1.8, lf.r * k * 1.04);
      drawOneLeaf(lf.x * k + 1.8, lf.y * k + 2.2, rw, rh, lf.a);
    }

    // 2) 中层主色水彩叶
    g.globalAlpha = alpha * 0.72 * leafRamp;
    g.filter = 'blur(' + Math.max(1, k * 0.006) + 'px)';
    for (let i = 0; i < tree.leaves.length; i++) {
      const lf = tree.leaves[i];
      if (lf.d > allowed) continue;
      const rw = Math.max(2.2, lf.r * k * 1.5), rh = Math.max(1.6, lf.r * k * 0.98);
      g.fillStyle = pal.leaf[Math.floor(lf.t * pal.leaf.length) % pal.leaf.length];
      drawOneLeaf(lf.x * k, lf.y * k, rw, rh, lf.a);
    }

    // 3) 清晰笔触层 + 顶冠/迎光侧微亮高光叶
    g.filter = 'none';
    g.globalAlpha = alpha * 0.86 * leafRamp;
    for (let i = 0; i < tree.leaves.length; i += 2) {
      const lf = tree.leaves[i];
      if (lf.d > allowed) continue;
      g.fillStyle = pal.leaf[(Math.floor(lf.t * 9)) % pal.leaf.length];
      drawOneLeaf(lf.x * k - 1, lf.y * k - 1, Math.max(1.6, lf.r * k * 1.05), Math.max(1.2, lf.r * k * 0.7), lf.a);
    }
    g.globalAlpha = alpha * 0.22 * leafRamp;
    g.fillStyle = spId === 'ginkgo' ? '#fff0b2' : spId === 'sakura' ? '#fff0f5' : '#e4f0d5';
    for (let i = 0; i < tree.leaves.length; i += 3) {
      const lf = tree.leaves[i];
      if (lf.d > allowed) continue;
      if (lf.y > -tree.extent * 0.45 && lf.x > 0.04) continue;
      drawOneLeaf(lf.x * k - 1.5, lf.y * k - 1.6, Math.max(1.4, lf.r * k * 0.85), Math.max(1.0, lf.r * k * 0.56), lf.a);
    }
    g.globalAlpha = 1;
  }

  if (stage >= 4 && t > 0.45 && pal.bloom !== false) {
    const frnd = mulberry32(771);
    const n = Math.floor(tree.leaves.length / (spId === 'sakura' ? 18 : 26));
    for (let i = 0; i < n; i++) {
      const lf = tree.leaves[Math.floor(frnd() * tree.leaves.length)];
      if (lf.d > allowed) continue;
      const fx = lf.x * k, fy = lf.y * k, fr = Math.max(1.5, k * 0.009);
      // 柔和花晕
      g.globalAlpha = alpha * 0.26;
      const bh = g.createRadialGradient(fx, fy, 0, fx, fy, fr * 2.5);
      bh.addColorStop(0, pal.flower); bh.addColorStop(1, 'rgba(255,230,240,0)');
      g.fillStyle = bh; g.beginPath(); g.arc(fx, fy, fr * 2.5, 0, TAU); g.fill();

      g.globalAlpha = alpha * 0.88;
      g.fillStyle = pal.flower;
      for (let p = 0; p < 5; p++) {
        const ang = (p / 5) * TAU;
        g.beginPath();
        g.ellipse(fx + Math.cos(ang) * fr * 0.75, fy + Math.sin(ang) * fr * 0.75, fr * 0.62, fr * 0.45, ang, 0, TAU);
        g.fill();
      }
      g.globalAlpha = alpha;
      g.fillStyle = '#f7e3a8';
      g.beginPath(); g.arc(fx, fy, fr * 0.42, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }

  if ((spId === 'lemon' && stage >= 3 && t > 0.35) || (stage >= 5 && t > 0.6 && pal.fruit !== false)) {
    const frnd2 = mulberry32(1729);
    const n = Math.floor(tree.leaves.length / (spId === 'lemon' ? 24 : 34));
    for (let i = 0; i < n; i++) {
      const lf = tree.leaves[Math.floor(frnd2() * tree.leaves.length)];
      if (lf.d > allowed) continue;
      const fx = lf.x * k, fy = lf.y * k + Math.max(1, k * 0.006), fr = Math.max(1.8, k * 0.0105);
      g.globalAlpha = alpha;
      if (spId === 'lemon') {
        g.save(); g.translate(fx, fy); g.rotate(0.28);
        const fg = g.createRadialGradient(-fr * 0.3, -fr * 0.3, fr * 0.15, 0, 0, fr * 1.25);
        fg.addColorStop(0, '#fff7b8'); fg.addColorStop(0.55, '#f2cf4e'); fg.addColorStop(1, '#c89e26');
        g.fillStyle = fg;
        g.beginPath(); g.ellipse(0, 0, fr * 0.92, fr * 1.25, 0, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)';
        g.beginPath(); g.ellipse(-fr * 0.26, -fr * 0.38, fr * 0.22, fr * 0.4, -0.2, 0, TAU); g.fill();
        g.restore();
      } else {
        const fg = g.createRadialGradient(fx - fr * 0.3, fy - fr * 0.3, fr * 0.2, fx, fy, fr);
        fg.addColorStop(0, '#efa177'); fg.addColorStop(1, pal.fruit);
        g.fillStyle = fg;
        g.beginPath(); g.arc(fx, fy, fr, 0, TAU); g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  if (pal.snow) {
    const srnd = mulberry32(303);
    g.globalAlpha = alpha * 0.55;
    g.fillStyle = 'rgba(238,246,255,.85)';
    for (let i = 0; i < tree.leaves.length; i += 2) {
      const lf = tree.leaves[i];
      if (lf.d > allowed) continue;
      if (srnd() > 0.5) continue;
      g.beginPath();
      g.ellipse(lf.x * k + lf.r * k * 0.18, lf.y * k - lf.r * k * 0.55,
        Math.max(1, lf.r * k * 0.55), Math.max(0.8, lf.r * k * 0.3), 0, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  g.restore();
}

export function renderTreeLayer() {
  if (!canvasState.layers.tree) canvasState.layers.tree = makeLayer();
  const g = canvasState.layers.tree.g;
  g.clearRect(0, 0, canvasState.W, canvasState.H);
  drawTreeShape(g, {
    ox: canvasState.L.treeBase.x, oy: canvasState.L.treeBase.y,
    k: treeScale(), t: growthT(), alpha: 1, pal: treePal(), sway: 0
  });
  store.dirty.tree = false;
}

const petals = [];
export function drawFallingPetals(g, dt) {
  const S = store.S;
  if (!S || activeGrowth() < 40) return;
  const sp = S.species || 'hope';
  const sea = seasonKey();
  const kind = sp === 'sakura' ? 'sakura' : sp === 'ginkgo' ? 'ginkgo' : (sp === 'hope' && sea === 'autumn') ? 'autumn' : null;
  if (!kind) { petals.length = 0; return; }
  const L = canvasState.L;
  if (petals.length < 7 && Math.random() < 0.035) {
    const k = treeScale();
    petals.push({
      x: L.treeBase.x + (Math.random() - 0.5) * k * 0.9,
      y: L.treeBase.y - k * (0.45 + Math.random() * 0.45),
      vx: -8 + Math.random() * 16, vy: 12 + Math.random() * 14,
      rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 2.2,
      r: 3.2 + Math.random() * 2.4, p: Math.random() * TAU
    });
  }
  g.save();
  for (let i = petals.length - 1; i >= 0; i--) {
    const pt = petals[i];
    pt.p += dt * 1.9;
    pt.x += (pt.vx + Math.sin(pt.p) * 14) * dt;
    pt.y += pt.vy * dt;
    pt.rot += pt.vr * dt;
    if (pt.y > L.sillY + L.sillH * 2.4) { petals.splice(i, 1); continue; }
    const fade = clamp((L.sillY + L.sillH * 2.4 - pt.y) / 60, 0, 1);
    g.save();
    g.translate(pt.x, pt.y);
    g.rotate(pt.rot);
    g.globalAlpha = 0.72 * fade;
    if (kind === 'sakura') {
      g.fillStyle = '#f8d2df';
      g.beginPath(); g.ellipse(0, 0, pt.r, pt.r * 0.55, 0, 0, TAU); g.fill();
    } else if (kind === 'ginkgo') {
      g.fillStyle = '#e5c156';
      g.beginPath();
      g.moveTo(0, pt.r); g.quadraticCurveTo(-pt.r, -pt.r * 0.3, -pt.r * 0.6, -pt.r);
      g.quadraticCurveTo(0, -pt.r * 0.55, pt.r * 0.6, -pt.r);
      g.quadraticCurveTo(pt.r, -pt.r * 0.3, 0, pt.r); g.closePath(); g.fill();
    } else {
      g.fillStyle = '#c99342';
      g.beginPath(); g.ellipse(0, 0, pt.r * 1.1, pt.r * 0.52, 0, 0, TAU); g.fill();
    }
    g.restore();
  }
  g.restore();
}
