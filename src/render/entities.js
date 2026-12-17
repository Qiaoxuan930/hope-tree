import { hashStr, TAU } from '../core/utils.js';
import { store } from '../core/state.js';
import { canvasState } from './layout.js';
import { allowedDepth, getTree, growthT, treeScale } from './tree.js';
import { getArt, getNightBlendedSprite, isDaylightView } from './artLoader.js';

export function drawPot(g) {
  const p = canvasState.L.pot;
  const bw = p.w, bh = p.h;
  const topW = bw, botW = bw * 0.76;
  const left = p.cx - topW / 2, right = p.cx + topW / 2;
  const bleft = p.cx - botW / 2, bright = p.cx + botW / 2;

  g.save();
  g.globalAlpha = 0.48;
  g.fillStyle = '#05070a';
  g.beginPath();
  g.ellipse(p.cx, p.baseY + 1, bw * 0.44, bh * 0.07, 0, 0, TAU);
  g.fill();
  g.restore();

  const potKind = (store.S && store.S.pot) || 'clay';
  const isDay = isDaylightView();
  const potSprite = potKind === 'celadon'
    ? getNightBlendedSprite('potCeladon', 0.85, isDay)
    : potKind === 'clay'
      ? getNightBlendedSprite('potClay', 0.86, isDay)
      : null;

  if (potSprite) {
    const L = canvasState.L;
    const drawW = L.potDrawW || bw * 1.02;
    const drawH = drawW * (potSprite.height / potSprite.width);
    const drawX = p.cx - drawW * 0.501;
    const drawY = L.potDrawY != null ? L.potDrawY : (p.baseY - drawH + bh * 0.03);
    g.drawImage(potSprite, drawX, drawY, drawW, drawH);
    return;
  }

  const pg = g.createLinearGradient(left, 0, right, 0);
  if (potKind === 'celadon') {
    pg.addColorStop(0, '#4f6d6c'); pg.addColorStop(0.3, '#7fa39f');
    pg.addColorStop(0.65, '#648583'); pg.addColorStop(1, '#394f4f');
  } else if (potKind === 'glass') {
    pg.addColorStop(0, 'rgba(180,210,235,.22)'); pg.addColorStop(0.35, 'rgba(220,238,255,.32)');
    pg.addColorStop(0.7, 'rgba(170,200,225,.2)'); pg.addColorStop(1, 'rgba(120,150,180,.28)');
  } else {
    pg.addColorStop(0, '#5a4136'); pg.addColorStop(0.28, '#7c5a48');
    pg.addColorStop(0.6, '#6a4b3d'); pg.addColorStop(1, '#402e28');
  }
  g.fillStyle = pg;
  g.beginPath();
  g.moveTo(left, p.topY);
  g.quadraticCurveTo(left + bw * 0.02, p.baseY - bh * 0.1, bleft, p.baseY);
  g.quadraticCurveTo(p.cx, p.baseY + bh * 0.06, bright, p.baseY);
  g.quadraticCurveTo(right - bw * 0.02, p.baseY - bh * 0.1, right, p.topY);
  g.closePath();
  g.fill();

  if (potKind === 'glass') {
    g.strokeStyle = 'rgba(220,238,255,.35)'; g.lineWidth = 1.2; g.stroke();
    g.strokeStyle = 'rgba(180,155,120,.32)'; g.lineWidth = 1;
    g.beginPath();
    g.moveTo(p.cx, p.topY + bh * 0.15);
    g.quadraticCurveTo(p.cx - bw * 0.12, p.topY + bh * 0.55, p.cx - bw * 0.2, p.baseY - bh * 0.14);
    g.moveTo(p.cx, p.topY + bh * 0.2);
    g.quadraticCurveTo(p.cx + bw * 0.14, p.topY + bh * 0.5, p.cx + bw * 0.18, p.baseY - bh * 0.18);
    g.stroke();
  }

  g.fillStyle = potKind === 'celadon' ? '#8eb3ae' : potKind === 'glass' ? 'rgba(220,238,255,.36)' : '#8a6552';
  g.beginPath();
  g.ellipse(p.cx, p.topY + bh * 0.02, topW * 0.5, bh * 0.1, 0, 0, TAU);
  g.fill();

  const soil = g.createRadialGradient(p.cx, p.topY + bh * 0.01, 1, p.cx, p.topY + bh * 0.02, topW * 0.5);
  soil.addColorStop(0, '#2e2419'); soil.addColorStop(0.7, '#241b13'); soil.addColorStop(1, '#3a2c1f');
  g.fillStyle = soil;
  g.beginPath();
  g.ellipse(p.cx, p.topY + bh * 0.035, topW * 0.44, bh * 0.075, 0, 0, TAU);
  g.fill();

  g.globalAlpha = 0.16;
  g.fillStyle = '#ffcf98';
  g.beginPath();
  g.moveTo(left + bw * 0.06, p.topY + bh * 0.08);
  g.lineTo(left + bw * 0.16, p.baseY - bh * 0.05);
  g.lineTo(left + bw * 0.24, p.baseY - bh * 0.05);
  g.lineTo(left + bw * 0.15, p.topY + bh * 0.08);
  g.closePath(); g.fill();
  g.globalAlpha = 1;
}

