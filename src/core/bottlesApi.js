import { COPY } from '../data/copy.js';
import { persist, store } from './state.js';

/**
 * 真实玩家漂流瓶 API 地址：
 * 部署好 server/（Cloudflare Workers）后，把网址填到 .env 的 VITE_BOTTLES_API 或这里即可立即启用全服互通。
 * 未配置或断网时自动无感退回本地精选漂流池。
 */
const DEFAULT_API = (import.meta.env && import.meta.env.VITE_BOTTLES_API) || 'https://hope-tree-bottles.hopetree-qiaoxuan.workers.dev';

const LOCAL_BLOCK = [
  /https?:\/\/|www\.|\.com|\.cn/i,
  /(加微|微信|vx|v信|刷单|兼职|代考|赌博|彩票|去死|自杀|傻逼|操你)/i,
  /\d{8,}/
];

export function getApiBase() {
  const custom = store.S && store.S.bottlesApi ? store.S.bottlesApi.trim() : '';
  return (custom || DEFAULT_API).replace(/\/+$/, '');
}

export function isOnlineBottlesEnabled() {
  return !!getApiBase();
}

export function getAnonId() {
  const S = store.S;
  if (!S.anonId) {
    S.anonId = 'ht-' + Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36);
    persist();
  }
  return S.anonId;
}

export function formatTimeAgo(ts) {
  if (!ts) return '';
  const mins = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (mins < 60) return mins + ' 分钟前';
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + ' 小时前';
  return Math.floor(hrs / 24) + ' 天前';
}

function pickLocalBottle() {
  const S = store.S;
  const hidden = S.hiddenBottles || [];
  const pool = COPY.bottles
    .map((text, idx) => ({ id: 'local-' + idx, text, from: '树洞漂流 · 静谧来信', warms: 0, local: true }))
    .filter((b) => hidden.indexOf(b.id) < 0);
  const src = pool.length ? pool : [{ id: 'local-0', text: COPY.bottles[0], from: '树洞漂流', warms: 0, local: true }];
  return src[Math.floor(Math.random() * src.length)];
}

export async function fetchRandomBottle() {
  const base = getApiBase();
  if (!base) return pickLocalBottle();
  try {
    const S = store.S;
    const seen = (S.seenBottleIds || []).slice(-30).join(',');
    const url = base + '/api/bottles/random?exclude=' + encodeURIComponent(getAnonId()) + (seen ? '&seen=' + seen : '');
    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) throw new Error('http_' + res.status);
    const data = await res.json();
    if (data && data.ok && data.bottle) {
      const b = data.bottle;
      if ((S.hiddenBottles || []).indexOf(b.id) >= 0) return pickLocalBottle();
      if (!Array.isArray(S.seenBottleIds)) S.seenBottleIds = [];
      if (S.seenBottleIds.indexOf(b.id) < 0) S.seenBottleIds.push(b.id);
      if (S.seenBottleIds.length > 50) S.seenBottleIds = S.seenBottleIds.slice(-50);
      persist();
      return { ...b, local: false };
    }
    return pickLocalBottle();
  } catch (e) {
    return pickLocalBottle();
  }
}

export async function sendBottleOnline(text) {
  const clean = String(text || '').replace(/[\r\n\t]+/g, ' ').trim();
  if (clean.length < 3) return { ok: false, error: '至少写 3 个字吧。' };
  if (LOCAL_BLOCK.some((re) => re.test(clean))) {
    return { ok: false, error: '这句话包含不适合漂流的词或联系方式，换一句温柔的话吧。' };
  }

  const base = getApiBase();
  if (!base) {
    return { ok: true, online: false, msg: '瓶子已收进本地漂流池（连接漂流海服务器后即可漂给真实玩家）。' };
  }
  try {
    const res = await fetch(base + '/api/bottles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: clean.slice(0, 40), senderId: getAnonId() })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || '漂流失败了，稍后再试试。' };
    }
    return { ok: true, online: true, id: data.id, msg: '瓶子已经漂出去了，也许今晚就会落到某位陌生人的窗台。' };
  } catch (e) {
    return { ok: true, online: false, msg: '当前网络不太稳，瓶子先替你收在本地了。' };
  }
}

export async function warmBottle(id) {
  const base = getApiBase();
  if (!base || typeof id !== 'number') return { ok: true, warms: 1 };
  try {
    const res = await fetch(base + '/api/bottles/' + id + '/warm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senderId: getAnonId() })
    });
    return await res.json();
  } catch (e) {
    return { ok: false };
  }
}

export async function reportBottle(id) {
  const S = store.S;
  if (!Array.isArray(S.hiddenBottles)) S.hiddenBottles = [];
  if (S.hiddenBottles.indexOf(id) < 0) S.hiddenBottles.push(id);
  persist();
  const base = getApiBase();
  if (!base || typeof id !== 'number') return { ok: true };
  try {
    await fetch(base + '/api/bottles/' + id + '/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senderId: getAnonId() })
    });
  } catch (e) {}
  return { ok: true };
}
