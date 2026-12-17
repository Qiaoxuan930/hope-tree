export const ACHIEVEMENTS = [
  { id: 'first_water', name: '第一瓢水',   desc: '给小树浇下第一瓢水',             reward: 4,  check: (S) => S.totalWater >= 1 },
  { id: 'first_wish',  name: '埋下盼头',   desc: '在树洞里存下第一句小盼头',       reward: 4,  check: (S) => S.wishes.length >= 1 },
  { id: 'first_echo',  name: '实现了',     desc: '让一句盼头或待办在枝头结果',     reward: 6,  check: (S) => (S.stats.echoes || 0) + (S.stats.todosDone || 0) >= 1 },
  { id: 'glow_music',  name: '雨夜琴手',   desc: '累计接住 15 颗微光音符',         reward: 8,  check: (S) => (S.stats.notesCaught || 0) >= 15 },
  { id: 'cat_friend',  name: '猫的好朋友', desc: '窗台橘猫亲密度达到 5',           reward: 8,  check: (S) => (S.catPet && S.catPet.affection >= 5) },
  { id: 'focus_time',  name: '静坐片刻',   desc: '累计专注或助眠陪伴满 15 分钟',   reward: 8,  check: (S) => (S.stats.focusMins || 0) >= 15 },
  { id: 'visitor_3',   name: '窗边观察家', desc: '遇见至少 3 位不同的窗边访客',    reward: 10, check: (S) => Object.values(S.visitors || {}).filter((v) => v.count > 0).length >= 3 },
  { id: 'keepsake_3',  name: '小物收藏家', desc: '收到 3 件访客留下的纪念物',      reward: 12, check: (S) => Object.values(S.visitors || {}).filter((v) => v.keepsake).length >= 3 },
  { id: 'orn_4',       name: '装点枝头',   desc: '收集 4 件树上挂饰',              reward: 10, check: (S) => S.owned.length >= 4 },
  { id: 'letter_10',   name: '深夜笔友',   desc: '收到 10 封小信',                 reward: 10, check: (S) => S.letters.length >= 10 },
  { id: 'streak_7',    name: '七日守窗',   desc: '累计开窗 7 天',                  reward: 15, check: (S) => ((S.stats && S.stats.days) || []).length >= 7 },
  { id: 'canopy',      name: '长到窗框',   desc: '把一棵树养到「参天」阶段',       reward: 20, check: (S) => S.growth >= 620 || S.forest.length >= 1 }
];