export function drawFrame(g) {
  const L = canvasState.L;
  const { x, y, w, h } = L.win;
  const fw = L.frameW;

  g.save();
  g.shadowColor = 'rgba(0,0,0,.6)';
  g.shadowBlur = fw * 2.4;
  g.shadowOffsetY = fw * 0.45;
  g.strokeStyle = '#141821';
  g.lineWidth = fw;
  g.strokeRect(x + fw / 2, y + fw / 2, w - fw, h - fw);
  g.restore();

  const wood = g.createLinearGradient(x, y, x + w, y + h);
  wood.addColorStop(0, '#333844'); wood.addColorStop(0.45, '#282e3a'); wood.addColorStop(1, '#1b202a');
  g.strokeStyle = wood;
  g.lineWidth = fw;
  g.strokeRect(x + fw / 2, y + fw / 2, w - fw, h - fw);

  g.strokeStyle = 'rgba(255,214,160,.10)';
  g.lineWidth = 1;
  g.strokeRect(x + fw - 0.5, y + fw - 0.5, w - fw * 2 + 1, h - fw * 2 + 1);

  const midX = x + w / 2;
  const barW = Math.max(5, fw * 0.62);
  g.fillStyle = '#242a36';
  g.fillRect(midX - barW / 2, y + fw, barW, h - fw * 2);
  g.fillStyle = 'rgba(255,220,170,.07)';
  g.fillRect(midX - barW / 2, y + fw, barW, 1);

  const barY = y + h * 0.44;
  const barH = Math.max(5, fw * 0.55);
  g.fillStyle = '#242a36';
  g.fillRect(x + fw, barY, w - fw * 2, barH);
  g.fillStyle = 'rgba(255,220,170,.06)';
  g.fillRect(x + fw, barY, w - fw * 2, 1);

  const sy = L.sillY, sh = L.sillH;
  const sillG = g.createLinearGradient(0, sy, 0, sy + sh);
  sillG.addColorStop(0, '#3a3a42'); sillG.addColorStop(0.18, '#2c2c35'); sillG.addColorStop(1, '#1b1c24');
  g.fillStyle = sillG;
  g.beginPath();
  g.moveTo(x - fw * 1.1, sy); g.lineTo(x + w + fw * 1.1, sy);
  g.lineTo(x + w + fw * 1.1, sy + sh * 0.55); g.lineTo(x - fw * 1.1, sy + sh * 0.55);
  g.closePath(); g.fill();

  g.fillStyle = '#15161d';
  g.fillRect(x - fw * 1.1, sy + sh * 0.55, w + fw * 2.2, sh * 0.45);
  g.fillStyle = 'rgba(255,215,165,.10)';
  g.fillRect(x - fw * 1.1, sy + sh * 0.55, w + fw * 2.2, 1);

  g.strokeStyle = 'rgba(255,235,205,.045)';
  g.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const gy2 = sy + sh * (0.14 + i * 0.11);
    g.beginPath();
    g.moveTo(x - fw * 0.9, gy2);
    g.quadraticCurveTo(x + w * 0.5, gy2 + (i % 2 ? 1.2 : -1.2), x + w + fw * 0.9, gy2);
    g.stroke();
  }
  const warm = g.createLinearGradient(0, sy, 0, sy + sh);
  warm.addColorStop(0, 'rgba(255,196,120,.14)');
  warm.addColorStop(1, 'rgba(255,196,120,0)');
  g.fillStyle = warm;
  g.fillRect(x - fw, sy, w + fw * 2, sh);

  drawPot(g);
}

