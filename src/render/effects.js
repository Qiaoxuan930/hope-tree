import { clamp, TAU } from '../core/utils.js';
import { store } from '../core/state.js';
import { canvasState, makeLayer } from './layout.js';
import { drawFallingPetals, renderTreeLayer, treeScale } from './tree.js';
import {
  drawCurtains, drawFestivalFx, drawFogStrokes, drawLiveView, drawRainbow,
  drawSky, drawWall, drawWarmLight, drawWeather, drawWindowRays
} from './environment.js';
import {
  drawBranchStars, drawCandle, drawCat, drawFloatingLetter, drawFrame,
  drawOrnaments, drawProps, drawSoilMound, drawVisitor, drawWishFruits
} from './entities.js';

export const motes = [];
const bursts = [];
const glowNotes = [];
const ripples = [];

export function hitGlowNote(px, py) {
  for (let i = glowNotes.length - 1; i >= 0; i--) {
    const n = glowNotes[i];
    if (Math.hypot(px - n.x, py - n.y) < 28) {
      glowNotes.splice(i, 1);
      ripples.push({ x: n.x, y: n.y, r: 6, life: 0, max: 0.9 });
      burst(12, n.x, n.y, 0.85);
      return n;
    }
  }
  return null;
}

function drawGlowNotes(g, dt) {
  const L = canvasState.L, gl = L.glass, time = store.time;
  if (!gl) return;
  // 场景里始终轻柔飘着 2-3 颗可点「接光成曲」微光音符球
  if (glowNotes.length < 3 && Math.random() < 0.015) {
    glowNotes.push({
      x: gl.x + gl.w * (0.14 + Math.random() * 0.72),
      y: gl.y + gl.h * (0.14 + Math.random() * 0.56),
      vx: (Math.random() - 0.5) * 9,
      vy: 4 + Math.random() * 8,
      p: Math.random() * TAU,
      life: 0, max: 14 + Math.random() * 6
    });
  }
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = glowNotes.length - 1; i >= 0; i--) {
    const n = glowNotes[i];
    n.life += dt;
    n.x += (n.vx + Math.sin(time * 1.1 + n.p) * 10) * dt;
    n.y += n.vy * dt;
    if (n.life > n.max || n.y > L.sillY - 12 || n.x < gl.x + 8 || n.x > gl.x + gl.w - 8) {
      glowNotes.splice(i, 1); continue;
    }
    const fade = Math.min(1, n.life * 1.4) * Math.min(1, (n.max - n.life) * 0.8);
    const pulse = 0.82 + 0.18 * Math.sin(time * 2.6 + n.p);
    // 柔暖金星微光球（去掉生硬白圈，更融入水彩夜色）
    const gr = g.createRadialGradient(n.x, n.y, 0, n.x, n.y, 16 * pulse);
    gr.addColorStop(0, 'rgba(255,244,205,' + (0.85 * fade) + ')');
    gr.addColorStop(0.35, 'rgba(246,204,136,' + (0.36 * fade) + ')');
    gr.addColorStop(1, 'rgba(246,195,120,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(n.x, n.y, 16 * pulse, 0, TAU); g.fill();
    // 极轻的十字星芒
    g.strokeStyle = 'rgba(255,242,208,' + (0.55 * fade) + ')';
    g.lineWidth = 0.9; g.lineCap = 'round';
    const sr = 6.5 * pulse;
    g.beginPath();
    g.moveTo(n.x - sr, n.y); g.lineTo(n.x + sr, n.y);
    g.moveTo(n.x, n.y - sr); g.lineTo(n.x, n.y + sr);
    g.stroke();
    g.fillStyle = 'rgba(255,250,232,' + (0.92 * fade) + ')';
    g.beginPath(); g.arc(n.x, n.y, 2.2, 0, TAU); g.fill();
  }
  for (let i = ripples.length - 1; i >= 0; i--) {
    const rp = ripples[i];
    rp.life += dt;
    if (rp.life >= rp.max) { ripples.splice(i, 1); continue; }
    const t = rp.life / rp.max;
    g.strokeStyle = 'rgba(255,234,186,' + ((1 - t) * 0.65) + ')';
    g.lineWidth = 1.4 * (1 - t);
    g.beginPath(); g.arc(rp.x, rp.y, 8 + t * 34, 0, TAU); g.stroke();
  }
  g.restore();
}

export function spawnMote(anywhere) {
  const k = treeScale(), L = canvasState.L;
  return {
    x: L.treeBase.x + (Math.random() - 0.5) * k * 0.9,
    y: L.treeBase.y - (anywhere ? Math.random() * k * 0.9 : 0),
    vx: (Math.random() - 0.5) * 5,
    vy: -4 - Math.random() * 9,
    r: 0.6 + Math.random() * 1.2,
    p: Math.random() * TAU,
    life: 0, max: 5 + Math.random() * 5
  };
}

