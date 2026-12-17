import { seasonKey, store } from '../core/state.js';

const IMAGES = {};
const GRADED_CACHE = new Map();

const SOURCES = {
  springView: './art/season-spring.jpg',
  summerView: './art/season-summer.jpg',
  autumnView: './art/season-autumn.jpg',
  winterView: './art/season-winter.jpg',
  city: './art/bg-city.jpg',
  lighthouse: './art/bg-lighthouse.jpg',
  forest: './art/bg-forest.jpg',
  train: './art/bg-train.jpg',
  wall: './art/wall.jpg',
  treeYoung: './art/tree-young.png',
  treeMature: './art/tree-mature.png',
  potClay: './art/pot-clay.png',
  potCeladon: './art/pot-celadon.png',
  cat: './art/cat.png'
};

const DAY_VIEWS = { springView: 'spring', summerView: 'summer', autumnView: 'autumn', winterView: 'winter' };

export function activeViewArtKey() {
  const S = store.S;
  const v = (S && S.view) || 'auto';
  if (v === 'auto') {
    const sea = seasonKey();
    return sea === 'spring' ? 'springView'
      : sea === 'summer' ? 'summerView'
      : sea === 'autumn' ? 'autumnView' : 'winterView';
  }
  return v;
}

export function isDaylightView() {
  return !!DAY_VIEWS[activeViewArtKey()];
}

export function activeViewSeasonMood() {
  const k = activeViewArtKey();
  return DAY_VIEWS[k] || seasonKey();
}

export function initArtAssets() {
  Object.keys(SOURCES).forEach((key) => {
    const img = new Image();
    img.onload = () => {
      IMAGES[key] = img;
      if (key === 'wall') store.dirty.bg = true;
      else if (key === 'potClay' || key === 'potCeladon') store.dirty.frame = true;
      else if (key === 'treeYoung' || key === 'treeMature') store.dirty.tree = true;
      else if (key !== 'cat') { store.dirty.sky = true; store.dirty.bg = true; }
    };
    img.onerror = () => {};
    img.src = SOURCES[key];
  });
}

export function getArt(key) {
  const img = IMAGES[key];
  return (img && img.complete && img.naturalWidth > 0) ? img : null;
}

function rgbToHueSat(r, g, b) {
  const rf = r / 255, gf = g / 255, bf = b / 255;
  const max = Math.max(rf, gf, bf), min = Math.min(rf, gf, bf);
  const d = max - min;
  const sat = max === 0 ? 0 : d / max;
  let hue = 0;
  if (d > 0.0001) {
    if (max === rf) hue = 60 * (((gf - bf) / d) % 6);
    else if (max === gf) hue = 60 * ((bf - rf) / d + 2);
    else hue = 60 * ((rf - gf) / d + 4);
    if (hue < 0) hue += 360;
  }
  return { hue, sat };
}

/**
 * 为手绘水彩树素材做按树种/季节的 HSV 叶面与花朵重着色 + 夜间烛光融合缓存（保留木质树干本色）
 */
