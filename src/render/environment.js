import { COPY } from '../data/copy.js';
import { detectFestival } from '../data/festivals.js';
import { clamp, mulberry32, TAU } from '../core/utils.js';
import { store } from '../core/state.js';
import { canvasState } from './layout.js';
import { activeViewArtKey, activeViewSeasonMood, drawCoverImage, getArt, isDaylightView } from './artLoader.js';
import { Sound } from '../audio/sound.js';

let cityFar = [], cityNear = [], stars = [], cityLights = [];
let drops = [], flakes = [], clouds = [], streaks = [];
let petalsOut = [], bugsOut = [], leavesOut = [], mistBands = [];
let lightning = { a: 0, next: 9 };
let meteor = null;
export const fogStrokes = [];

export function buildCity() {
  const rnd = mulberry32(90210);
  const { x: gx, y: gy, w: gw, h: gh } = canvasState.L.glass;
  cityFar = []; cityNear = []; stars = []; cityLights = [];

  let x = gx - 20;
  while (x < gx + gw + 20) {
    const bw = gw * (0.05 + rnd() * 0.11);
    const bh = gh * (0.05 + rnd() * 0.12);
    cityFar.push({ x, w: bw, h: bh, roof: rnd() < 0.32 ? 'gable' : (rnd() < 0.2 ? 'spire' : 'flat'), s: rnd() });
    x += bw + gw * 0.004;
  }
  x = gx - 20;
  while (x < gx + gw + 20) {
    const bw = gw * (0.06 + rnd() * 0.12);
    const tall = rnd() < 0.15;
    const bh = gh * (tall ? 0.14 + rnd() * 0.09 : 0.028 + rnd() * 0.085);
    const b = {
      x, w: bw, h: bh,
      ww: 2 + Math.floor(rnd() * 3), wh: 2 + Math.floor(rnd() * 4),
      roof: rnd() < 0.28 ? 'gable' : (rnd() < 0.25 ? 'tank' : 'flat'),
      s: rnd()
    };
    cityNear.push(b);
    // 挑一部分窗灯做动态呼吸明灭
    const cw = b.w / (b.ww * 2 + 1), ch = b.h / (b.wh * 2 + 1);
    const horizon = gy + gh * 0.845;
    for (let i = 0; i < b.ww; i++) {
      for (let j = 0; j < b.wh; j++) {
        if ((i * 11 + j * 7 + Math.floor(b.s * 97)) % 7 === 0) {
          cityLights.push({
            x: b.x + cw * (1 + i * 2), y: horizon - b.h + ch * (0.6 + j * 2),
            w: cw * 0.85, h: ch * 0.72, ph: rnd() * TAU, spd: 0.4 + rnd() * 0.7
          });
        }
      }
    }
    x += bw + gw * 0.008;
  }
  for (let i = 0; i < 110; i++) {
    stars.push({ x: gx + rnd() * gw, y: gy + rnd() * gh * 0.72, r: rnd() * 1.3 + 0.3, a: 0.2 + rnd() * 0.7, p: rnd() * TAU, tw: 0.9 + rnd() * 1.8 });
  }
}

function skyStops(weather) {
  if (weather === 'rain') return ['#232f42', '#2d3b51', '#3a4a5f', '#4b5c72'];
  if (weather === 'snow') return ['#3a4559', '#4c5a72', '#5e6d86', '#71819a'];
  if (weather === 'stars') return ['#101a2c', '#1a263e', '#2b3852', '#3e4d68'];
  return ['#1c2740', '#28344f', '#384662', '#4b5872'];
}

export function drawWall(g) {
  const { W, H, L } = canvasState;
  const wallImg = getArt('wall');
  if (wallImg) {
    drawCoverImage(g, wallImg, 0, 0, W, H);
    // 轻微压暗四周，让中间窗台成为焦点
    const vg = g.createRadialGradient(W * 0.5, H * 0.44, W * 0.25, W * 0.5, H * 0.44, H * 0.72);
    vg.addColorStop(0, 'rgba(10,14,22,0)');
    vg.addColorStop(1, 'rgba(5,7,11,.55)');
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);
    return;
  }
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, '#171d29');
  grd.addColorStop(0.42, '#121825');
  grd.addColorStop(1, '#080b11');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);

  const sw = Math.max(28, W / 9);
  for (let x = 0; x < W + sw; x += sw) {
    const lg = g.createLinearGradient(x, 0, x + sw, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)');
    lg.addColorStop(0.5, 'rgba(255,255,255,.022)');
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg;
    g.fillRect(x, 0, sw, H);
  }

  const rnd = mulberry32(31);
  g.fillStyle = 'rgba(255,255,255,.05)';
  for (let i = 0; i < 900; i++) {
    const x = rnd() * W, y = rnd() * H, r = rnd() * 1.1;
    g.globalAlpha = 0.02 + rnd() * 0.05;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;

  const floorY = L.sillY + L.sillH * 2.2;
  const fg = g.createLinearGradient(0, floorY, 0, H);
  fg.addColorStop(0, 'rgba(6,8,12,.0)');
  fg.addColorStop(0.4, 'rgba(5,7,11,.55)');
  fg.addColorStop(1, 'rgba(3,4,7,.92)');
  g.fillStyle = fg;
  g.fillRect(0, floorY, W, H - floorY);

  // 窗户四周落到墙面的天光晕染（明媚四季景时大幅提亮暖意，消除暗室压抑感）
  const isDay = isDaylightView();
  const mood = activeViewSeasonMood();
  const wg = g.createRadialGradient(
    L.win.x + L.win.w * 0.5, L.win.y + L.win.h * 0.45, L.win.w * 0.34,
    L.win.x + L.win.w * 0.5, L.win.y + L.win.h * 0.45, L.win.w * 1.15
  );
  if (isDay) {
    const col0 = mood === 'summer' ? 'rgba(255,240,196,.24)'
      : mood === 'spring' ? 'rgba(252,232,212,.22)'
      : mood === 'autumn' ? 'rgba(250,206,154,.22)'
      : 'rgba(220,234,252,.18)';
    const col1 = mood === 'summer' ? 'rgba(240,218,168,.10)'
      : mood === 'spring' ? 'rgba(235,208,188,.08)'
      : mood === 'autumn' ? 'rgba(228,175,120,.09)'
      : 'rgba(182,205,232,.07)';
    wg.addColorStop(0, col0);
    wg.addColorStop(0.55, col1);
    wg.addColorStop(1, 'rgba(0,0,0,0)');
  } else {
    wg.addColorStop(0, 'rgba(135,165,210,.08)');
    wg.addColorStop(0.6, 'rgba(100,130,175,.03)');
    wg.addColorStop(1, 'rgba(0,0,0,0)');
  }
  g.fillStyle = wg;
  g.fillRect(0, 0, W, H);
}

