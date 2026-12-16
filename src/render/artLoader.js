import { store } from '../core/state.js';

const IMAGES = {};
const GRADED_CACHE = new Map();

const SOURCES = {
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

export function initArtAssets() {
  Object.keys(SOURCES).forEach((key) => {
    const img = new Image();
    img.onload = () => {
      IMAGES[key] = img;
      if (key === 'wall') store.dirty.bg = true;
      else if (key === 'potClay' || key === 'potCeladon') store.dirty.frame = true;
      else if (key === 'treeYoung' || key === 'treeMature') store.dirty.tree = true;
      else if (key !== 'cat') store.dirty.sky = true;
    };
    img.onerror = () => {};
    img.src = SOURCES[key];
  });
}

export function getArt(key) {
  const img = IMAGES[key];
  return (img && img.complete && img.naturalWidth > 0) ? img : null;
}

/**
 * 为手绘水彩树素材做按树种/季节的叶面重着色 + 夜间烛光融合缓存（保留木质树干本色）
 */
export function getGradedTreeSprite(artKey, speciesId, season, isInk) {
  const img = getArt(artKey);
  if (!img) return null;
  const cacheKey = `${artKey}|${speciesId}|${season}|${isInk ? 'ink' : 'night'}`;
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
      const a = d[idx + 3];
      if (a < 4) continue;
      let r = d[idx], gr = d[idx + 1], b = d[idx + 2];
      const lum = 0.299 * r + 0.587 * gr + 0.114 * b;
      const isFoliage = (gr >= r - 6 && gr >= b + 4) && v < 0.88;

      if (isFoliage) {
        if (speciesId === 'sakura') {
          r = Math.min(255, lum * 1.18 + 26);
          gr = Math.min(255, lum * 0.85 + 14);
          b = Math.min(255, lum * 0.96 + 20);
        } else if (speciesId === 'ginkgo') {
          r = Math.min(255, lum * 1.24 + 18);
          gr = Math.min(255, lum * 1.03 + 10);
          b = Math.min(255, lum * 0.36);
        } else if (speciesId === 'lemon') {
          r *= 0.76;
          gr = Math.min(255, gr * 0.98);
          b *= 0.72;
        } else if (speciesId === 'pine') {
          r = lum * 0.56;
          gr = lum * 0.84;
          b = lum * 0.76;
        } else if (speciesId === 'hope') {
          if (season === 'autumn') {
            r = Math.min(255, lum * 1.16 + 15);
            gr = Math.min(255, lum * 0.86 + 6);
            b = lum * 0.42;
          } else if (season === 'winter') {
            r = lum * 0.80;
            gr = lum * 0.89;
            b = Math.min(255, lum * 0.96 + 6);
          } else if (season === 'spring') {
            r = Math.min(255, r * 1.03);
            gr = Math.min(255, gr * 1.06);
            b *= 0.95;
          }
        }
      }

      if (!isInk) {
        const u = x / w;
        // 统一压入室内雨夜暗调，防止白纸原图在深蓝夜窗前发飘
        r *= 0.86; gr *= 0.87; b *= 0.89;
        // 左侧蜡烛暖黄受光面
        const candle = Math.max(0, 1 - u * 1.22) * (0.48 + 0.52 * v);
        r += 22 * candle;
        gr += 11 * candle;
        b -= 7 * candle;
        // 右侧融入窗夜蓝灰暗部
        const cool = Math.max(0, u - 0.38) * 1.15;
        r *= (1 - 0.22 * cool);
        gr *= (1 - 0.16 * cool);
        b *= (1 - 0.05 * cool);
        // 树根贴近花盆泥土处的自然接触压暗
        if (v > 0.88) {
          const rootFade = (v - 0.88) / 0.12;
          const m = 1 - rootFade * 0.28;
          r *= m; gr *= m; b *= m;
        }
      }

      d[idx] = Math.max(0, Math.min(255, Math.round(r)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(gr)));
      d[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
    }
  }
  g.putImageData(idata, 0, 0);
  if (GRADED_CACHE.size > 16) GRADED_CACHE.clear();
  GRADED_CACHE.set(cacheKey, cv);
  return cv;
}

/**
 * 为室内夜色场景对前景水彩物件（花盆/橘猫）做左侧烛光+右侧夜影融合缓存
 */
export function getNightBlendedSprite(artKey, darken) {
  const img = getArt(artKey);
  if (!img) return null;
  const dk = darken == null ? 0.84 : darken;
  const cacheKey = `fg|${artKey}|${dk}`;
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
      let r = d[idx] * dk, gr = d[idx + 1] * dk, b = d[idx + 2] * (dk + 0.03);
      const candle = Math.max(0, 1 - u * 1.18) * (0.55 + 0.45 * (1 - v * 0.4));
      r += 24 * candle;
      gr += 12 * candle;
      b -= 6 * candle;
      const cool = Math.max(0, u - 0.42) * 1.25;
      r *= (1 - 0.24 * cool);
      gr *= (1 - 0.18 * cool);
      b *= (1 - 0.06 * cool);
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
