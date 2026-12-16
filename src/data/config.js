export const CONFIG = {
  maxGrowth: 620,
  stages: [
    { name: '种子', at: 0 },
    { name: '芽',   at: 12 },
    { name: '小苗', at: 70 },
    { name: '小树', at: 150 },
    { name: '开花', at: 270 },
    { name: '结果', at: 420 },
    { name: '参天', at: 620 }
  ],
  gain: { water: 14, wish: 10, letter: 4, echo: 6, focusPer5: 3 },
  glimmer: {
    water: 4, wish: 5, open: 2, letter: 4, nbr: 3, gift: 5,
    echoDone: 6, echoTry: 3, capsule: 8, focusPer5: 3
  },
  maxWishLength: 60,
  price: { season: 60 }
};

export const STAGE_UP_TEXT = {
  '芽': '土里冒出一点绿。',
  '小苗': '它开始往窗户那边伸。',
  '小树': '现在它有小树的形状了。',
  '开花': '它开花了，风一吹就掉两瓣。',
  '结果': '枝上结了很小很小的果子。',
  '参天': '它长得比窗子还高了。'
};