export function drawSky(g) {
  const S = store.S;
  const { x, y, w, h } = canvasState.L.glass;
  const view = activeViewArtKey();
  const isDay = isDaylightView();
  const art = getArt(view);

  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();

  if (art) {
    // 使用真正的手绘水彩绘本底图 + 随日夜/天气自适应的轻柔空气染色
    drawCoverImage(g, art, x, y, w, h);
    let tint = null;
    if (isDay) {
      tint = S.weather === 'storm' ? 'rgba(16,24,42,.34)'
        : S.weather === 'rain' ? 'rgba(24,36,54,.22)'
        : S.weather === 'mist' ? 'rgba(226,236,238,.18)'
        : S.weather === 'stars' || S.weather === 'fireflies' ? 'rgba(14,24,46,.32)'
        : S.weather === 'sunbeam' ? 'rgba(255,244,205,.07)' : null;
    } else {
      tint = S.weather === 'snow' ? 'rgba(195,212,235,.16)'
        : S.weather === 'stars' ? 'rgba(10,18,36,.22)'
        : S.weather === 'storm' ? 'rgba(10,16,30,.30)'
        : S.weather === 'petal' ? 'rgba(54,32,48,.14)'
        : S.weather === 'mist' ? 'rgba(42,56,64,.20)'
        : S.weather === 'fireflies' ? 'rgba(14,28,32,.18)'
        : S.weather === 'leaves' ? 'rgba(42,28,18,.15)'
        : S.weather === 'rain' ? 'rgba(22,34,52,.18)'
        : 'rgba(16,24,42,.10)';
    }
    if (tint) {
      g.fillStyle = tint;
      g.fillRect(x, y, w, h);
    }

    // 星空/晴夜补一点细腻星点与月晕（明媚晴日天色下不叠星空）
    if (S.weather === 'stars' || (!isDay && S.weather === 'clear')) {
      const dens = S.weather === 'stars' ? 0.92 : 0.32;
      stars.forEach((s, i) => {
        if (i % 3 !== 0 && dens < 0.7) return;
        g.globalAlpha = s.a * dens;
        g.fillStyle = '#eef4ff';
        g.beginPath(); g.arc(s.x, s.y, s.r * (S.weather === 'stars' ? 1.15 : 0.85), 0, TAU); g.fill();
      });
      g.globalAlpha = 1;
      if (!isDay && S.weather === 'clear') {
        const mx = x + w * 0.74, my = y + h * 0.18;
        const mg = g.createRadialGradient(mx, my, 2, mx, my, w * 0.34);
        mg.addColorStop(0, 'rgba(235,240,255,.26)');
        mg.addColorStop(0.35, 'rgba(195,212,240,.10)');
        mg.addColorStop(1, 'rgba(195,212,240,0)');
        g.fillStyle = mg;
        g.beginPath(); g.arc(mx, my, w * 0.34, 0, TAU); g.fill();
      }
    } else if (S.weather === 'snow') {
      const fr = g.createRadialGradient(x + w * 0.5, y + h * 0.5, w * 0.28, x + w * 0.5, y + h * 0.5, h * 0.72);
      fr.addColorStop(0, 'rgba(220,234,250,0)');
      fr.addColorStop(1, 'rgba(210,228,248,.16)');
      g.fillStyle = fr;
      g.fillRect(x, y, w, h);
    }

    // 玻璃微反光与顶部窗框投影
    const vg = g.createLinearGradient(x, y, x + w * 0.6, y + h);
    vg.addColorStop(0, 'rgba(190,210,235,.09)');
    vg.addColorStop(0.4, 'rgba(190,210,235,.015)');
    vg.addColorStop(1, 'rgba(190,210,235,0)');
    g.fillStyle = vg; g.fillRect(x, y, w, h);

    const inner = g.createLinearGradient(x, y, x, y + h * 0.16);
    inner.addColorStop(0, 'rgba(0,0,0,.38)');
    inner.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = inner; g.fillRect(x, y, w, h * 0.16);
    g.restore();
    return;
  }

  const st = skyStops(S.weather);

  const sg = g.createLinearGradient(0, y, 0, y + h);
  sg.addColorStop(0, st[0]);
  sg.addColorStop(0.45, st[1]);
  sg.addColorStop(0.78, st[2]);
  sg.addColorStop(1, st[3]);
  g.fillStyle = sg;
  g.fillRect(x, y, w, h);

  if (S.weather === 'stars' || S.weather === 'clear') {
    const dens = S.weather === 'stars' ? 1 : 0.34;
    stars.forEach((s, i) => {
      if (i % 3 !== 0 && dens < 1) return;
      g.globalAlpha = s.a * dens;
      g.fillStyle = '#eaf0ff';
      g.beginPath(); g.arc(s.x, s.y, s.r, 0, TAU); g.fill();
    });
    g.globalAlpha = 1;
  }

  if (S.weather === 'stars') {
    g.save();
    g.translate(x + w * 0.5, y + h * 0.3);
    g.rotate(-0.5);
    const mg = g.createLinearGradient(0, -h * 0.12, 0, h * 0.12);
    mg.addColorStop(0, 'rgba(180,200,255,0)');
    mg.addColorStop(0.5, 'rgba(190,205,255,.09)');
    mg.addColorStop(1, 'rgba(180,200,255,0)');
    g.fillStyle = mg;
    g.fillRect(-w, -h * 0.12, w * 2, h * 0.24);
    g.restore();
  }

  if (S.weather !== 'rain' && S.weather !== 'snow') {
    const mx = x + w * 0.74, my = y + h * 0.15, mr = w * 0.075;
    const halo = g.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 6);
    halo.addColorStop(0, 'rgba(226,236,255,.20)');
    halo.addColorStop(0.35, 'rgba(200,215,255,.06)');
    halo.addColorStop(1, 'rgba(200,215,255,0)');
    g.fillStyle = halo;
    g.beginPath(); g.arc(mx, my, mr * 6, 0, TAU); g.fill();
    g.fillStyle = '#e8eefc';
    g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
    g.fillStyle = 'rgba(180,195,225,.35)';
    g.beginPath(); g.arc(mx - mr * 0.25, my - mr * 0.2, mr * 0.22, 0, TAU); g.fill();
    g.beginPath(); g.arc(mx + mr * 0.3, my + mr * 0.25, mr * 0.15, 0, TAU); g.fill();
  }

  const horizon = y + h * 0.845;
  if (view === 'city') {
    const glow = g.createRadialGradient(x + w * 0.5, horizon, 0, x + w * 0.5, horizon, w * 0.9);
    glow.addColorStop(0, 'rgba(255,196,130,.18)');
    glow.addColorStop(0.45, 'rgba(140,170,215,.07)');
    glow.addColorStop(1, 'rgba(120,160,210,0)');
    g.fillStyle = glow;
    g.fillRect(x, horizon - h * 0.34, w, h * 0.5);

    g.filter = 'blur(2px)';
    g.fillStyle = 'rgba(40,52,72,.92)';
    cityFar.forEach((b) => {
      g.fillRect(b.x, horizon - b.h, b.w, b.h + h * 0.4);
      if (b.roof === 'gable') {
        g.beginPath(); g.moveTo(b.x - 1, horizon - b.h); g.lineTo(b.x + b.w * 0.5, horizon - b.h - 9); g.lineTo(b.x + b.w + 1, horizon - b.h); g.closePath(); g.fill();
      } else if (b.roof === 'spire') {
        g.fillRect(b.x + b.w * 0.48, horizon - b.h - 14, 1.4, 14);
      }
    });
    g.filter = 'none';

    cityNear.forEach((b) => {
      const bg = g.createLinearGradient(0, horizon - b.h, 0, horizon + h * 0.05);
      bg.addColorStop(0, 'rgba(30,39,56,.97)');
      bg.addColorStop(1, 'rgba(12,17,26,1)');
      g.fillStyle = bg;
      g.fillRect(b.x, horizon - b.h, b.w, b.h + h * 0.4);
      if (b.roof === 'gable') {
        g.beginPath(); g.moveTo(b.x - 1, horizon - b.h); g.lineTo(b.x + b.w * 0.5, horizon - b.h - 8); g.lineTo(b.x + b.w + 1, horizon - b.h); g.closePath(); g.fill();
      } else if (b.roof === 'tank') {
        g.fillRect(b.x + b.w * 0.25, horizon - b.h - 6, b.w * 0.28, 6);
        g.fillRect(b.x + b.w * 0.65, horizon - b.h - 11, 1.2, 11);
      }
    });

    cityNear.forEach((b) => {
      const cw = b.w / (b.ww * 2 + 1);
      const ch = b.h / (b.wh * 2 + 1);
      for (let i = 0; i < b.ww; i++) {
        for (let j = 0; j < b.wh; j++) {
          if ((i * 7 + j * 13 + Math.floor(b.s * 100)) % 5 < 2) continue;
          g.globalAlpha = 0.16 + ((i + j + b.s * 5) % 3) * 0.1;
          g.fillStyle = '#ffcf8f';
          g.fillRect(b.x + cw * (1 + i * 2), horizon - b.h + ch * (0.6 + j * 2), cw * 0.85, ch * 0.72);
        }
      }
    });
    g.globalAlpha = 1;
  } else if (view === 'lighthouse') {
    const seaY = y + h * 0.72;
    // 远岸山岬剪影
    g.fillStyle = 'rgba(24,36,54,.82)';
    g.beginPath();
    g.moveTo(x, seaY + 2);
    g.quadraticCurveTo(x + w * 0.24, seaY - 22, x + w * 0.52, seaY + 2);
    g.closePath(); g.fill();

    const sg2 = g.createLinearGradient(0, seaY, 0, y + h);
    sg2.addColorStop(0, '#1c2b40');
    sg2.addColorStop(0.55, '#121d2d');
    sg2.addColorStop(1, '#09101a');
    g.fillStyle = sg2;
    g.fillRect(x, seaY, w, y + h - seaY);
    // 海雾层
    const mist = g.createLinearGradient(0, seaY - 18, 0, seaY + 18);
    mist.addColorStop(0, 'rgba(180,205,235,0)');
    mist.addColorStop(0.5, 'rgba(180,205,235,.09)');
    mist.addColorStop(1, 'rgba(180,205,235,0)');
    g.fillStyle = mist;
    g.fillRect(x, seaY - 18, w, 36);

    g.fillStyle = '#101826';
    g.beginPath();
    g.moveTo(x + w * 0.6, seaY + 8);
    g.quadraticCurveTo(x + w * 0.77, seaY - 16, x + w * 0.96, seaY + 8);
    g.closePath(); g.fill();
    const lx = x + w * 0.78, ly = seaY - 8;
    g.fillStyle = '#1d2738';
    g.beginPath();
    g.moveTo(lx - 7.5, ly); g.lineTo(lx - 4.2, ly - 39); g.lineTo(lx + 4.2, ly - 39); g.lineTo(lx + 7.5, ly);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(235,238,244,.22)';
    g.fillRect(lx - 5.5, ly - 24, 11, 5);
    g.fillStyle = '#ffeab8';
    g.beginPath(); g.arc(lx, ly - 42, 3.8, 0, TAU); g.fill();
  } else if (view === 'forest') {
    g.fillStyle = 'rgba(28,38,54,.92)';
    g.beginPath();
    g.moveTo(x, y + h);
    g.lineTo(x, horizon - h * 0.14);
    g.quadraticCurveTo(x + w * 0.28, horizon - h * 0.29, x + w * 0.56, horizon - h * 0.12);
    g.quadraticCurveTo(x + w * 0.8, horizon - h * 0.25, x + w, horizon - h * 0.1);
    g.lineTo(x + w, y + h); g.closePath(); g.fill();
    // 远山冷蓝月光雪脊线
    g.strokeStyle = 'rgba(210,228,252,.22)'; g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, horizon - h * 0.14);
    g.quadraticCurveTo(x + w * 0.28, horizon - h * 0.29, x + w * 0.56, horizon - h * 0.12);
    g.quadraticCurveTo(x + w * 0.8, horizon - h * 0.25, x + w, horizon - h * 0.1);
    g.stroke();

    // 近景覆雪松林
    for (let px = x - 8; px < x + w + 12; px += 14) {
      const ph = 24 + ((px * 17) % 28);
      g.fillStyle = '#121a28';
      g.beginPath();
      g.moveTo(px, horizon + 24); g.lineTo(px + 8, horizon - ph); g.lineTo(px + 16, horizon + 24);
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(220,235,252,.24)';
      g.beginPath();
      g.moveTo(px + 4.5, horizon - ph + 9); g.lineTo(px + 8, horizon - ph); g.lineTo(px + 11.5, horizon - ph + 9);
      g.closePath(); g.fill();
    }
    // 山腰暖灯与光晕
    const cx = x + w * 0.26, cy = horizon - 8;
    const cg = g.createRadialGradient(cx + 2, cy, 1, cx + 2, cy, 22);
    cg.addColorStop(0, 'rgba(255,214,140,.42)'); cg.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = cg; g.beginPath(); g.arc(cx + 2, cy, 22, 0, TAU); g.fill();
    g.fillStyle = '#ffe0a2';
    g.fillRect(cx, cy - 2, 4.5, 4.5);
  } else if (view === 'train') {
    g.fillStyle = '#121926';
    g.fillRect(x, horizon - 4, w, y + h - horizon + 10);
  }

  const haze = g.createLinearGradient(0, horizon - h * 0.26, 0, horizon + h * 0.04);
  haze.addColorStop(0, 'rgba(150,175,215,0)');
  haze.addColorStop(0.6, 'rgba(180,196,225,.05)');
  haze.addColorStop(1, 'rgba(210,220,240,.10)');
  g.fillStyle = haze;
  g.fillRect(x, horizon - h * 0.26, w, h * 0.3);

  const bRnd = mulberry32(4173);
  for (let i = 0; i < 14; i++) {
    const bx = x + bRnd() * w;
    const by = y + h * (0.48 + bRnd() * 0.44);
    const br = 6 + bRnd() * 16;
    const warm = bRnd() > 0.35;
    const bg2 = g.createRadialGradient(bx, by, 0, bx, by, br);
    bg2.addColorStop(0, warm ? 'rgba(255,214,150,.11)' : 'rgba(175,205,245,.08)');
    bg2.addColorStop(0.65, warm ? 'rgba(255,196,120,.04)' : 'rgba(160,190,235,.03)');
    bg2.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = bg2;
    g.beginPath(); g.arc(bx, by, br, 0, TAU); g.fill();
  }

  const vg = g.createLinearGradient(x, y, x + w * 0.6, y + h);
  vg.addColorStop(0, 'rgba(160,185,220,.10)');
  vg.addColorStop(0.35, 'rgba(160,185,220,.02)');
  vg.addColorStop(1, 'rgba(160,185,220,0)');
  g.fillStyle = vg;
  g.fillRect(x, y, w, h);

  const inner = g.createLinearGradient(x, y, x, y + h * 0.18);
  inner.addColorStop(0, 'rgba(0,0,0,.4)');
  inner.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = inner; g.fillRect(x, y, w, h * 0.18);
  g.restore();
}