export function getGradedTreeSprite(artKey, speciesId, season, isInk, isDay) {
  const img = getArt(artKey);
  if (!img) return null;
  const mode = isInk ? 'ink' : (isDay ? 'day' : 'night');
  const cacheKey = `${artKey}|${speciesId}|${season}|${mode}`;
  if (GRADED_CACHE.has(cacheKey)) return GRADED_CACHE.get(cacheKey);

  const w = img.naturalWidth, h = img.naturalHeight;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.drawImage(img, 0, 0);

  let idata;
  try { idata = g.getImageData(0, 0, w, h); } catch (_) { return img; }
  const d = idata.data;

  // 冬季预先按列扫描每个叶片簇的“迎天顶部厚度”，让积雪只自然落在真实水彩叶缘上方（绝不贴假椭圆）
  let snowMask = null;
  if (season === 'winter') {
    snowMask = new Float32Array(w * h);
    for (let x = 0; x < w; x++) {
      let run = 0;
      const capMax = 10 + 5 * Math.sin(x * 0.09) + 3 * Math.cos(x * 0.23);
      for (let y = 0; y < h; y++) {
        const idx = (y * w + x) * 4;
        const a = d[idx + 3];
        if (a < 45) {
          run = 0;
        } else {
          run++;
          const v = y / h;
          if (v < 0.72 && run <= capMax) {
            const edge = 1 - (run - 1) / capMax;
            snowMask[y * w + x] = Math.max(0, Math.min(1, edge * edge * (1.08 - v * 0.65)));
          }
        }
      }
    }
  }

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const a = d[idx + 3];
      if (a < 4) continue;
      const u = x / w;
      let r = d[idx], gr = d[idx + 1], b = d[idx + 2];
      const lum = 0.299 * r + 0.587 * gr + 0.114 * b;
      const { hue, sat } = rgbToHueSat(r, gr, b);

      // HSV 精准分离叶面（含暖橄榄绿/黄绿/青绿）与花朵，严格避开棕褐树干
      const inTrunkZone = v > 0.66 && Math.abs(u - 0.5) < 0.17;
      const isFoliage = !inTrunkZone && v < 0.88 && (
        (hue >= 42 && hue <= 185 && sat >= 0.08) ||
        (gr >= r - 12 && gr >= b + 6 && lum > 55)
      );
      const isBlossom = !inTrunkZone && v < 0.78 && lum > 142 && (hue >= 300 || hue <= 30) && sat < 0.55;

      if (isFoliage) {
        if (speciesId === 'sakura') {
          r = Math.min(255, lum * 1.24 + 34);
          gr = Math.min(255, lum * 0.82 + 16);
          b = Math.min(255, lum * 0.96 + 24);
        } else if (speciesId === 'ginkgo') {
          r = Math.min(255, lum * 1.32 + 24);
          gr = Math.min(255, lum * 1.06 + 10);
          b = lum * 0.26;
        } else if (speciesId === 'lemon') {
          r = lum * 0.48;
          gr = Math.min(255, lum * 1.02 + 8);
          b = lum * 0.44;
        } else if (speciesId === 'pine') {
          r = lum * 0.46;
          gr = lum * 0.82 + 4;
          b = lum * 0.78 + 8;
        } else if (speciesId === 'hope') {
          if (season === 'spring') {
            // 春：明快清嫩的芽绿与浅青，生机感强
            r = Math.min(255, lum * 0.88 + 8);
            gr = Math.min(255, lum * 1.22 + 18);
            b = lum * 0.62;
          } else if (season === 'summer') {
            // 夏：浓郁饱满的深翠绿与林荫绿
            r = lum * 0.48;
            gr = Math.min(255, lum * 1.08 + 10);
            b = lum * 0.56;
          } else if (season === 'autumn') {
            // 秋：整冠转为温暖枫红/焦糖橙金，上半冠偏金黄、深处偏枫红
            const maple = Math.max(0, Math.min(1, (v - 0.22) * 1.1 + (u - 0.3) * 0.45));
            r = Math.min(255, lum * (1.36 + maple * 0.08) + 26);
            gr = Math.min(255, lum * (0.86 - maple * 0.22) + 4);
            b = lum * 0.24;
          } else if (season === 'winter') {
            // 冬：清冷褪饱和的霜蓝灰绿，顶冠偏冷银霜色
            const frost = Math.max(0, 1 - v * 1.55);
            r = Math.min(255, lum * 0.66 + 16 + frost * 26);
            gr = Math.min(255, lum * 0.78 + 18 + frost * 28);
            b = Math.min(255, lum * 0.98 + 26 + frost * 34);
          }
        }
      } else if (isBlossom && speciesId === 'hope') {
        if (season === 'spring') {
          // 春花更显柔粉明朗
          r = Math.min(255, lum * 1.18 + 24);
          gr = Math.min(255, lum * 0.84 + 14);
          b = Math.min(255, lum * 0.96 + 20);
        } else if (season === 'summer') {
          // 夏日收花入绿，变成嫩绿新梢
          r = lum * 0.62;
          gr = Math.min(255, lum * 1.08 + 8);
          b = lum * 0.58;
        } else if (season === 'autumn') {
          // 秋日转为暖橘柿红点缀
          r = Math.min(255, lum * 1.24 + 18);
          gr = Math.min(255, lum * 0.68);
          b = lum * 0.26;
        } else if (season === 'winter') {
          // 冬日覆为淡冷霜雪白
          r = Math.min(255, lum * 0.92 + 24);
          gr = Math.min(255, lum * 0.98 + 26);
          b = Math.min(255, lum * 1.06 + 32);
        }
      }

      // 冬季真实叶缘积雪融合（紧贴水彩叶尖，无任何几何圆片感）
      if (snowMask && !inTrunkZone) {
        const sm = snowMask[y * w + x];
        if (sm > 0.04) {
          const wSnow = Math.min(0.86, sm * 0.92);
          r = r * (1 - wSnow) + 236 * wSnow;
          gr = gr * (1 - wSnow) + 244 * wSnow;
          b = b * (1 - wSnow) + 252 * wSnow;
        }
      }

      if (!isInk) {
        if (isDay) {
          // 明媚四季天光：保留水彩明亮层次，顶部和迎窗侧自带柔和日光感
          const sun = Math.max(0, 1 - v * 1.1) * (0.4 + 0.6 * u);
          const warmMul = season === 'summer' ? 1.04 : season === 'spring' ? 1.02 : season === 'autumn' ? 1.03 : 0.98;
          r *= warmMul; gr *= warmMul; b *= (season === 'winter' ? 1.02 : 0.98);
          if (season === 'autumn') { r += 18 * sun; gr += 10 * sun; }
          else if (season === 'winter') { r += 8 * sun; gr += 12 * sun; b += 18 * sun; }
          else { r += 16 * sun; gr += 14 * sun; b += 6 * sun; }
          if (v > 0.88) {
            const rootFade = (v - 0.88) / 0.12;
            const m = 1 - rootFade * 0.22;
            r *= m; gr *= m; b *= m;
          }
        } else {
          // 深夜模式：压入室内雨夜暗调 + 左侧蜡烛暖黄受光面
          r *= 0.86; gr *= 0.87; b *= 0.89;
          const candle = Math.max(0, 1 - u * 1.22) * (0.48 + 0.52 * v);
          r += 22 * candle;
          gr += 11 * candle;
          b -= 7 * candle;
          const cool = Math.max(0, u - 0.38) * 1.15;
          r *= (1 - 0.22 * cool);
          gr *= (1 - 0.16 * cool);
          b *= (1 - 0.05 * cool);
          if (v > 0.88) {
            const rootFade = (v - 0.88) / 0.12;
            const m = 1 - rootFade * 0.28;
            r *= m; gr *= m; b *= m;
          }
        }
      }

      d[idx] = Math.max(0, Math.min(255, Math.round(r)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(gr)));
      d[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
    }
  }
  g.putImageData(idata, 0, 0);
  if (GRADED_CACHE.size > 20) GRADED_CACHE.clear();
  GRADED_CACHE.set(cacheKey, cv);
  return cv;
}