export function drawSoilMound(g) {
  const p = canvasState.L.pot;
  const potKind = (store.S && store.S.pot) || 'clay';
  const hasSprite = (potKind === 'clay' && getArt('potClay')) || (potKind === 'celadon' && getArt('potCeladon'));
  if (hasSprite) {
    // 仅在树干扎根点叠一抹柔和泥土暗影，让树干自然长在手绘花盆泥土里
    const tb = canvasState.L.treeBase;
    g.save();
    const sh = g.createRadialGradient(tb.x, tb.y + 1, 1, tb.x, tb.y + 1, p.w * 0.22);
    sh.addColorStop(0, 'rgba(22,16,11,.88)');
    sh.addColorStop(0.55, 'rgba(28,20,14,.48)');
    sh.addColorStop(1, 'rgba(28,20,14,0)');
    g.fillStyle = sh;
    g.beginPath();
    g.ellipse(tb.x, tb.y + 1, p.w * 0.22, p.h * 0.055, 0, 0, TAU);
    g.fill();
    g.restore();
    return;
  }
  const soil = g.createRadialGradient(p.cx, p.topY + p.h * 0.02, 1, p.cx, p.topY + p.h * 0.04, p.w * 0.5);
  soil.addColorStop(0, '#332718'); soil.addColorStop(0.75, '#261d14'); soil.addColorStop(1, 'rgba(58,44,31,.9)');
  g.fillStyle = soil;
  g.beginPath();
  g.ellipse(p.cx, p.topY + p.h * 0.045, p.w * 0.42, p.h * 0.085, 0, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(120,100,80,.28)';
  g.beginPath(); g.ellipse(p.cx - p.w * 0.16, p.topY + p.h * 0.03, 2.2, 1.4, 0.4, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(p.cx + p.w * 0.2, p.topY + p.h * 0.06, 1.8, 1.2, -0.3, 0, TAU); g.fill();
}

export function drawCandle(g) {
  const L = canvasState.L, time = store.time, S = store.S;
  const c = L.candle;
  const cw = Math.max(9, L.pot.w * 0.12);
  const ch = cw * 2.1;
  const flick = 0.86 + Math.sin(time * 9.3) * 0.05 + Math.sin(time * 21.7) * 0.04;

  const jg = g.createLinearGradient(c.x - cw / 2, 0, c.x + cw / 2, 0);
  jg.addColorStop(0, 'rgba(255,225,180,.10)'); jg.addColorStop(0.4, 'rgba(255,235,200,.22)'); jg.addColorStop(1, 'rgba(255,255,255,.05)');
  g.fillStyle = jg;
  g.beginPath(); g.roundRect(c.x - cw / 2, c.y - ch, cw, ch, cw * 0.16); g.fill();
  g.strokeStyle = 'rgba(255,230,190,.18)'; g.lineWidth = 1; g.stroke();

  g.fillStyle = 'rgba(255,238,206,.5)';
  g.beginPath(); g.roundRect(c.x - cw * 0.36, c.y - ch * 0.62, cw * 0.72, ch * 0.6, cw * 0.1); g.fill();

  if (S && S.candleOn === false) {
    g.strokeStyle = 'rgba(200,205,215,.35)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(c.x, c.y - ch * 0.62); g.lineTo(c.x, c.y - ch * 0.74); g.stroke();
    return;
  }
  const fr = cw * 1.05;
  const fg = g.createRadialGradient(c.x, c.y - ch * 1.02, 0, c.x, c.y - ch * 1.02, fr * flick);
  fg.addColorStop(0, 'rgba(255,246,220,.95)'); fg.addColorStop(0.18, 'rgba(255,214,140,.6)'); fg.addColorStop(1, 'rgba(255,180,90,0)');
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = fg;
  g.beginPath(); g.arc(c.x, c.y - ch * 1.02, fr * flick, 0, TAU); g.fill();

  g.fillStyle = 'rgba(255,244,214,.95)';
  g.beginPath(); g.ellipse(c.x, c.y - ch * 1.0, cw * 0.11, cw * 0.26 * flick, 0, 0, TAU); g.fill();
  g.globalCompositeOperation = 'source-over';
}

export function propPositions() {
  const L = canvasState.L;
  const rx = L.win.x + L.win.w * 0.84;
  const sy = L.sillY + L.sillH * 0.24;
  return {
    tea:   { x: rx, y: sy, r: 16 },
    milk:  { x: L.win.x + L.win.w * 0.21, y: sy + 2, r: 14 },
    vinyl: { x: rx - L.win.w * 0.14, y: sy + 1, r: 18 }
  };
}

export function drawProps(g) {
  const S = store.S, time = store.time;
  if (!S || !S.propsEquipped || !S.propsEquipped.length) return;
  const pos = propPositions();
  if (S.propsEquipped.indexOf('milk') >= 0) {
    const p = pos.milk;
    g.save();
    g.fillStyle = 'rgba(0,0,0,.38)';
    g.beginPath(); g.ellipse(p.x, p.y + 1.8, 12.5, 3.8, 0, 0, TAU); g.fill();
    const sg = g.createLinearGradient(p.x - 11, p.y, p.x + 11, p.y);
    sg.addColorStop(0, '#c7bfb2'); sg.addColorStop(0.5, '#e8e0d2'); sg.addColorStop(1, '#9d9488');
    g.fillStyle = sg;
    g.beginPath(); g.ellipse(p.x, p.y, 11.5, 3.8, 0, 0, TAU); g.fill();
    g.fillStyle = '#fcf8f0';
    g.beginPath(); g.ellipse(p.x, p.y - 0.8, 8.6, 2.5, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)';
    g.beginPath(); g.ellipse(p.x - 2.6, p.y - 1.2, 3, 0.8, -0.1, 0, TAU); g.fill();
    g.restore();
  }
  if (S.propsEquipped.indexOf('vinyl') >= 0) {
    const p = pos.vinyl;
    g.save();
    g.translate(p.x, p.y);
    g.fillStyle = 'rgba(0,0,0,.42)';
    g.beginPath(); g.ellipse(0, 2, 16, 4, 0, 0, TAU); g.fill();
    const wg = g.createLinearGradient(-15, -10, 15, 2);
    wg.addColorStop(0, '#5a4234'); wg.addColorStop(0.5, '#433025'); wg.addColorStop(1, '#2a1e18');
    g.fillStyle = wg;
    g.beginPath(); g.roundRect(-15, -10, 30, 11, 2.5); g.fill();
    g.strokeStyle = 'rgba(255,215,165,.14)'; g.lineWidth = 0.8; g.stroke();
    g.fillStyle = '#ffcf86';
    g.beginPath(); g.arc(10.5, -3.5, 1.3, 0, TAU); g.fill();
    g.fillStyle = '#15171d';
    g.beginPath(); g.ellipse(-2.5, -11, 10.5, 3.5, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 0.7;
    g.beginPath(); g.ellipse(-2.5, -11, 7.6, 2.5, 0, 0.2, 1.8); g.stroke();
    const ang = time * 1.6;
    g.fillStyle = '#d49a5a';
    g.beginPath(); g.ellipse(-2.5, -11, 3.2, 1.15, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(246,207,149,.65)'; g.lineWidth = 1.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(10, -12.5); g.lineTo(1.5 + Math.cos(ang) * 0.5, -10.8); g.stroke();
    g.restore();
  }
  if (S.propsEquipped.indexOf('tea') >= 0) {
    const p = pos.tea;
    g.save();
    g.translate(p.x, p.y);
    g.fillStyle = 'rgba(0,0,0,.38)';
    g.beginPath(); g.ellipse(0, 2, 12, 3.6, 0, 0, TAU); g.fill();
    g.fillStyle = '#aba08e';
    g.beginPath(); g.ellipse(0, 0.4, 11, 3.2, 0, 0, TAU); g.fill();
    const cg = g.createLinearGradient(-8, -14, 8, 0);
    cg.addColorStop(0, '#dfd4c2'); cg.addColorStop(0.45, '#cfc2ae'); cg.addColorStop(1, '#8f8270');
    g.fillStyle = cg;
    g.beginPath(); g.roundRect(-8, -14, 16, 14, [2, 2, 5, 5]); g.fill();
    g.fillStyle = '#8b532c';
    g.beginPath(); g.ellipse(0, -13.5, 6.8, 1.8, 0, 0, TAU); g.fill();
    g.strokeStyle = '#bfb19d'; g.lineWidth = 1.8;
    g.beginPath(); g.arc(8, -7.8, 4.2, -Math.PI * 0.45, Math.PI * 0.45); g.stroke();
    g.strokeStyle = 'rgba(243,232,213,.28)'; g.lineWidth = 1.3; g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const ph = (time * 0.55 + i * 0.33) % 1;
      const sx = -3 + i * 3 + Math.sin(time * 1.4 + i) * 2.6;
      g.globalAlpha = Math.sin(ph * Math.PI) * 0.36;
      g.beginPath();
      g.moveTo(sx, -16 - ph * 6);
      g.quadraticCurveTo(sx + 3.5, -24 - ph * 10, sx - 1.5, -32 - ph * 14);
      g.stroke();
    }
    g.restore();
  }
}

export function catHitPos() {
  const c = canvasState.L.cat;
  return { x: c.x, y: c.y - c.s * 0.48, r: c.s * 0.72 };
}

export function drawCat(g) {
  const c = canvasState.L.cat, s = c.s, time = store.time;
  const pet = store.S && store.S.catPet;
  if (pet && !pet.home) return;
  const breathe = 1 + Math.sin(time * 1.45) * 0.016;
  const ptr = store.pointer;
  const headY = c.y - s * 0.66;
  const distPtr = ptr && ptr.active ? Math.hypot(ptr.x - c.x, ptr.y - headY) : 999;
  const awake = distPtr < 165 || (pet && !!pet.pendingGift);

  g.save();
  g.translate(c.x, c.y);

  // 窗台柔和落地阴影
  g.fillStyle = 'rgba(0,0,0,.44)';
  g.beginPath(); g.ellipse(0, 0, s * 0.52, s * 0.11, 0, 0, TAU); g.fill();

  const catSprite = getNightBlendedSprite('cat', 0.86, isDaylightView());
  if (catSprite) {
    const tilt = awake ? Math.sin(time * 2.2) * 0.024 : Math.sin(time * 0.9) * 0.008;
    const drawH = s * 1.32;
    const drawW = drawH * (catSprite.width / catSprite.height);
    g.save();
    g.scale(1, breathe);
    g.rotate(tilt);
    g.drawImage(catSprite, -drawW * 0.52, -drawH + s * 0.06, drawW, drawH);
    g.restore();

    if (pet && pet.pendingGift) {
      const gy = -drawH - 6 + Math.sin(time * 3) * 3;
      const gr = g.createRadialGradient(0, gy, 1, 0, gy, 13);
      gr.addColorStop(0, 'rgba(255,232,170,.92)'); gr.addColorStop(1, 'rgba(255,214,140,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, gy, 13, 0, TAU); g.fill();
      g.fillStyle = '#fff5dc'; g.beginPath(); g.arc(0, gy, 3.2, 0, TAU); g.fill();
    }
    g.restore();
    return;
  }

  // 1. 蓬松卷尾（降饱和夜色融合，消除贴纸感）
  const tailWag = Math.sin(time * (awake ? 2.6 : 1.1)) * s * 0.06;
  g.lineCap = 'round';
  g.strokeStyle = '#7e5230';
  g.lineWidth = s * 0.14;
  g.beginPath();
  g.moveTo(s * 0.32, -s * 0.16);
  g.bezierCurveTo(s * 0.66, -s * 0.22 + tailWag, s * 0.64, -s * 0.52 + tailWag, s * 0.46, -s * 0.58 + tailWag);
  g.stroke();
  g.strokeStyle = '#ccbca4';
  g.lineWidth = s * 0.105;
  g.beginPath();
  g.moveTo(s * 0.53, -s * 0.52 + tailWag);
  g.lineTo(s * 0.46, -s * 0.58 + tailWag);
  g.stroke();

  g.save();
  g.scale(1, breathe);

  // 2. 坐姿圆润梨形身体（左侧受暖烛光，右侧融入夜色暗蓝阴影）
  const bodyG = g.createRadialGradient(-s * 0.18, -s * 0.44, s * 0.08, s * 0.06, -s * 0.30, s * 0.62);
  bodyG.addColorStop(0, '#c28a56');
  bodyG.addColorStop(0.55, '#96643a');
  bodyG.addColorStop(1, '#4c3424');
  g.fillStyle = bodyG;
  g.beginPath();
  g.moveTo(-s * 0.38, -s * 0.06);
  g.bezierCurveTo(-s * 0.44, -s * 0.36, -s * 0.32, -s * 0.62, 0, -s * 0.62);
  g.bezierCurveTo(s * 0.34, -s * 0.62, s * 0.46, -s * 0.34, s * 0.38, -s * 0.06);
  g.quadraticCurveTo(0, s * 0.04, -s * 0.38, -s * 0.06);
  g.closePath();
  g.fill();

  // 身体两侧淡淡虎斑条纹
  g.strokeStyle = 'rgba(68,38,18,.38)';
  g.lineWidth = Math.max(1.2, s * 0.042);
  [-0.36, -0.24].forEach((yy) => {
    g.beginPath();
    g.moveTo(-s * 0.34, s * yy); g.quadraticCurveTo(-s * 0.24, s * (yy + 0.03), -s * 0.18, s * (yy + 0.01));
    g.moveTo(s * 0.34, s * yy); g.quadraticCurveTo(s * 0.24, s * (yy + 0.03), s * 0.18, s * (yy + 0.01));
    g.stroke();
  });

  // 柔暗奶油胸毛与小爪（不再惨白）
  g.fillStyle = '#d3c2aa';
  g.beginPath();
  g.ellipse(0, -s * 0.28, s * 0.17, s * 0.21, 0, 0, TAU);
  g.fill();

  g.fillStyle = '#d7c7b0';
  g.beginPath();
  g.ellipse(-s * 0.11, -s * 0.05, s * 0.105, s * 0.065, -0.06, 0, TAU);
  g.ellipse(s * 0.11, -s * 0.05, s * 0.105, s * 0.065, 0.06, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(110,78,52,.38)';
  g.lineWidth = Math.max(0.7, s * 0.016);
  g.beginPath();
  g.moveTo(-s * 0.11, -s * 0.08); g.lineTo(-s * 0.11, -s * 0.01);
  g.moveTo(s * 0.11, -s * 0.08); g.lineTo(s * 0.11, -s * 0.01);
  g.stroke();

  // 4. 圆润猫头 + 软耳朵
  const hy = -s * 0.68;
  const headG = g.createRadialGradient(-s * 0.16, hy - s * 0.08, s * 0.04, s * 0.06, hy, s * 0.38);
  headG.addColorStop(0, '#c8915b');
  headG.addColorStop(0.62, '#9a683e');
  headG.addColorStop(1, '#583b28');

  g.fillStyle = '#99673d';
  [[-1, -0.22], [1, 0.22]].forEach(([dir]) => {
    g.beginPath();
    g.moveTo(dir * s * 0.27, hy - s * 0.10);
    g.quadraticCurveTo(dir * s * 0.33, hy - s * 0.36, dir * s * 0.24, hy - s * 0.37);
    g.quadraticCurveTo(dir * s * 0.14, hy - s * 0.36, dir * s * 0.08, hy - s * 0.22);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(205,152,138,.42)';
    g.beginPath();
    g.moveTo(dir * s * 0.24, hy - s * 0.14);
    g.quadraticCurveTo(dir * s * 0.27, hy - s * 0.30, dir * s * 0.22, hy - s * 0.31);
    g.quadraticCurveTo(dir * s * 0.16, hy - s * 0.30, dir * s * 0.12, hy - s * 0.20);
    g.closePath(); g.fill();
    g.fillStyle = '#99673d';
  });

  g.fillStyle = headG;
  g.beginPath();
  g.ellipse(0, hy, s * 0.31, s * 0.26, 0, 0, TAU);
  g.fill();

  g.fillStyle = 'rgba(218,202,178,.72)';
  g.beginPath();
  g.ellipse(-s * 0.06, hy + s * 0.09, s * 0.085, s * 0.06, 0, 0, TAU);
  g.ellipse(s * 0.06, hy + s * 0.09, s * 0.085, s * 0.06, 0, 0, TAU);
  g.fill();

  // 额头三条小橘猫虎斑纹
  g.strokeStyle = 'rgba(110,60,24,.45)';
  g.lineWidth = Math.max(1, s * 0.028);
  [-0.075, 0, 0.075].forEach((ox, idx) => {
    g.beginPath();
    g.moveTo(s * ox, hy - s * 0.23);
    g.lineTo(s * ox * 0.85, hy - s * (idx === 1 ? 0.12 : 0.15));
    g.stroke();
  });

  // 5. 双眼：靠近时睁开圆润琥珀眼并追随指针，离开时温柔弯眉打盹
  const blink = Math.sin(time * 0.85) > 0.96;
  if (awake && !blink) {
    const dx = ptr && ptr.active ? Math.max(-1, Math.min(1, (ptr.x - c.x) / 100)) : 0;
    const dy = ptr && ptr.active ? Math.max(-1, Math.min(1, (ptr.y - headY) / 100)) : 0;
    [-0.125, 0.125].forEach((ex) => {
      g.fillStyle = '#251a12';
      g.beginPath(); g.ellipse(s * ex, hy - s * 0.01, s * 0.048, s * 0.056, 0, 0, TAU); g.fill();
      g.fillStyle = '#f5ca74';
      g.beginPath(); g.ellipse(s * ex, hy - s * 0.005, s * 0.036, s * 0.044, 0, 0, TAU); g.fill();
      g.fillStyle = '#1a120d';
      g.beginPath(); g.ellipse(s * ex + dx * s * 0.014, hy - s * 0.005 + dy * s * 0.014, s * 0.022, s * 0.032, 0, 0, TAU); g.fill();
      // 眼睛亮晶晶小白点
      g.fillStyle = 'rgba(255,252,240,.9)';
      g.beginPath(); g.arc(s * ex - s * 0.013, hy - s * 0.025, Math.max(0.9, s * 0.013), 0, TAU); g.fill();
    });
  } else {
    g.strokeStyle = 'rgba(68,38,18,.82)';
    g.lineWidth = Math.max(1.2, s * 0.028);
    [-0.125, 0.125].forEach((ex) => {
      g.beginPath();
      g.arc(s * ex, hy - s * 0.015, s * 0.052, 0.2, Math.PI - 0.2);
      g.stroke();
    });
  }

  // 粉红小鼻子 + ω 小嘴 + 轻胡须
  g.fillStyle = '#e29688';
  g.beginPath();
  g.moveTo(-s * 0.032, hy + s * 0.05);
  g.lineTo(s * 0.032, hy + s * 0.05);
  g.lineTo(0, hy + s * 0.088);
  g.closePath(); g.fill();

  g.strokeStyle = 'rgba(92,52,28,.65)';
  g.lineWidth = Math.max(0.9, s * 0.02);
  g.beginPath();
  g.arc(-s * 0.035, hy + s * 0.095, s * 0.035, 0.1, Math.PI - 0.25);
  g.stroke();
  g.beginPath();
  g.arc(s * 0.035, hy + s * 0.095, s * 0.035, 0.25, Math.PI - 0.1);
  g.stroke();

  g.strokeStyle = 'rgba(243,232,213,.38)';
  g.lineWidth = Math.max(0.7, s * 0.013);
  [-1, 1].forEach((dir) => {
    g.beginPath();
    g.moveTo(dir * s * 0.21, hy + s * 0.06); g.lineTo(dir * s * 0.38, hy + s * 0.035);
    g.moveTo(dir * s * 0.22, hy + s * 0.10); g.lineTo(dir * s * 0.39, hy + s * 0.115);
    g.stroke();
  });

  // 左侧烛光暖黄轮廓光
  g.globalAlpha = 0.26;
  g.strokeStyle = '#ffe5bc';
  g.lineWidth = Math.max(1.2, s * 0.026);
  g.beginPath();
  g.arc(0, hy, s * 0.30, Math.PI * 0.72, Math.PI * 1.25);
  g.stroke();
  g.globalAlpha = 1;

  g.restore();

  // 外出带回小礼物时的微光泡泡提示
  if (pet && pet.pendingGift) {
    const gy = -s * 1.18 + Math.sin(time * 3) * 3;
    const gr = g.createRadialGradient(0, gy, 1, 0, gy, 13);
    gr.addColorStop(0, 'rgba(255,232,170,.92)'); gr.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, gy, 13, 0, TAU); g.fill();
    g.fillStyle = '#fff5dc'; g.beginPath(); g.arc(0, gy, 3.2, 0, TAU); g.fill();
  }
  g.restore();
}

export function visitorPos(kind) {
  const L = canvasState.L, gl = L.glass;
  if (kind === 'cat') return { x: L.cat.x, y: L.cat.y - L.cat.s * 0.3, r: L.cat.s * 0.68 };
  if (kind === 'sparrow') return { x: gl.x + gl.w * 0.28, y: L.win.y + L.win.h * 0.44 - 5, r: 22 };
  if (kind === 'owl') return { x: gl.x + gl.w * 0.78, y: L.win.y + L.win.h * 0.44 - 10, r: 24 };
  if (kind === 'firefly') return { x: L.treeBase.x, y: L.treeBase.y - treeScale() * 0.65, r: 44 };
  if (kind === 'plane') return { x: L.win.x + L.win.w * 0.72, y: L.sillY + L.sillH * 0.14, r: 22 };
  if (kind === 'snowman') return { x: L.win.x + L.win.w * 0.88, y: L.sillY + L.sillH * 0.1, r: 22 };
  return null;
}

export function drawVisitor(g) {
  const S = store.S, time = store.time;
  if (!S || S.eventDone) return;
  const ev = S.event;
  if (ev === 'cat') return; // 常驻活体橘猫由 drawCat 独立渲染
  if (ev === 'sparrow') {
    const p = visitorPos('sparrow');
    g.save(); g.translate(p.x, p.y);
    const bob = Math.sin(time * 2.4) * 0.8;
    g.fillStyle = '#53453b';
    g.beginPath(); g.moveTo(-7, -3 + bob); g.lineTo(-16, -7 + bob); g.lineTo(-14, -1 + bob); g.closePath(); g.fill();
    g.fillStyle = '#d8cbb8'; g.beginPath(); g.ellipse(0, -3 + bob, 9.5, 6.2, -0.1, 0, TAU); g.fill();
    g.fillStyle = '#8b6d56'; g.beginPath(); g.ellipse(-1, -5.5 + bob, 9, 4.6, -0.18, Math.PI, TAU); g.fill();
    g.fillStyle = '#6c5342'; g.beginPath(); g.ellipse(-1.5, -4 + bob, 6.5, 3, -0.22, 0, TAU); g.fill();
    g.fillStyle = '#73533f'; g.beginPath(); g.arc(6.5, -9.5 + bob, 5, 0, TAU); g.fill();
    g.fillStyle = '#efe5d6'; g.beginPath(); g.arc(7.5, -8.3 + bob, 2.6, 0, TAU); g.fill();
    g.fillStyle = '#e5b869';
    g.beginPath(); g.moveTo(10.8, -9.8 + bob); g.lineTo(15.2, -8.6 + bob); g.lineTo(10.8, -7.4 + bob); g.closePath(); g.fill();
    g.fillStyle = '#181412'; g.beginPath(); g.arc(8.2, -10.2 + bob, 1.1, 0, TAU); g.fill();
    g.restore();
  } else if (ev === 'owl') {
    const p = visitorPos('owl');
    g.save(); g.translate(p.x, p.y);
    const og = g.createLinearGradient(-10, -18, 10, 6);
    og.addColorStop(0, '#6a5f54'); og.addColorStop(1, '#3e3832');
    g.fillStyle = og; g.beginPath(); g.ellipse(0, -7, 11.5, 14, 0, 0, TAU); g.fill();
    g.fillStyle = '#8a7e71'; g.beginPath(); g.ellipse(0, -3.5, 7.2, 8.8, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(55,48,42,.45)';
    [[-3, -6], [0, -4], [3, -6], [-2, -1], [2, -1]].forEach(([bx, by]) => { g.beginPath(); g.arc(bx, by, 1.1, 0, TAU); g.fill(); });
    g.fillStyle = '#524940';
    g.beginPath(); g.moveTo(-9, -16); g.lineTo(-11.5, -24); g.lineTo(-3.5, -18.5); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(9, -16); g.lineTo(11.5, -24); g.lineTo(3.5, -18.5); g.closePath(); g.fill();
    g.fillStyle = 'rgba(225,214,196,.22)';
    g.beginPath(); g.arc(-3.8, -12.5, 3.8, 0, TAU); g.arc(3.8, -12.5, 3.8, 0, TAU); g.fill();
    const blink = Math.sin(time * 0.7) > 0.94;
    g.fillStyle = '#f7d586';
    if (blink) { g.fillRect(-5.5, -12.5, 3.4, 1.1); g.fillRect(2.1, -12.5, 3.4, 1.1); }
    else {
      g.beginPath(); g.arc(-3.8, -12.5, 2.2, 0, TAU); g.arc(3.8, -12.5, 2.2, 0, TAU); g.fill();
      g.fillStyle = '#1d1814';
      g.beginPath(); g.arc(-3.8, -12.5, 1, 0, TAU); g.arc(3.8, -12.5, 1, 0, TAU); g.fill();
    }
    g.fillStyle = '#d4a65a';
    g.beginPath(); g.moveTo(0, -11.2); g.lineTo(-1.6, -9); g.lineTo(1.6, -9); g.closePath(); g.fill();
    g.restore();
  } else if (ev === 'firefly') {
    const p = visitorPos('firefly');
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const a = time * (0.5 + i * 0.09) + i * 1.4;
      const fx = p.x + Math.cos(a) * (24 + (i % 3) * 14);
      const fy = p.y + Math.sin(a * 1.3) * (16 + (i % 2) * 12);
      const al = 0.35 + 0.65 * Math.abs(Math.sin(time * 2.1 + i * 1.7));
      const gr = g.createRadialGradient(fx, fy, 0, fx, fy, 11);
      gr.addColorStop(0, 'rgba(235,255,180,' + al + ')');
      gr.addColorStop(0.4, 'rgba(195,245,130,' + (al * 0.45) + ')');
      gr.addColorStop(1, 'rgba(180,240,120,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(fx, fy, 11, 0, TAU); g.fill();
    }
    g.restore();
  } else if (ev === 'plane') {
    const p = visitorPos('plane');
    g.save(); g.translate(p.x, p.y); g.rotate(-0.16);
    g.fillStyle = 'rgba(0,0,0,.32)'; g.beginPath(); g.ellipse(0, 6, 13, 2.8, 0, 0, TAU); g.fill();
    g.fillStyle = '#f2eadc'; g.beginPath(); g.moveTo(-15, 0); g.lineTo(16, -6); g.lineTo(-3, 7); g.closePath(); g.fill();
    g.fillStyle = '#d3c8b6'; g.beginPath(); g.moveTo(-15, 0); g.lineTo(16, -6); g.lineTo(-6, 1.8); g.closePath(); g.fill();
    g.fillStyle = '#b9ad9b'; g.beginPath(); g.moveTo(-6, 1.8); g.lineTo(16, -6); g.lineTo(-3, 7); g.closePath(); g.fill();
    g.restore();
  } else if (ev === 'snowman') {
    const p = visitorPos('snowman');
    g.save(); g.translate(p.x, p.y);
    g.fillStyle = 'rgba(0,0,0,.32)'; g.beginPath(); g.ellipse(0, 2, 11, 3, 0, 0, TAU); g.fill();
    const sg = g.createRadialGradient(-3, -8, 1, 0, -6, 11);
    sg.addColorStop(0, '#bfcddd'); sg.addColorStop(1, '#79899c');
    g.fillStyle = sg;
    g.beginPath(); g.arc(0, -6, 9.5, 0, TAU); g.fill();
    g.beginPath(); g.arc(0, -17.5, 6.5, 0, TAU); g.fill();
    g.strokeStyle = '#5a4638'; g.lineWidth = 1.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-8, -8); g.lineTo(-14, -12); g.moveTo(8, -8); g.lineTo(14, -12); g.stroke();
    g.fillStyle = '#9c4c3f';
    g.beginPath(); g.roundRect(-5.8, -12.4, 11.6, 2.8, 1.4); g.fill();
    g.beginPath(); g.moveTo(2.5, -10.5); g.lineTo(5.8, -5); g.lineTo(3, -4.5); g.lineTo(0.8, -10); g.closePath(); g.fill();
    g.fillStyle = '#252a34'; g.beginPath(); g.arc(-2.2, -18.5, 1.05, 0, TAU); g.arc(2.2, -18.5, 1.05, 0, TAU); g.fill();
    g.fillStyle = '#e0894a'; g.beginPath(); g.moveTo(0, -17); g.lineTo(4.2, -16.4); g.lineTo(0, -15.6); g.closePath(); g.fill();
    g.restore();
  }
}

export function ornamentAnchors() {
  const tr = getTree();
  const t = growthT();
  // 手绘水彩树模式：按真实树冠轮廓给 4 个舒展的外枝挂载点（顶星 + 左中枝 + 右上枝 + 右下枝）
  if (getArt('treeYoung') && getArt('treeMature')) {
    const ext = tr.extent;
    if (t >= 0.65) {
      return [
        { x: 0.01,  y: -ext * 0.96, d: 6 },
        { x: -0.34, y: -ext * 0.68, d: 5 },
        { x: 0.34,  y: -ext * 0.72, d: 5 },
        { x: 0.22,  y: -ext * 0.46, d: 4 }
      ];
    }
    return [
      { x: 0.02,  y: -ext * 0.90, d: 4 },
      { x: -0.22, y: -ext * 0.66, d: 3 },
      { x: 0.24,  y: -ext * 0.68, d: 3 },
      { x: -0.14, y: -ext * 0.46, d: 3 }
    ];
  }
  const lim = allowedDepth(t);
  let list = tr.tips.filter((t) => t.d <= lim);
  if (list.length < 4) {
    const segEnds = tr.segs.filter((s) => s.d === lim || s.d === lim - 1).map((s) => ({ x: s.x2, y: s.y2, d: s.d }));
    if (segEnds.length) list = segEnds;
  }
  if (!list.length) list = tr.segs.map((s) => ({ x: s.x2, y: s.y2, d: s.d }));

  const picked = [];
  const top = list.slice().sort((a, b) => a.y - b.y)[0];
  if (top) picked.push(top);

  while (picked.length < 4 && list.length > picked.length) {
    let best = null, bestScore = -1;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      let minDist = Infinity;
      for (let j = 0; j < picked.length; j++) {
        const d = Math.hypot((p.x - picked[j].x) * 1.15, p.y - picked[j].y);
        if (d < minDist) minDist = d;
      }
      const score = minDist + Math.abs(p.x) * 0.25;
      if (score > bestScore) { bestScore = score; best = p; }
    }
    if (!best || bestScore < 0.01) break;
    picked.push(best);
  }
  while (picked.length < 4) picked.push(list[picked.length % list.length]);
  return picked;
}

export function drawOrnamentShape(g, id, r) {
  if (id === 'star') {
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, r * 2.6);
    glow.addColorStop(0, 'rgba(255,224,160,.5)'); glow.addColorStop(1, 'rgba(255,224,160,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(0, 0, r * 2.6, 0, TAU); g.fill();
    g.fillStyle = '#ffe6b4'; g.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.42;
      const ang = -Math.PI / 2 + (i / 10) * TAU;
      const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.closePath(); g.fill();
  } else if (id === 'bell') {
    g.fillStyle = '#c9963f'; g.beginPath();
    g.moveTo(-r * 0.5, r * 0.55); g.quadraticCurveTo(-r * 0.42, -r * 0.7, 0, -r * 0.72);
    g.quadraticCurveTo(r * 0.42, -r * 0.7, r * 0.5, r * 0.55); g.closePath(); g.fill();
    g.fillStyle = '#e6bd72'; g.beginPath(); g.arc(0, r * 0.66, r * 0.16, 0, TAU); g.fill();
  } else if (id === 'crane') {
    g.fillStyle = 'rgba(248,240,228,.9)'; g.beginPath();
    g.moveTo(0, -r * 0.5); g.lineTo(r * 0.85, 0); g.lineTo(0, r * 0.2); g.lineTo(-r * 0.85, 0); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath();
    g.moveTo(0, -r * 0.5); g.lineTo(r * 0.85, 0); g.lineTo(0, -r * 0.1); g.closePath(); g.fill();
  } else if (id === 'lantern') {
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, r * 3);
    glow.addColorStop(0, 'rgba(255,150,110,.28)'); glow.addColorStop(1, 'rgba(255,150,110,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(0, 0, r * 3, 0, TAU); g.fill();
    g.fillStyle = '#c0442f'; g.beginPath(); g.ellipse(0, 0, r * 0.62, r * 0.8, 0, 0, TAU); g.fill();
    g.fillStyle = '#f6cf95';
    g.fillRect(-r * 0.32, -r * 0.92, r * 0.64, r * 0.14);
    g.fillRect(-r * 0.32, r * 0.78, r * 0.64, r * 0.14);
    g.strokeStyle = 'rgba(255,214,150,.35)'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(0, 0, r * 0.6, r * 0.78, 0, 0, TAU); g.stroke();
  } else if (id === 'dream') {
    g.strokeStyle = 'rgba(246,207,149,.82)'; g.lineWidth = Math.max(1, r * 0.14);
    g.beginPath(); g.arc(0, 0, r * 0.72, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(243,232,213,.45)'; g.lineWidth = Math.max(0.6, r * 0.08);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI;
      g.beginPath(); g.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7); g.lineTo(-Math.cos(a) * r * 0.7, -Math.sin(a) * r * 0.7); g.stroke();
    }
    g.strokeStyle = 'rgba(246,207,149,.65)';
    [-0.3, 0, 0.3].forEach((dx, idx) => {
      g.beginPath(); g.moveTo(dx * r, r * 0.72); g.lineTo(dx * r, r * (1.28 + (idx === 1 ? 0.22 : 0))); g.stroke();
    });
  } else if (id === 'chime') {
    const gr = g.createRadialGradient(-r * 0.2, -r * 0.2, 0, 0, 0, r * 0.9);
    gr.addColorStop(0, 'rgba(235,248,255,.85)'); gr.addColorStop(1, 'rgba(165,205,235,.32)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(0, 0, r * 0.65, Math.PI, 0); g.lineTo(r * 0.65, r * 0.28); g.lineTo(-r * 0.65, r * 0.28); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(220,240,255,.55)'; g.lineWidth = 0.9; g.stroke();
    g.fillStyle = 'rgba(246,207,149,.78)'; g.fillRect(-r * 0.14, r * 0.38, r * 0.28, r * 0.9);
  }
}

export function drawOrnaments(g, k, sway) {
  const S = store.S, time = store.time, L = canvasState.L;
  if (!S.equipped.length) return;
  const anchors = ornamentAnchors();
  const ordered = S.equipped.slice(0, 4);
  const starIdx = ordered.indexOf('star');
  if (starIdx > 0) { ordered.splice(starIdx, 1); ordered.unshift('star'); }
  const cordLens = [0.036, 0.056, 0.048, 0.066];

  g.save();
  g.translate(L.treeBase.x, L.treeBase.y);
  g.rotate(sway);
  ordered.forEach((id, i) => {
    const a = anchors[i];
    if (!a) return;
    const ax = a.x * k, ay = a.y * k;
    const len = Math.max(9, k * cordLens[i % cordLens.length]);
    const sw = Math.sin(time * (0.85 + i * 0.14) + i * 1.9) * 0.1;
    g.save();
    g.translate(ax, ay);
    g.rotate(sw);
    g.strokeStyle = 'rgba(240,226,200,.24)'; g.lineWidth = Math.max(0.7, k * 0.0022);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, len); g.stroke();
    g.translate(0, len);
    drawOrnamentShape(g, id, Math.max(5.2, k * 0.028));
    g.restore();
  });
  g.restore();
}

export function wishFruitCoords() {
  const S = store.S, L = canvasState.L;
  if (!S || !S.wishes) return [];
  const done = S.wishes.filter((w) => w.echo === 'done').slice(0, 6);
  if (!done.length) return [];
  const tr = getTree(), k = treeScale(), lim = allowedDepth(growthT());
  const pool = tr.leaves.filter((lf) => lf.d <= lim);
  if (!pool.length) return [];
  return done.map((w, i) => {
    const lf = pool[(hashStr(w.d + w.t) + i * 17) % pool.length];
    return { x: L.treeBase.x + lf.x * k, y: L.treeBase.y + lf.y * k, w };
  });
}

export function drawWishFruits(g) {
  const list = wishFruitCoords(), time = store.time;
  if (!list.length) return;
  g.save();
  list.forEach((f, i) => {
    const pulse = 0.72 + 0.28 * Math.sin(time * 2.1 + i * 1.3);
    const gr = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, 12 * pulse);
    gr.addColorStop(0, 'rgba(255,232,165,.85)'); gr.addColorStop(0.45, 'rgba(246,196,115,.32)'); gr.addColorStop(1, 'rgba(246,196,115,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(f.x, f.y, 12 * pulse, 0, TAU); g.fill();
    g.fillStyle = '#ffe9b2'; g.beginPath(); g.arc(f.x, f.y, 3.2, 0, TAU); g.fill();
  });
  g.restore();
}

export function eventLetterPos() {
  const k = treeScale(), L = canvasState.L;
  return {
    x: L.treeBase.x + k * 0.62,
    y: L.treeBase.y - k * 0.62 + Math.sin(store.time * 1.1) * 5,
    r: Math.max(14, k * 0.075)
  };
}

export function drawFloatingLetter(g) {
  const p = eventLetterPos();
  g.save();
  g.translate(p.x, p.y);
  g.rotate(Math.sin(store.time * 0.8) * 0.12);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, p.r * 3);
  gr.addColorStop(0, 'rgba(255,225,170,.22)'); gr.addColorStop(1, 'rgba(255,225,170,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, p.r * 3, 0, TAU); g.fill();
  g.fillStyle = '#f0e3cb';
  g.beginPath(); g.roundRect(-p.r * 0.7, -p.r * 0.46, p.r * 1.4, p.r * 0.92, 2); g.fill();
  g.strokeStyle = 'rgba(150,116,84,.55)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(-p.r * 0.7, -p.r * 0.46); g.lineTo(0, p.r * 0.12); g.lineTo(p.r * 0.7, -p.r * 0.46); g.stroke();
  g.restore();
}

export function drawBranchStars(g) {
  const anchors = ornamentAnchors(), L = canvasState.L, k = treeScale(), time = store.time;
  g.save();
  g.globalCompositeOperation = 'lighter';
  anchors.forEach((a, i) => {
    const x = L.treeBase.x + a.x * k, y = L.treeBase.y + a.y * k;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.6 + i * 1.9));
    const gr = g.createRadialGradient(x, y, 0, x, y, 14 * tw + 4);
    gr.addColorStop(0, 'rgba(255,250,235,' + (0.85 * tw) + ')');
    gr.addColorStop(0.4, 'rgba(255,226,170,' + (0.35 * tw) + ')');
    gr.addColorStop(1, 'rgba(255,220,160,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 14 * tw + 4, 0, TAU); g.fill();
  });
  g.restore();
}