export function drawLiveView(g) {
  const S = store.S;
  const view = activeViewArtKey();
  const isDay = isDaylightView();
  const { x, y, w, h } = canvasState.L.glass;
  const time = store.time;
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();

  // 星空/晴夜：呼吸闪烁的星芒 + 偶尔划过的轻流星（明媚晴日时不叠加星光）
  if (S.weather === 'stars' || (!isDay && S.weather === 'clear')) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < stars.length; i += 4) {
      const s = stars[i];
      const tw = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(time * s.tw + s.p), 2);
      g.globalAlpha = s.a * tw * (S.weather === 'stars' ? 0.85 : 0.4);
      g.fillStyle = '#f2f7ff';
      g.beginPath(); g.arc(s.x, s.y, s.r * 1.15, 0, TAU); g.fill();
    }
    if (!meteor && Math.random() < (S.weather === 'stars' ? 0.0025 : 0.0008)) {
      meteor = { x: x + w * (0.25 + Math.random() * 0.65), y: y + h * (0.06 + Math.random() * 0.25), life: 0, max: 0.75 };
    }
    if (meteor) {
      meteor.life += 0.016;
      const t = meteor.life / meteor.max;
      if (t >= 1) meteor = null;
      else {
        const mx = meteor.x - t * w * 0.34, my = meteor.y + t * h * 0.16;
        const al = Math.sin(t * Math.PI) * 0.65;
        const mg = g.createLinearGradient(mx, my, mx + 36, my - 16);
        mg.addColorStop(0, 'rgba(240,248,255,' + al + ')');
        mg.addColorStop(1, 'rgba(240,248,255,0)');
        g.strokeStyle = mg; g.lineWidth = 1.4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + 36, my - 16); g.stroke();
      }
    }
    g.restore();
  }

  // 当已加载真实手绘水彩背景图时，不再叠画错位的程序矩形/建筑，只保留柔和的空气动效
  if (getArt(view)) {
    if (view === 'train') {
      const horizon = y + h * 0.845;
      const lampX = x + w - ((time * 95) % (w * 2.4)) + 30;
      const gr = g.createRadialGradient(lampX, horizon - 20, 1, lampX, horizon - 20, 34);
      gr.addColorStop(0, 'rgba(255,214,148,.22)'); gr.addColorStop(1, 'rgba(255,214,148,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(lampX, horizon - 20, 34, 0, TAU); g.fill();
    }
    g.restore();
    return;
  }

  if (view === 'city') {
    // 远处轻轻呼吸明灭的万家灯火
    cityLights.forEach((lt) => {
      const a = 0.12 + 0.38 * Math.max(0, Math.sin(time * lt.spd + lt.ph));
      g.fillStyle = 'rgba(255,214,148,' + a + ')';
      g.fillRect(lt.x, lt.y, lt.w, lt.h);
    });
  } else if (view === 'lighthouse') {
    const seaY = y + h * 0.72;
    const lx = x + w * 0.78, ly = seaY - 50;
    const ang = Math.PI + Math.sin(time * 0.55) * 0.42;
    const len = w * 1.12;
    const lg = g.createRadialGradient(lx, ly, 2, lx, ly, len);
    lg.addColorStop(0, 'rgba(255,232,170,.3)');
    lg.addColorStop(0.5, 'rgba(255,220,150,.09)');
    lg.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(lx + Math.cos(ang - 0.1) * len, ly + Math.sin(ang - 0.1) * len);
    g.lineTo(lx + Math.cos(ang + 0.1) * len, ly + Math.sin(ang + 0.1) * len);
    g.closePath(); g.fill();
    // 随波摇曳的月光碎银倒影 + 灯塔暖波
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const wy = seaY + 7 + i * 9.5;
      const ox = Math.sin(time * 1.1 + i * 1.6) * (6 + i * 0.8);
      const ww = 22 - i * 1.1;
      g.strokeStyle = i % 2 ? 'rgba(220,235,255,.14)' : 'rgba(255,225,175,.14)';
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x + w * 0.74 - ww + ox, wy); g.lineTo(x + w * 0.74 + ww + ox, wy); g.stroke();
    }
  } else if (view === 'forest') {
    // 山腰小屋缓慢上升的细缕炊烟
    const horizon = y + h * 0.845;
    const cx = x + w * 0.265, cy = horizon - 12;
    g.strokeStyle = 'rgba(225,235,248,.16)';
    g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const ph = (time * 0.25 + i * 0.5) % 1;
      g.globalAlpha = Math.sin(ph * Math.PI) * 0.28;
      g.beginPath();
      g.moveTo(cx, cy - ph * 10);
      g.quadraticCurveTo(cx + 5 + Math.sin(time + i) * 3, cy - 16 - ph * 16, cx + 2, cy - 30 - ph * 20);
      g.stroke();
    }
    g.globalAlpha = 1;
  } else if (view === 'train') {
    const horizon = y + h * 0.845;
    // 1) 远山慢速视差
    g.fillStyle = 'rgba(26,35,50,.85)';
    const offFar = (time * 12) % (w * 0.9);
    for (let k = -1; k <= 2; k++) {
      const bx = x + k * w * 0.9 - offFar;
      g.beginPath();
      g.moveTo(bx, horizon + 6);
      g.quadraticCurveTo(bx + w * 0.45, horizon - h * 0.16, bx + w * 0.9, horizon + 6);
      g.closePath(); g.fill();
    }
    // 2) 中景树影
    g.fillStyle = '#0e1522';
    for (let i = 0; i < 9; i++) {
      const px = x + w - ((time * 48 + i * (w * 0.22)) % (w + 90)) + 40;
      const ph = 30 + (i % 3) * 14;
      g.beginPath(); g.moveTo(px - 14, horizon + 12); g.lineTo(px, horizon - ph); g.lineTo(px + 14, horizon + 12); g.closePath(); g.fill();
    }
    // 3) 近景掠过的电线杆与暖黄站台灯
    const poleX = x + w - ((time * 135) % (w * 1.9)) + 24;
    g.strokeStyle = 'rgba(18,24,36,.85)'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(poleX, y); g.lineTo(poleX, horizon + 20); g.stroke();
    const lampX = x + w - ((time * 95) % (w * 2.1)) + 30;
    const gr = g.createRadialGradient(lampX, horizon - 26, 1, lampX, horizon - 26, 28);
    gr.addColorStop(0, 'rgba(255,220,150,.48)'); gr.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(lampX, horizon - 26, 28, 0, TAU); g.fill();
  }
  g.restore();
}

