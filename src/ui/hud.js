import { COPY } from '../data/copy.js';
import { $, dateKey } from '../core/utils.js';
import { persist, store } from '../core/state.js';

export const el = {};

export function initDomRefs() {
  el.day = $('#dayNum');
  el.weather = $('#weatherText');
  el.wisp = $('#wispNum');
  el.water = $('#btnWater');
  el.waterSub = $('#waterSub');
  el.wish = $('#btnWish');
  el.wishSub = $('#wishSub');
  el.sound = $('#btnSound');
  el.menu = $('#btnMenu');
  el.modal = $('#modal');
  el.sheet = $('#sheet');
  el.toasts = $('#toasts');
  el.intro = $('#intro');
}

export function refreshHud() {
  const S = store.S;
  el.day.textContent = S.day;
  const w = COPY.weather[S.weather] || COPY.weather.rain;
  el.weather.textContent = w.label + ' · ' + w.line;
  el.wisp.textContent = S.glimmers;
  el.sound.classList.toggle('muted', !S.sound);
}

export function updateButtons() {
  const S = store.S;
  const today = dateKey(new Date());
  if (S.wateredOn === today) {
    el.water.classList.add('done');
    el.water.classList.remove('ready');
    el.waterSub.textContent = '今天浇过了';
  } else {
    el.water.classList.remove('done');
    el.water.classList.add('ready');
    el.waterSub.textContent = '今天还没浇';
  }
  el.wishSub.textContent = S.wishedOn === today ? '今天写过了' : '明天想要什么';
}

export function toast(text, warm) {
  const d = document.createElement('div');
  d.className = 'toast' + (warm ? ' warm' : '');
  d.textContent = text;
  el.toasts.appendChild(d);
  while (el.toasts.children.length > 3) el.toasts.removeChild(el.toasts.firstChild);
  setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 3600);
}

function coachHint() {
  const S = store.S;
  const today = dateKey(new Date());
  if (!S.seenIntro) return null;
  if (S.wateredOn !== today) return '先给它浇一次水，<b>轻轻地，就一下</b>。';
  if (S.wishedOn !== today) return '写一句<b>明天想要的小事</b>，树洞里替你收着。';
  if (!S.peerSeen) return '屋檐下还有三扇窗亮着，可以<b>去窗外看看</b>。';
  if (!S.shareSeen) return '今天的树可以存成<b>一张纪念卡片</b>，也可以回放它长大。';
  return null;
}

export function showCoach(force) {
  const S = store.S;
  const today = dateKey(new Date());
  const stage = $('#stage');
  const old = stage.querySelector('.coach');
  if (old) old.remove();
  if (!force && S.coachOn === today) return;
  if ($('#modal').classList.contains('open')) return;
  const text = coachHint();
  if (!text) return;
  const d = document.createElement('div');
  d.className = 'coach';
  d.innerHTML = text;
  d.addEventListener('click', () => {
    d.remove();
    S.coachOn = today;
    persist();
  });
  stage.appendChild(d);
}