/**
 * 为室内夜色场景对前景水彩物件（花盆/橘猫）做左侧烛光+右侧夜影融合缓存
 */
export function getNightBlendedSprite(artKey, darken, isDay) {
  const img = getArt(artKey);
  if (!img) return null;
  const dk = isDay ? 0.96 : (darken == null ? 0.84 : darken);
  const cacheKey = `fg|${artKey}|${dk}|${isDay ? 'd' : 'n'}`;
  if (GRADED_CACHE.has(cacheKey)) return GRADED_CACHE.get(cacheKey);

  const w = img.naturalWidth, h = img.naturalHeight;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.drawImage(img, 0, 0);

  let idata;
  try { idata = g.getImageData(0, 0, w, h); } catch (_) { return img; }
  const d = idata.data;
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (d[idx + 3] < 4) continue;
      const u = x / w;
      let r = d[idx] * dk, gr = d[idx + 1] * dk, b = d[idx + 2] * (isDay ? dk : dk + 0.03);
      if (isDay) {
        const sun = Math.max(0, 1 - v * 0.9) * (0.45 + 0.55 * u);
        r += 14 * sun; gr += 10 * sun; b += 4 * sun;
      } else {
        const candle = Math.max(0, 1 - u * 1.18) * (0.55 + 0.45 * (1 - v * 0.4));
        r += 24 * candle;
        gr += 12 * candle;
        b -= 6 * candle;
        const cool = Math.max(0, u - 0.42) * 1.25;
        r *= (1 - 0.24 * cool);
        gr *= (1 - 0.18 * cool);
        b *= (1 - 0.06 * cool);
      }
      d[idx] = Math.max(0, Math.min(255, Math.round(r)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(gr)));
      d[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
    }
  }
  g.putImageData(idata, 0, 0);
  GRADED_CACHE.set(cacheKey, cv);
  return cv;
}

/**
 * 按 cover 方式无变形铺满目标矩形
 */
export function drawCoverImage(g, img, x, y, w, h) {
  const iw = img.naturalWidth, ih = img.naturalHeight;
  // 轻微放大 4% 裁掉水彩扫描纸白边，保证全幅无接缝
  const scale = Math.max(w / iw, h / ih) * 1.04;
  const sw = w / scale, sh = h / scale;
  const sx = (iw - sw) * 0.5, sy = (ih - sh) * 0.5;
  g.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}