export function makeWeatherParticles() {
  const g = canvasState.L.glass;
  const rnd = mulberry32(1234);
  drops = []; flakes = []; clouds = []; streaks = [];
  petalsOut = []; bugsOut = []; leavesOut = []; mistBands = [];
  for (let i = 0; i < 150; i++) {
    const z = 0.35 + rnd() * 0.65;
    drops.push({ x: g.x + rnd() * g.w, y: g.y + rnd() * g.h, z, len: (7 + rnd() * 16) * z, spd: (330 + rnd() * 260) * z });
  }
  for (let i = 0; i < 34; i++) {
    petalsOut.push({
      x: g.x + rnd() * g.w, y: g.y + rnd() * g.h,
      r: 2.8 + rnd() * 3.4, spd: 22 + rnd() * 26, vx: -18 - rnd() * 24,
      ph: rnd() * TAU, rot: rnd() * TAU, vr: (rnd() - 0.5) * 2.4,
      c: i % 3 === 0 ? '#f8dce4' : (i % 3 === 1 ? '#f2c1cf' : '#e8a8bc'),
      a: 0.45 + rnd() * 0.38
    });
  }
  for (let i = 0; i < 22; i++) {
    bugsOut.push({
      x: g.x + g.w * (0.08 + rnd() * 0.84), y: g.y + g.h * (0.34 + rnd() * 0.58),
      vx: (rnd() - 0.5) * 14, vy: (rnd() - 0.5) * 10,
      ph: rnd() * TAU, spd: 1.2 + rnd() * 1.8, r: 1.8 + rnd() * 2.2
    });
  }
  for (let i = 0; i < 26; i++) {
    leavesOut.push({
      x: g.x + rnd() * g.w, y: g.y + rnd() * g.h,
      r: 3.8 + rnd() * 4.2, spd: 34 + rnd() * 36, vx: -30 - rnd() * 38,
      ph: rnd() * TAU, rot: rnd() * TAU, vr: (rnd() - 0.5) * 3.2,
      c: ['#d4883e', '#c66832', '#dfaa49', '#b5522c'][i % 4],
      a: 0.52 + rnd() * 0.34
    });
  }
  for (let i = 0; i < 6; i++) {
    mistBands.push({
      x: g.x + rnd() * g.w, y: g.y + g.h * (0.42 + i * 0.1),
      w: g.w * (0.55 + rnd() * 0.45), h: g.h * (0.11 + rnd() * 0.08),
      spd: (4 + rnd() * 7) * (i % 2 ? 1 : -1), a: 0.08 + rnd() * 0.06
    });
  }
  for (let i = 0; i < 74; i++) {
    // 三层景深雪花：0 远景细雪 / 1 中景柔光雪团 / 2 近景六角结晶
    const tier = i < 34 ? 0 : (i < 62 ? 1 : 2);
    flakes.push({
      x: g.x + rnd() * g.w,
      y: g.y + rnd() * g.h,
      tier,
      r: tier === 0 ? (0.8 + rnd() * 1.0) : (tier === 1 ? (2.2 + rnd() * 2.6) : (3.6 + rnd() * 2.4)),
      spd: tier === 0 ? (12 + rnd() * 16) : (tier === 1 ? (22 + rnd() * 24) : (34 + rnd() * 24)),
      ph: rnd() * TAU,
      sw: tier === 0 ? (4 + rnd() * 8) : (10 + rnd() * 16),
      rot: rnd() * TAU,
      vr: (rnd() - 0.5) * 1.1
    });
  }
  for (let i = 0; i < 5; i++) {
    clouds.push({ x: g.x + rnd() * g.w, y: g.y + g.h * (0.12 + rnd() * 0.4), w: g.w * (0.3 + rnd() * 0.4), spd: 2 + rnd() * 5, a: 0.05 + rnd() * 0.05 });
  }
  for (let i = 0; i < 14; i++) {
    streaks.push({ x: g.x + rnd() * g.w, y: g.y + rnd() * g.h, len: 16 + rnd() * 44, spd: 6 + rnd() * 22, a: 0.04 + rnd() * 0.07 });
  }
}