export function syncMotes() {
  const want = clamp(3 + Math.floor(store.S.glimmers / 22), 3, 12);
  while (motes.length < want) motes.push(spawnMote(true));
  while (motes.length > want + 2) motes.pop();
}

export function burst(n, x, y, spread) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, sp = 20 + Math.random() * 55;
    bursts.push({
      x, y,
      vx: Math.cos(a) * sp * (spread || 1),
      vy: Math.sin(a) * sp * (spread || 1) - 18,
      r: 1 + Math.random() * 2,
      life: 0, max: 1.1 + Math.random() * 1.1
    });
  }
}

export function drawMotes(g, dt) {
  const time = store.time, L = canvasState.L;
  g.globalCompositeOperation = 'lighter';
  for (let i = motes.length - 1; i >= 0; i--) {
    const m = motes[i];
    m.life += dt;
    m.x += (m.vx + Math.sin(time * 0.8 + m.p) * 6) * dt;
    m.y += m.vy * dt;
    if (m.life > m.max || m.y < L.win.y) { motes.splice(i, 1); continue; }
    const fade = Math.min(1, m.life * 1.6) * Math.min(1, (m.max - m.life) * 0.9);
    const a = (0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2.2 + m.p))) * fade;
    const gr = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 5);
    gr.addColorStop(0, 'rgba(255,240,205,' + (0.72 * a) + ')');
    gr.addColorStop(0.35, 'rgba(255,214,150,' + (0.22 * a) + ')');
    gr.addColorStop(1, 'rgba(255,200,130,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(m.x, m.y, m.r * 5, 0, TAU); g.fill();
  }
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.life += dt;
    if (b.life > b.max) { bursts.splice(i, 1); continue; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.vy += 26 * dt; b.vx *= 0.985;
    const a = 1 - b.life / b.max;
    const gr = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 5);
    gr.addColorStop(0, 'rgba(255,246,220,' + (0.9 * a) + ')');
    gr.addColorStop(1, 'rgba(255,210,140,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(b.x, b.y, b.r * 5, 0, TAU); g.fill();
  }
  g.globalCompositeOperation = 'source-over';
}

export const waterFx = { on: false, t: 0, seeds: [] };
export function startWaterFx() {
  const L = canvasState.L;
  waterFx.on = true; waterFx.t = 0; waterFx.seeds = [];
  for (let i = 0; i < 14; i++) {
    waterFx.seeds.push({
      x: L.pot.cx + (Math.random() - 0.5) * L.pot.w * 1.5,
      y: L.win.y + 18 + Math.random() * 46,
      v: 300 + Math.random() * 160,
      d: Math.random() * 0.26,
      l: 8 + Math.random() * 16
    });
  }
}

export function drawWaterFx(g, dt) {
  const L = canvasState.L;
  waterFx.t += dt;
  const T = 1.15;
  g.save();
  g.lineCap = 'round';
  waterFx.seeds.forEach((d) => {
    const et = waterFx.t - d.d;
    if (et < 0) return;
    const y = d.y + et * d.v;
    if (y > L.pot.topY + 6) return;
    const a = clamp(1 - et / 0.9, 0, 1) * 0.72;
    g.strokeStyle = 'rgba(218,236,255,' + a + ')';
    g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(d.x, y); g.lineTo(d.x, y - d.l); g.stroke();
  });
  if (waterFx.t > 0.35) {
    const rt = clamp((waterFx.t - 0.35) / 0.8, 0, 1);
    const rx = L.pot.w * (0.14 + rt * 0.32);
    g.strokeStyle = 'rgba(235,244,255,' + ((1 - rt) * 0.38) + ')';
    g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(L.pot.cx, L.pot.topY + L.pot.h * 0.04, rx, rx * 0.18, 0, 0, TAU); g.stroke();
  }
  g.restore();
  if (waterFx.t > T) waterFx.on = false;
}

function swayAngle() {
  const t = store.time;
  return Math.sin(t * 0.52) * 0.0055 + Math.sin(t * 0.21 + 1.3) * 0.0042;
}

