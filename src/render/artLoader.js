import { store } from '../core/state.js';

const IMAGES = {};
const SOURCES = {
  city: './art/bg-city.jpg',
  lighthouse: './art/bg-lighthouse.jpg',
  forest: './art/bg-forest.jpg',
  train: './art/bg-train.jpg',
  wall: './art/wall.jpg'
};

export function initArtAssets() {
  Object.keys(SOURCES).forEach((key) => {
    const img = new Image();
    img.onload = () => {
      IMAGES[key] = img;
      if (key === 'wall') store.dirty.bg = true;
      else store.dirty.sky = true;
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