export function drawWeather(g, dt) {
  const gl = canvasState.L.glass;
  if (!gl) return;
  const S = store.S, time = store.time;
  g.save();
  g.beginPath(); g.rect(gl.x, gl.y, gl.w, gl.h); g.clip();

  clouds.forEach((c) => {
    c.x -= c.spd * dt;
    if (c.x + c.w < gl.x) c.x = gl.x + gl.w + c.w * 0.2;
    const cg = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.w * 0.6);
    cg.addColorStop(0, 'rgba(180,196,220,' + c.a + ')');
    cg.addColorStop(1, 'rgba(180,196,220,0)');
    g.fillStyle = cg;
    g.beginPath(); g.ellipse(c.x, c.y, c.w * 0.6, c.w * 0.22, 0, 0, TAU); g.fill();
  });

  if (S.weather === 'rain' || S.weather === 'storm') {
    const isStorm = S.weather === 'storm';
    const spdMul = isStorm ? 1.38 : 1;
    const slant = isStorm ? 0.2 : 0.11;
    g.lineCap = 'round';
    drops.forEach((d) => {
      d.y += d.spd * spdMul * dt;
      d.x -= d.spd * slant * dt;
      if (d.y > gl.y + gl.h + 20) { d.y = gl.y - 20; d.x = gl.x + Math.random() * gl.w; }
      if (d.x < gl.x - 10) d.x = gl.x + gl.w + 8;
      g.strokeStyle = 'rgba(205,222,244,' + ((0.06 + d.z * 0.16) * (isStorm ? 1.25 : 1)) + ')';
      g.lineWidth = (0.6 + d.z * 0.9) * (isStorm ? 1.1 : 1);
      g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(d.x - d.len * (isStorm ? 0.25 : 0.16), d.y + d.len * (isStorm ? 1.15 : 1)); g.stroke();
    });
    const mg = g.createLinearGradient(0, gl.y + gl.h * 0.72, 0, gl.y + gl.h);
    mg.addColorStop(0, 'rgba(190,206,228,0)');
    mg.addColorStop(1, isStorm ? 'rgba(180,200,226,.15)' : 'rgba(190,206,228,.10)');
    g.fillStyle = mg;
    g.fillRect(gl.x, gl.y + gl.h * 0.72, gl.w, gl.h * 0.28);

    streaks.forEach((s) => {
      s.y += s.spd * (isStorm ? 1.45 : 1) * dt;
      if (s.y > gl.y + gl.h) { s.y = gl.y - s.len; s.x = gl.x + Math.random() * gl.w; }
      g.strokeStyle = 'rgba(226,238,252,' + (s.a * (isStorm ? 1.35 : 1)) + ')';
      g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x, s.y + s.len); g.stroke();
      g.fillStyle = 'rgba(230,240,255,' + (s.a * 1.6) + ')';
      g.beginPath(); g.arc(s.x, s.y + s.len, 1.5, 0, TAU); g.fill();
    });

    // 夏夜远雷：偶发柔和云层片状远闪 + 低频闷雷
    if (isStorm) {
      lightning.next -= dt;
      if (lightning.next <= 0) {
        lightning.a = 1;
        lightning.next = 11 + Math.random() * 12;
        setTimeout(() => Sound.thunder(), 550);
      }
      if (lightning.a > 0.01) {
        lightning.a = Math.max(0, lightning.a - dt * 2.2);
        const pulse = lightning.a > 0.65 ? (lightning.a - 0.4) : (lightning.a * 0.55);
        const lg = g.createRadialGradient(gl.x + gl.w * 0.68, gl.y + gl.h * 0.14, 10, gl.x + gl.w * 0.5, gl.y + gl.h * 0.2, gl.w * 0.9);
        lg.addColorStop(0, 'rgba(222,235,255,' + (0.38 * pulse) + ')');
        lg.addColorStop(0.55, 'rgba(175,198,238,' + (0.16 * pulse) + ')');
        lg.addColorStop(1, 'rgba(150,175,220,0)');
        g.fillStyle = lg;
        g.fillRect(gl.x, gl.y, gl.w, gl.h * 0.7);
      }
    }
  }

  // 盛夏/春日晴阳：暖金浮尘与斜射日光光晕
  if (S.weather === 'sunbeam') {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const sg = g.createRadialGradient(gl.x + gl.w * 0.78, gl.y + gl.h * 0.12, 4, gl.x + gl.w * 0.72, gl.y + gl.h * 0.18, gl.w * 0.68);
    sg.addColorStop(0, 'rgba(255,248,214,.28)');
    sg.addColorStop(0.45, 'rgba(255,232,168,.10)');
    sg.addColorStop(1, 'rgba(255,220,140,0)');
    g.fillStyle = sg;
    g.fillRect(gl.x, gl.y, gl.w, gl.h);
    bugsOut.forEach((b, i) => {
      if (i % 2 !== 0) return;
      b.ph += dt * 0.9;
      b.x += Math.sin(b.ph * 0.6) * 6 * dt;
      b.y -= 5 * dt;
      if (b.y < gl.y + 8) b.y = gl.y + gl.h - 10;
      const a = 0.22 + 0.32 * (0.5 + 0.5 * Math.sin(b.ph * 1.4));
      g.fillStyle = 'rgba(255,248,216,' + a + ')';
      g.beginPath(); g.arc(b.x, b.y, 1.3 + (i % 3) * 0.6, 0, TAU); g.fill();
    });
    g.restore();
  }

  // 春风落英：窗外斜飘的淡粉水彩花瓣
  if (S.weather === 'petal') {
    petalsOut.forEach((p) => {
      p.ph += dt * 1.8;
      p.x += (p.vx + Math.sin(p.ph) * 18) * dt;
      p.y += p.spd * dt;
      p.rot += p.vr * dt;
      if (p.y > gl.y + gl.h + 12) { p.y = gl.y - 10; p.x = gl.x + Math.random() * (gl.w + 40); }
      if (p.x < gl.x - 16) p.x = gl.x + gl.w + 12;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.globalAlpha = p.a;
      g.fillStyle = p.c;
      g.beginPath();
      g.moveTo(-p.r, 0);
      g.quadraticCurveTo(0, -p.r * 0.72, p.r, -p.r * 0.12);
      g.quadraticCurveTo(p.r * 0.65, 0, p.r, p.r * 0.12);
      g.quadraticCurveTo(0, p.r * 0.72, -p.r, 0);
      g.closePath();
      g.fill();
      g.restore();
    });
  }

  // 春夜轻雾：低空缓慢流动的乳白水雾带 + 极轻毛毛细雨
  if (S.weather === 'mist') {
    mistBands.forEach((m) => {
      m.x += m.spd * dt;
      if (m.x - m.w * 0.5 > gl.x + gl.w) m.x = gl.x - m.w * 0.4;
      if (m.x + m.w * 0.5 < gl.x) m.x = gl.x + gl.w + m.w * 0.4;
      const mg = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.w * 0.58);
      mg.addColorStop(0, 'rgba(218,230,236,' + m.a + ')');
      mg.addColorStop(1, 'rgba(218,230,236,0)');
      g.fillStyle = mg;
      g.beginPath(); g.ellipse(m.x, m.y, m.w * 0.58, m.h, 0, 0, TAU); g.fill();
    });
    g.lineCap = 'round';
    for (let i = 0; i < Math.min(48, drops.length); i++) {
      const d = drops[i];
      d.y += d.spd * 0.52 * dt;
      d.x -= d.spd * 0.04 * dt;
      if (d.y > gl.y + gl.h + 10) { d.y = gl.y - 10; d.x = gl.x + Math.random() * gl.w; }
      g.strokeStyle = 'rgba(210,226,238,' + (0.04 + d.z * 0.08) + ')';
      g.lineWidth = 0.65;
      g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(d.x - 1, d.y + d.len * 0.65); g.stroke();
    }
  }

  // 夏夜萤火：窗外树影草丛间缓缓呼吸闪烁的暖绿金萤火虫
  if (S.weather === 'fireflies') {
    g.save();
    g.globalCompositeOperation = 'lighter';
    bugsOut.forEach((b) => {
      b.ph += dt * b.spd;
      b.x += (b.vx + Math.sin(b.ph * 0.7) * 14) * dt;
      b.y += (b.vy + Math.cos(b.ph * 0.55) * 10) * dt;
      if (b.x < gl.x + 8) { b.x = gl.x + 8; b.vx = Math.abs(b.vx); }
      if (b.x > gl.x + gl.w - 8) { b.x = gl.x + gl.w - 8; b.vx = -Math.abs(b.vx); }
      if (b.y < gl.y + gl.h * 0.25) { b.y = gl.y + gl.h * 0.25; b.vy = Math.abs(b.vy); }
      if (b.y > gl.y + gl.h - 14) { b.y = gl.y + gl.h - 14; b.vy = -Math.abs(b.vy); }
      const glow = Math.pow(0.5 + 0.5 * Math.sin(b.ph), 2);
      const rad = b.r * (3.2 + glow * 2.5);
      const fg = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, rad);
      fg.addColorStop(0, 'rgba(240,255,180,' + (0.18 + glow * 0.72) + ')');
      fg.addColorStop(0.45, 'rgba(198,242,126,' + (0.08 + glow * 0.34) + ')');
      fg.addColorStop(1, 'rgba(180,235,110,0)');
      g.fillStyle = fg;
      g.beginPath(); g.arc(b.x, b.y, rad, 0, TAU); g.fill();
    });
    g.restore();
  }

  // 秋风落叶：窗外随秋风翻滚掠过的枫红与金黄落叶
  if (S.weather === 'leaves') {
    leavesOut.forEach((lf) => {
      lf.ph += dt * 2.1;
      lf.x += (lf.vx + Math.sin(lf.ph) * 26) * dt;
      lf.y += lf.spd * dt;
      lf.rot += lf.vr * dt;
      if (lf.y > gl.y + gl.h + 14) { lf.y = gl.y - 12; lf.x = gl.x + Math.random() * (gl.w + 60); }
      if (lf.x < gl.x - 18) lf.x = gl.x + gl.w + 14;
      g.save();
      g.translate(lf.x, lf.y);
      g.rotate(lf.rot);
      g.globalAlpha = lf.a;
      g.fillStyle = lf.c;
      g.beginPath();
      g.moveTo(-lf.r, 0);
      g.quadraticCurveTo(0, -lf.r * 0.72, lf.r, 0);
      g.quadraticCurveTo(0, lf.r * 0.72, -lf.r, 0);
      g.closePath();
      g.fill();
      g.restore();
    });
  }

  if (S.weather === 'snow') {
    // 窗角凝结的一层极淡冷蓝薄霜
    const frost = g.createRadialGradient(gl.x + gl.w * 0.5, gl.y + gl.h * 0.48, gl.w * 0.34, gl.x + gl.w * 0.5, gl.y + gl.h * 0.5, gl.h * 0.68);
    frost.addColorStop(0, 'rgba(215,232,252,0)');
    frost.addColorStop(0.75, 'rgba(215,232,252,.04)');
    frost.addColorStop(1, 'rgba(225,238,255,.16)');
    g.fillStyle = frost;
    g.fillRect(gl.x, gl.y, gl.w, gl.h);

    // 三层景深雪花（远景细雪 + 中景柔光羽化雪团 + 近景六角冰晶）
    flakes.forEach((f) => {
      f.y += f.spd * dt;
      f.x += Math.sin(time * 0.65 + f.ph) * f.sw * dt;
      f.rot += f.vr * dt;
      if (f.y > gl.y + gl.h + 10) { f.y = gl.y - 10; f.x = gl.x + Math.random() * gl.w; }
      if (f.tier === 0) {
        g.fillStyle = 'rgba(225,238,255,.32)';
        g.beginPath(); g.arc(f.x, f.y, f.r, 0, TAU); g.fill();
      } else if (f.tier === 1) {
        const sg = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
        sg.addColorStop(0, 'rgba(245,250,255,.68)');
        sg.addColorStop(0.5, 'rgba(226,240,255,.28)');
        sg.addColorStop(1, 'rgba(220,235,255,0)');
        g.fillStyle = sg;
        g.beginPath(); g.arc(f.x, f.y, f.r, 0, TAU); g.fill();
      } else {
        // 柔和旋转六角雪花结晶
        g.save();
        g.translate(f.x, f.y);
        g.rotate(f.rot);
        const halo = g.createRadialGradient(0, 0, 0, 0, 0, f.r * 1.45);
        halo.addColorStop(0, 'rgba(242,249,255,.42)');
        halo.addColorStop(1, 'rgba(220,236,255,0)');
        g.fillStyle = halo;
        g.beginPath(); g.arc(0, 0, f.r * 1.45, 0, TAU); g.fill();

        g.strokeStyle = 'rgba(242,249,255,.78)';
        g.lineWidth = 0.85; g.lineCap = 'round';
        for (let b = 0; b < 6; b++) {
          const a = (b / 6) * TAU;
          const bx = Math.cos(a) * f.r, by = Math.sin(a) * f.r;
          g.beginPath(); g.moveTo(0, 0); g.lineTo(bx, by); g.stroke();
          // 小分叉
          const mx = bx * 0.62, my = by * 0.62, arm = f.r * 0.3;
          g.beginPath();
          g.moveTo(mx, my); g.lineTo(mx + Math.cos(a + 0.65) * arm, my + Math.sin(a + 0.65) * arm);
          g.moveTo(mx, my); g.lineTo(mx + Math.cos(a - 0.65) * arm, my + Math.sin(a - 0.65) * arm);
          g.stroke();
        }
        g.restore();
      }
    });

    // 窗台柔和渐变雪丘 + 左侧烛光暖橘微反光
    const snowG = g.createLinearGradient(gl.x, gl.y + gl.h - 9, gl.x + gl.w, gl.y + gl.h);
    snowG.addColorStop(0, 'rgba(255,236,214,.62)');
    snowG.addColorStop(0.32, 'rgba(232,242,254,.62)');
    snowG.addColorStop(1, 'rgba(202,220,242,.52)');
    g.fillStyle = snowG;
    g.beginPath();
    g.moveTo(gl.x, gl.y + gl.h);
    for (let x = gl.x; x <= gl.x + gl.w; x += 10) {
      const hh = 3.2 + Math.sin(x * 0.24) * 1.9 + Math.sin(x * 0.08) * 2.5;
      g.lineTo(x, gl.y + gl.h - hh);
    }
    g.lineTo(gl.x + gl.w, gl.y + gl.h);
    g.closePath(); g.fill();
  }
  g.restore();
}