function stepTreeAnim(dt) {
  const S = store.S, a = store.anim;
  if (!S || !a) return { sway: 0, sx: 1, sy: 1, flash: 0 };
  if (a.visGrowth == null) {
    a.visGrowth = S.growth;
    a.growFrom = S.growth;
    a.growTo = S.growth;
    a.growT = 1;
  }
  // 任意渠道（浇水/盼头/小信/回响/专注）令成长值上升时，自动平滑过渡
  if (store.tlGrowth == null && S.growth !== a.growTo) {
    if (S.growth > a.growTo) {
      a.growFrom = a.visGrowth;
      a.growTo = S.growth;
      a.growT = 0;
      if (a.delay <= 0) a.delay = 0.14;
      a.growDur = Math.max(a.growDur, 1.5);
      a.breathAmp = Math.max(a.breathAmp, 0.026);
    } else {
      a.visGrowth = S.growth;
      a.growFrom = S.growth;
      a.growTo = S.growth;
      a.growT = 1;
      a.delay = 0;
      store.dirty.tree = true;
    }
  }

  let stretch = 0;
  if (a.growT < 1) {
    if (a.delay > 0) {
      a.delay = Math.max(0, a.delay - dt);
    } else {
      a.growT = Math.min(1, a.growT + dt / Math.max(0.4, a.growDur));
      const p = a.growT;
      const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      a.visGrowth = a.growFrom + (a.growTo - a.growFrom) * ease;
      stretch = Math.sin(p * Math.PI) * a.breathAmp;
      store.dirty.tree = true;
      if (a.growT >= 1) {
        a.visGrowth = a.growTo;
        a.breathAmp = 0;
      }
    }
  }

  // 阻尼弹簧摇曳（触碰树冠 / 浇水喝水时自然回摆）
  const acc = -24 * a.nudgeAng - 4.8 * a.nudgeVel;
  a.nudgeVel += acc * dt;
  a.nudgeAng += a.nudgeVel * dt;
  if (Math.abs(a.nudgeAng) < 0.0002 && Math.abs(a.nudgeVel) < 0.0002) {
    a.nudgeAng = 0; a.nudgeVel = 0;
  }

  if (a.stageFlash > 0) a.stageFlash = Math.max(0, a.stageFlash - dt * 0.44);

  return {
    sway: swayAngle() + a.nudgeAng,
    sx: 1 - stretch * 0.32,
    sy: 1 + stretch,
    flash: a.stageFlash
  };
}

export function drawScene(dt) {
  const { ctx, W, H, DPR, L, layers } = canvasState;
  const S = store.S;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);

  if (store.dirty.bg) {
    if (!layers.bg) layers.bg = makeLayer();
    layers.bg.g.clearRect(0, 0, W, H);
    drawWall(layers.bg.g);
    store.dirty.bg = false;
  }
  ctx.drawImage(layers.bg.c, 0, 0, W, H);

  if (store.dirty.sky) {
    if (!layers.sky) layers.sky = makeLayer();
    layers.sky.g.clearRect(0, 0, W, H);
    drawSky(layers.sky.g);
    store.dirty.sky = false;
  }
  ctx.drawImage(layers.sky.c, 0, 0, W, H);

  drawLiveView(ctx);
  drawWeather(ctx, dt);
  drawFogStrokes(ctx, dt);
  drawRainbow(ctx);

  if (store.dirty.frame) {
    if (!layers.frame) layers.frame = makeLayer();
    layers.frame.g.clearRect(0, 0, W, H);
    drawFrame(layers.frame.g);
    store.dirty.frame = false;
  }
  ctx.drawImage(layers.frame.c, 0, 0, W, H);

  drawWindowRays(ctx);
  drawCandle(ctx);
  drawProps(ctx);

  const anim = stepTreeAnim(dt);
  if (store.dirty.tree) renderTreeLayer();
  const sway = anim.sway;

  // 跨阶段升级柔光呼吸光晕（位于树冠后方，柔和不刺眼）
  if (anim.flash > 0.01) {
    const glowA = Math.sin(anim.flash * Math.PI) * 0.34;
    const cy = L.treeBase.y - treeScale() * 0.56;
    const rad = Math.max(80, treeScale() * 0.72);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createRadialGradient(L.treeBase.x, cy, 4, L.treeBase.x, cy, rad);
    rg.addColorStop(0, 'rgba(255,232,182,' + glowA + ')');
    rg.addColorStop(0.5, 'rgba(246,204,132,' + (glowA * 0.42) + ')');
    rg.addColorStop(1, 'rgba(246,204,132,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(L.treeBase.x, cy, rad, 0, TAU); ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(L.treeBase.x, L.treeBase.y);
  ctx.rotate(sway);
  if (anim.sx !== 1 || anim.sy !== 1) ctx.scale(anim.sx, anim.sy);
  ctx.translate(-L.treeBase.x, -L.treeBase.y);
  ctx.drawImage(layers.tree.c, 0, 0, W, H);
  ctx.restore();

  drawSoilMound(ctx);
  drawOrnaments(ctx, treeScale(), sway);
  drawWishFruits(ctx);

  drawCat(ctx);
  drawVisitor(ctx);
  if (S.event === 'stars' && !S.eventDone) drawBranchStars(ctx);
  if (S.event === 'letter' && !S.eventDone) drawFloatingLetter(ctx);
  if (waterFx.on) drawWaterFx(ctx, dt);

  drawMotes(ctx, dt);
  drawGlowNotes(ctx, dt);
  drawFallingPetals(ctx, dt);
  drawFestivalFx(ctx, dt);
  drawCurtains(ctx);
  drawWarmLight(ctx);
}
