import { COPY } from '../data/copy.js';
import { store } from './state.js';
import { dateKey, hashStr } from './utils.js';

const OPENERS = ['嗯。', '记下了。', '好。', '知道了。'];
const CLOSERS = ['不急，明天再说。', '今晚先睡吧。', '我把它放在窗台上了。', '雨还在下，没关系。'];

export function makeReply(text) {
  for (let i = 0; i < COPY.replyRules.length; i++) {
    const rule = COPY.replyRules[i];
    for (let j = 0; j < rule.k.length; j++) {
      if (text.indexOf(rule.k[j]) >= 0) {
        return rule.r[hashStr(text) % rule.r.length];
      }
    }
  }
  return COPY.replyGeneric[hashStr(text + store.S.day) % COPY.replyGeneric.length];
}

export function smartReply(text) {
  const base = makeReply(text);
  const h = hashStr(text + ':' + dateKey(new Date()));
  const op = OPENERS[h % OPENERS.length];
  let cl = CLOSERS[Math.floor(h / 8) % CLOSERS.length];
  if (base.indexOf(cl.slice(0, 3)) >= 0) cl = CLOSERS[(Math.floor(h / 8) + 1) % CLOSERS.length];
  if (base.indexOf(cl.slice(0, 3)) >= 0) return op + base;
  return op + base + cl;
}

export function initAI() {
  window.HopeTreeAI = {
    reply: (text) => Promise.resolve(smartReply(text)),
    letter: () => Promise.resolve(null)
  };
}