export function drawRainbow(g) {
  if (store.S.event !== 'rainbow' || store.S.eventDone) return;
  const gl = canvasState.L.glass;
  g.save();
  g.beginPath(); g.rect(gl.x, gl.y, gl.w, gl.h); g.clip();
  g.filter = 'blur(2.5px)';
  const cx = gl.x + gl.w * 0.42, cy = gl.y + gl.h * 1.12;
  const R = gl.w * 0.82;
  const cols = ['rgba(230,120,110,.18)', 'rgba(238,178,110,.17)', 'rgba(240,226,140,.15)', 'rgba(140,205,150,.15)', 'rgba(130,180,225,.16)', 'rgba(160,150,220,.14)'];
  cols.forEach((c, i) => {
    g.strokeStyle = c;
    g.lineWidth = gl.w * 0.035;
    g.beginPath();
    g.arc(cx, cy, R - i * gl.w * 0.033, Math.PI * 1.03, Math.PI * 1.97);
    g.stroke();
  });
  g.filter = 'none';
  g.restore();
}

export function drawFogStrokes(g, dt) {
  if (!fogStrokes.length) return;
  const gl = canvasState.L.glass;
  g.save();
  g.beginPath(); g.rect(gl.x, gl.y, gl.w, gl.h); g.clip();
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = fogStrokes.length - 1; i >= 0; i--) {
    const st = fogStrokes[i];
    st.age += dt;
    if (st.age > 11) { fogStrokes.splice(i, 1); continue; }
    const a = clamp(1 - st.age / 11, 0, 1) * 0.28;
    g.strokeStyle = 'rgba(235,244,255,' + a + ')';
    g.lineWidth = 4.5;
    g.beginPath();
    st.pts.forEach((p, idx) => { idx ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); });
    g.stroke();
  }
  g.restore();
}

