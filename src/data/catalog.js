export const CATALOG = {
  ornaments: [
    { id: 'star',    name: '小星星',   desc: '挂在最高的那根枝上',       price: 25 },
    { id: 'bell',    name: '铜铃铛',   desc: '风一吹会响，很轻',         price: 40 },
    { id: 'crane',   name: '纸鹤',     desc: '折得不太整齐',             price: 55 },
    { id: 'lantern', name: '小灯笼',   desc: '晚上会亮一小会儿',         price: 80 },
    { id: 'dream',   name: '捕梦网',   desc: '把睡不着的念头筛掉一点',   price: 110 },
    { id: 'chime',   name: '玻璃风铃', desc: '透明的，雨天会映出窗灯',   price: 140 }
  ],
  views: [
    { id: 'city',       name: '雨夜都市', desc: '远处的灯一格一格亮着',       price: 0 },
    { id: 'lighthouse', name: '海边灯塔', desc: '很慢的光束扫过海面',         price: 70 },
    { id: 'forest',     name: '雪夜山林', desc: '远山和一排安静的松树',       price: 95 },
    { id: 'train',      name: '夜间列车', desc: '窗外的树影和路灯慢慢往后退', price: 130 }
  ],
  pots: [
    { id: 'clay',    name: '粗陶盆',   desc: '摸起来有点糙，但透气', price: 0 },
    { id: 'celadon', name: '青瓷盆',   desc: '淡青色，接住一点月光', price: 60 },
    { id: 'glass',   name: '玻璃花房', desc: '能看见土里细小的根',   price: 100 }
  ],
  props: [
    { id: 'tea',   name: '一杯热茶',   desc: '放在窗台右边，一直冒很轻的烟', price: 45 },
    { id: 'milk',  name: '小碟热牛奶', desc: '猫路过时更容易停下来',         price: 55 },
    { id: 'vinyl', name: '小唱片机',   desc: '缓缓转着，纸飞机偶尔会落过来', price: 85 }
  ],
  species: [
    { id: 'hope',   name: '希望之树', seed: 0x5EED17, price: 0,   desc: '最先陪你的那一棵，随四季变色。', leaf: null, flower: null, fruit: null },
    { id: 'ginkgo', name: '窗边银杏', seed: 0x7A91C3, price: 120, desc: '叶子像一把把小扇子，泛着暖金。', leaf: ['#d8b44c', '#e6c660', '#c49d3a', '#edd174'], flower: '#f3df98', fruit: '#d4a34a' },
    { id: 'sakura', name: '夜樱',     seed: 0x3C82B5, price: 150, desc: '夜风里开出很淡的粉白花簇。',     leaf: ['#c996a4', '#dfafb9', '#b58492', '#ecc8d0'], flower: '#ffe4ec', fruit: '#d47c8e' },
    { id: 'lemon',  name: '小柠檬树', seed: 0x91D45E, price: 180, desc: '深绿叶间挂着亮黄的小果子。',     leaf: ['#4d7c49', '#5e8e56', '#3f6a3c', '#6e9c62'], flower: '#fff7d6', fruit: '#f2cf4e' },
    { id: 'pine',   name: '冬日雪松', seed: 0x2B6F88, price: 220, desc: '深青针叶，一年四季都很沉稳。',   leaf: ['#3d5c54', '#4b6e64', '#2f4b44', '#5c7e73'], flower: '#d9edf2', fruit: '#8c6b4a' }
  ],
  visitors: [
    { id: 'cat',     name: '窗台橘猫',   hint: '线索：点亮蜡烛 + 窗台摆上「小碟热牛奶」（或雨夜偶遇）',     keepsake: '一撮暖软的猫毛',     line: '猫翻了个身，尾巴搭在你手边。' },
    { id: 'sparrow', name: '躲雨麻雀',   hint: '线索：雨夜时「吹灭蜡烛」保持安静，它会落上横档',           keepsake: '一根灰色绒羽',       line: '麻雀抖了抖翅膀，蹭掉两滴水。' },
    { id: 'owl',     name: '夜枭',       hint: '线索：换上「雪夜山林」窗景（或星空夜吹灭蜡烛）',           keepsake: '一颗干松果',         line: '它歪头看了你三秒，慢慢闭上眼。' },
    { id: 'firefly', name: '萤火虫群',   hint: '线索：挂上「铜铃铛/玻璃风铃」+ 混音台调高「夏夜虫鸣」',    keepsake: '发微光的空玻璃瓶',   line: '几只萤火虫绕着树梢转了一圈。' },
    { id: 'plane',   name: '折纸飞机',   hint: '线索：窗台摆上「小唱片机」+ 切换「深夜木吉他/温暖电台」',  keepsake: '写着半句话的折痕纸', line: '不知哪扇窗飞来的纸飞机，安静停着。' },
    { id: 'snowman', name: '窗角小雪人', hint: '线索：落雪天，或切到「冬」季并点亮蜡烛',                     keepsake: '一颗不会化的冰晶',   line: '很小一个雪人，眼睛是两粒黑籽。' }
  ],
  musicStyles: [
    { id: 'piano',    name: '雨夜钢琴', desc: '缓慢而留白的五声琴音' },
    { id: 'musicbox', name: '旧八音盒', desc: '清透微凉的高音叮咚声' },
    { id: 'guitar',   name: '深夜吉他', desc: '温暖轻柔的指弹分解和弦' },
    { id: 'radio',    name: '温暖电台', desc: 'Lo-fi 柔雾电钢慢和弦' }
  ],
  moods: [
    { id: 'calm',  label: '平静',   rainMul: 1.0,  warmMul: 1.0 },
    { id: 'tired', label: '有点累', rainMul: 0.72, warmMul: 1.28 },
    { id: 'happy', label: '挺开心', rainMul: 0.55, warmMul: 1.15 },
    { id: 'awake', label: '睡不着', rainMul: 1.15, warmMul: 0.85 }
  ],
  seasons: {
    spring: { name: '春', tag: '春花', leaf: ['#8fbb7c', '#a3ca8c', '#7aa567', '#b4d09b'], flower: '#f1c6d1', snow: false, bloom: true, fruit: false },
    summer: { name: '夏', tag: '夏绿', leaf: ['#6b8a55', '#7b9a62', '#5d7a4a', '#8aa56d'], flower: '#e8bcc8', snow: false, bloom: true, fruit: false },
    autumn: { name: '秋', tag: '秋果', leaf: ['#c09a4e', '#b5873c', '#a87b35', '#d0aa5e'], flower: '#e3b0b8', snow: false, bloom: false, fruit: true },
    winter: { name: '冬', tag: '冬雪', leaf: ['#7d8b78', '#8d9a86', '#6e7c6b', '#9aa693'], flower: '#dfb9c4', snow: true, bloom: false, fruit: false }
  },
  neighbors: [
    { id: 'cat',      name: '隔壁的猫', seed: 4471, g0: 430, line: '它的树快顶到窗框了，它也不管。' },
    { id: 'upstairs', name: '楼上的人', seed: 8823, g0: 250, line: '它的灯常常亮到很晚。' },
    { id: 'three',    name: '凌晨三点', seed: 1197, g0: 120, line: '刚种下不久，还很小。' }
  ]
};
