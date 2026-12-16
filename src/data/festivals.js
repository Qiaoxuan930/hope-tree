/**
 * 节日与节气彩蛋检测（按公历日期自动触发，也支持 store.S.festival 调试覆盖）
 */
export const FESTIVALS = {
  newyear:  { id: 'newyear',  name: '跨年夜',   line: '远处天边放起了很轻的烟花。新年慢一点来。', fx: 'fireworks' },
  solstice: { id: 'solstice', name: '冬至夜',   line: '今晚夜最长，窗台多了一碗冒热气的小汤圆。', fx: 'tangyuan' },
  xmas:     { id: 'xmas',     name: '平安夜',   line: '窗框边亮起一串很小的暖黄灯串。',           fx: 'lights' },
  midautumn:{ id: 'midautumn',name: '中秋月夜', line: '今晚的月亮比平时更大、更暖一点。',         fx: 'bigmoon' },
  qingming: { id: 'qingming', name: '清明细雨', line: '细雨打在叶尖上，想起一些很久以前的事。',   fx: 'none' }
};

export function detectFestival(override) {
  if (override && FESTIVALS[override]) return FESTIVALS[override];
  const d = new Date();
  const m = d.getMonth() + 1, day = d.getDate();
  if ((m === 12 && day === 31) || (m === 1 && day <= 3)) return FESTIVALS.newyear;
  if (m === 12 && (day === 21 || day === 22)) return FESTIVALS.solstice;
  if (m === 12 && (day === 24 || day === 25)) return FESTIVALS.xmas;
  if (m === 9 && day >= 15 && day <= 28) return FESTIVALS.midautumn;
  if (m === 4 && (day === 4 || day === 5)) return FESTIVALS.qingming;
  return null;
}