export function drawWindowRays(g) {
  const L = canvasState.L, gl = L.glass, S = store.S;
  const isDay = isDaylightView();
  const mood = activeViewSeasonMood();
  g.save();
  g.globalCompositeOperation = 'lighter';
  const alpha = isDay
    ? (S && S.weather === 'sunbeam' ? 0.14 : S && (S.weather === 'rain' || S.weather === 'storm') ? 0.03 : 0.095)
    : ((S && (S.weather === 'stars' || S.weather === 'clear')) ? 0.055 : 0.032);
  const rgb = isDay
    ? (mood === 'summer' ? '255,242,196' : mood === 'autumn' ? '255,214,158' : mood === 'spring' ? '255,240,214' : '228,240,255')
    : '210,226,255';
  const rg = g.createLinearGradient(gl.x + gl.w * 0.85, gl.y, gl.x + gl.w * 0.12, L.sillY + L.sillH * 2.5);
  rg.addColorStop(0, 'rgba(' + rgb + ',' + alpha + ')');
  rg.addColorStop(0.55, 'rgba(' + rgb + ',' + (alpha * 0.45) + ')');
  rg.addColorStop(1, 'rgba(' + rgb + ',0)');
  g.fillStyle = rg;
  g.beginPath();
  g.moveTo(gl.x + gl.w * 0.42, gl.y);
  g.lineTo(gl.x + gl.w, gl.y);
  g.lineTo(gl.x + gl.w * 0.55, L.sillY + L.sillH * 2.6);
  g.lineTo(gl.x - gl.w * 0.06, L.sillY + L.sillH * 2.2);
  g.closePath();
  g.fill();
  g.restore();
}

