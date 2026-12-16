import { COPY } from '../data/copy.js';
import { mulberry32, TAU } from '../core/utils.js';
import { store } from '../core/state.js';
import { drawTreeShape, growthT, inkPal } from '../render/tree.js';
import { getArt } from '../render/artLoader.js';

function wrapText(g, text, cx, y, maxW, lh) {
  const chars = String(text).split('');
  let line = '', lines = [];
  for (let i = 0; i < chars.length; i++) {
    const test = line + chars[i];
    if (g.measureText(test).width > maxW && line) { lines.push(line); line = chars[i]; }
    else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((ln, i) => g.fillText(ln, cx, y + i * lh));
  return lines.length;
}

export function drawShareCard(canvas) {
  const S = store.S;
  const g = canvas.getContext('2d');
  const w = 900, h = 1200;
  canvas.width = w; canvas.height = h;

  g.fillStyle = '#f4ecdd';
  g.fillRect(0, 0, w, h);

  const rnd = mulberry32(4242);
  for (let i = 0; i < 2800; i++) {
    g.fillStyle = 'rgba(120,96,70,' + (0.015 + rnd() * 0.03) + ')';
    g.beginPath(); g.arc(rnd() * w, rnd() * h, rnd() * 1.3, 0, TAU); g.fill();
  }

  const rg = g.createRadialGradient(w * 0.5, h * 0.18, 0, w * 0.5, h * 0.18, w * 1.1);
  rg.addColorStop(0, 'rgba(255,232,190,.6)');
  rg.addColorStop(1, 'rgba(255,232,190,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, w, h);

  g.strokeStyle = 'rgba(122,96,68,.26)'; g.lineWidth = 2; g.strokeRect(44, 44, w - 88, h - 88);
  g.strokeStyle = 'rgba(122,96,68,.12)'; g.lineWidth = 1; g.strokeRect(56, 56, w - 112, h - 112);

  g.textAlign = 'center';
  g.fillStyle = '#4a3c2b';
  g.font = '600 30px "Noto Serif SC","Songti SC",serif';
  g.fillText('希 望 小 树', w / 2, 138);

  g.font = '400 17px "Noto Sans SC","PingFang SC",sans-serif';
  g.fillStyle = 'rgba(74,60,43,.55)';
  const wtxt = (COPY.weather[S.weather] || COPY.weather.rain).label;
  g.fillText('第 ' + S.day + ' 天 · ' + wtxt, w / 2, 178);

  const k = 460, baseY = h * 0.655;
  const potSprite = getArt(S.pot === 'celadon' ? 'potCeladon' : 'potClay');
  if (potSprite) {
    const pw = 216, ph = pw * (potSprite.height / potSprite.width);
    g.drawImage(potSprite, w / 2 - pw * 0.5, baseY - ph * 0.24, pw, ph);
  }
  drawTreeShape(g, { ox: w / 2, oy: baseY, k, t: growthT(), alpha: 1, pal: inkPal(), sway: 0, isInk: true });

  if (!potSprite) {
    const pw = 156, ph = 66;
    g.fillStyle = '#b98f6d';
    g.beginPath();
    g.moveTo(w / 2 - pw / 2, baseY); g.lineTo(w / 2 + pw / 2, baseY);
    g.lineTo(w / 2 + pw * 0.36, baseY + ph); g.lineTo(w / 2 - pw * 0.36, baseY + ph);
    g.closePath(); g.fill();
    g.fillStyle = '#a57d5e'; g.beginPath(); g.ellipse(w / 2, baseY, pw / 2, 9, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(90,68,48,.85)'; g.beginPath(); g.ellipse(w / 2, baseY + 1, pw * 0.42, 6, 0, 0, TAU); g.fill();
  }

  const wish = S.wishes.length ? S.wishes[0].t : '';
  g.fillStyle = 'rgba(74,60,43,.45)';
  g.font = '400 16px "Noto Sans SC","PingFang SC",sans-serif';
  g.fillText('今 天 的 盼 头', w / 2, 892);

  g.fillStyle = '#3f3325';
  g.font = '400 27px "Noto Serif SC","Songti SC",serif';
  if (wish) wrapText(g, wish, w / 2, 946, 660, 46);
  else {
    g.fillStyle = 'rgba(63,51,37,.4)';
    g.fillText('还在等一句小小的盼头', w / 2, 946);
  }

  g.fillStyle = 'rgba(74,60,43,.38)';
  g.font = '400 15px "Noto Sans SC","PingFang SC",sans-serif';
  g.fillText('每天浇一次水，树就长大一点', w / 2, 1108);
  g.font = '400 13px "Noto Serif SC","Songti SC",serif';
  g.fillStyle = 'rgba(74,60,43,.28)';
  g.fillText('希望小树 · 不劝你，只是陪你', w / 2, 1140);
}