export function drawCurtains(g) {
  const L = canvasState.L, time = store.time;
  const isDay = isDaylightView();
  const { x, y, w, h } = L.win;
  const cw = Math.max(20, w * 0.11);
  const ch = h + L.sillH * 2.8;
  const topY = Math.max(0, y - 18);
  const breeze = Math.sin(time * 0.65) * 3.5 + Math.sin(time * 1.35) * 1.4;

  g.save();
  [-1, 1].forEach((side) => {
    const baseX = side < 0 ? x - 20 : x + w + 20;
    const inDir = -side;
    const sway = breeze * (side < 0 ? 1 : -0.8);

    const cg = g.createLinearGradient(baseX, topY, baseX + inDir * cw * 1.35, topY);
    if (isDay) {
      // 明媚四季窗景下换成轻盈柔和的半透米白纱帘，边缘自然融进墙面
      cg.addColorStop(0, 'rgba(232,222,204,.16)');
      cg.addColorStop(0.5, 'rgba(244,236,220,.08)');
      cg.addColorStop(1, 'rgba(255,250,240,0)');
    } else {
      cg.addColorStop(0, 'rgba(22,28,40,.82)');
      cg.addColorStop(0.55, 'rgba(34,42,56,.42)');
      cg.addColorStop(1, 'rgba(220,228,242,0)');
    }
    g.fillStyle = cg;

    g.beginPath();
    g.moveTo(baseX, topY);
    g.lineTo(baseX + inDir * cw * 0.92, topY);
    g.bezierCurveTo(
      baseX + inDir * (cw * 0.72 + sway * 0.4), topY + ch * 0.36,
      baseX + inDir * (cw * 1.12 + sway), topY + ch * 0.68,
      baseX + inDir * (cw * 0.86 + sway * 1.2), topY + ch
    );
    g.lineTo(baseX, topY + ch);
    g.closePath();
    g.fill();

    g.strokeStyle = 'rgba(243,232,213,.07)';
    g.lineWidth = 1.2;
    for (let f = 0; f < 2; f++) {
      const fx = baseX + inDir * cw * (0.34 + f * 0.28);
      g.beginPath();
      g.moveTo(fx, topY);
      g.quadraticCurveTo(fx + inDir * sway * 0.7, topY + ch * 0.52, fx + inDir * sway, topY + ch);
      g.stroke();
    }
  });
  g.restore();
}

export function drawWarmLight(g) {
  const S = store.S;
  if (S && S.candleOn === false) return;
  const { W, H, L } = canvasState;
  const time = store.time;
  const mood = COPY.moods.find((m) => m.id === (S && S.mood)) || COPY.moods[0];
  g.save();
  g.globalCompositeOperation = 'lighter';
  const ox = L.candle.x, oy = L.candle.y - L.pot.h * 0.35;
  const a = (0.085 + Math.sin(time * 1.15) * 0.012 + Math.sin(time * 8.1) * 0.004) * mood.warmMul;
  const rg = g.createRadialGradient(ox, oy, 0, ox, oy, W * 0.95);
  rg.addColorStop(0, 'rgba(255,190,116,' + a + ')');
  rg.addColorStop(0.3, 'rgba(255,172,102,' + a * 0.42 + ')');
  rg.addColorStop(1, 'rgba(255,160,90,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, W, H);
  g.restore();
}

/* 节日/节气窗外限定彩蛋：跨年烟花 / 平安夜灯串 / 冬至小汤圆 / 中秋大暖月 */
const fireworks = [];
export function drawFestivalFx(g, dt) {
  const S = store.S;
  const fest = detectFestival(S && S.festival);
  if (!fest) return;
  const L = canvasState.L, gl = L.glass, time = store.time;

  if (fest.fx === 'fireworks') {
    g.save();
    g.beginPath(); g.rect(gl.x, gl.y, gl.w, gl.h); g.clip();
    if (fireworks.length < 3 && Math.random() < 0.014) {
      const fx = gl.x + gl.w * (0.2 + Math.random() * 0.6);
      const fy = gl.y + gl.h * (0.16 + Math.random() * 0.32);
      const hue = Math.random() < 0.5 ? '255,222,155' : '245,185,175';
      const pts = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU + Math.random() * 0.15;
        pts.push({ vx: Math.cos(a) * (24 + Math.random() * 18), vy: Math.sin(a) * (24 + Math.random() * 18) });
      }
      fireworks.push({ x: fx, y: fy, hue, pts, life: 0, max: 1.9 });
    }
    g.globalCompositeOperation = 'lighter';
    for (let i = fireworks.length - 1; i >= 0; i--) {
      const fw = fireworks[i];
      fw.life += dt;
      if (fw.life >= fw.max) { fireworks.splice(i, 1); continue; }
      const t = fw.life / fw.max;
      const al = (1 - t) * 0.72;
      fw.pts.forEach((p) => {
        const px = fw.x + p.vx * t * 1.4;
        const py = fw.y + p.vy * t * 1.4 + t * t * 16;
        g.fillStyle = 'rgba(' + fw.hue + ',' + al + ')';
        g.beginPath(); g.arc(px, py, 1.8 * (1 - t * 0.5), 0, TAU); g.fill();
      });
    }
    g.restore();
  } else if (fest.fx === 'lights') {
    g.save();
    const y0 = L.win.y + L.frameW + 4;
    g.strokeStyle = 'rgba(180,190,210,.25)'; g.lineWidth = 1;
    g.beginPath();
    g.moveTo(gl.x, y0);
    g.quadraticCurveTo(gl.x + gl.w * 0.5, y0 + 18, gl.x + gl.w, y0);
    g.stroke();
    g.globalCompositeOperation = 'lighter';
    for (let i = 1; i <= 7; i++) {
      const f = i / 8;
      const lx = gl.x + gl.w * f;
      const ly = y0 + Math.sin(f * Math.PI) * 10;
      const tw = 0.55 + 0.45 * Math.sin(time * 2.2 + i * 1.4);
      const gr = g.createRadialGradient(lx, ly, 0, lx, ly, 12 * tw);
      gr.addColorStop(0, 'rgba(255,226,155,' + (0.85 * tw) + ')');
      gr.addColorStop(1, 'rgba(255,196,110,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(lx, ly, 12 * tw, 0, TAU); g.fill();
      g.fillStyle = '#fff3d2'; g.beginPath(); g.arc(lx, ly, 2, 0, TAU); g.fill();
    }
    g.restore();
  } else if (fest.fx === 'bigmoon') {
    g.save();
    g.beginPath(); g.rect(gl.x, gl.y, gl.w, gl.h); g.clip();
    const mx = gl.x + gl.w * 0.72, my = gl.y + gl.h * 0.18, mr = gl.w * 0.125;
    const halo = g.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 3.8);
    halo.addColorStop(0, 'rgba(255,224,158,.28)'); halo.addColorStop(1, 'rgba(255,210,130,0)');
    g.fillStyle = halo; g.beginPath(); g.arc(mx, my, mr * 3.8, 0, TAU); g.fill();
    g.fillStyle = '#fbe3ad'; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
    g.restore();
  } else if (fest.fx === 'tangyuan') {
    const tx = L.win.x + L.win.w * 0.76, ty = L.sillY + L.sillH * 0.25;
    g.save(); g.translate(tx, ty);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, 2, 13, 3.4, 0, 0, TAU); g.fill();
    g.fillStyle = '#e8dfd2';
    g.beginPath(); g.arc(0, -6, 11, 0, Math.PI); g.closePath(); g.fill();
    g.fillStyle = '#fff9f0';
    g.beginPath(); g.arc(-3.5, -6.5, 2.8, 0, TAU); g.arc(2.8, -6.8, 2.8, 0, TAU); g.arc(0, -8.5, 2.6, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,244,225,.28)'; g.lineWidth = 1.1; g.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const ph = (time * 0.5 + i * 0.5) % 1;
      g.globalAlpha = Math.sin(ph * Math.PI) * 0.4;
      g.beginPath(); g.moveTo(-2 + i * 4, -12 - ph * 5); g.quadraticCurveTo(i * 4, -20 - ph * 9, -1 + i * 4, -26 - ph * 12); g.stroke();
    }
    g.restore();
  }
}
