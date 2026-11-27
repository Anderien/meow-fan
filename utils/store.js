/* 单一数据入口：文字数据走 storage；照片走文件（files.js），这里只存路径。
   之后接云开发：把 get/set 换成云数据库读写，页面代码不用动。 */
const KEY = 'miao_state_v1';

function today() {
  const d = new Date();
  return (d.getMonth() + 1) + '月' + d.getDate() + '日';
}

function genCode(p) {
  const s = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let o = '';
  for (let i = 0; i < 4; i++) o += s[Math.floor(Math.random() * s.length)];
  return 'MIAO-' + p + '-' + o;
}

/* 初始数据与原型一致 */
function seed() {
  return {
    name: '两个人的小厨房',
    entered: false,
    role: 'owner',        // owner | friend（单机演示；接云开发后由邀请码绑定真实账号）
    founder: true,
    codes: { friend: genCode('F'), owner: genCode('O') },
    members: [{ name: '你（发起人）', role: 'owner', via: '创建厨房' }],
    cats: ['荤菜', '素菜', '主食', '汤'],
    dishes: [
      { id: 1, name: '番茄炒蛋', emoji: '🍅', cat: '素菜', ing: ['番茄', '鸡蛋', '盐'], tip: '', times: 8, em: '做过 8 次 · 她最常做' },
      { id: 2, name: '葱油拌面', emoji: '🍜', cat: '主食', ing: ['小葱', '生抽', '糖'], tip: '', times: 3, em: '做过 3 次' },
      { id: 3, name: '番茄牛腩', emoji: '🥩', cat: '荤菜', ing: ['番茄', '牛腩', '生抽'], tip: '', times: 0, em: '没做过 · 阿May点了' },
      { id: 4, name: '蒜蓉青菜', emoji: '🥬', cat: '素菜', ing: ['青菜', '蒜', '盐'], tip: '', times: 5, em: '做过 5 次' },
      { id: 5, name: '蛋炒饭', emoji: '🍚', cat: '主食', ing: ['鸡蛋', '小葱', '盐'], tip: '', times: 12, em: '做过 12 次 · 深夜常客' },
      { id: 6, name: '香菇滑鸡', emoji: '🍗', cat: '荤菜', ing: ['鸡腿', '香菇', '淀粉'], tip: '', times: 0, em: '没做过' },
      { id: 7, name: '番茄蛋花汤', emoji: '🍲', cat: '汤', ing: ['番茄', '鸡蛋', '盐'], tip: '', times: 4, em: '做过 4 次 · 十分钟' }
    ],
    fridge: [
      { name: '番茄', qty: '3 个', cat: '蔬菜' },
      { name: '青菜', qty: '', cat: '蔬菜', low: true },
      { name: '小葱', qty: '1 把', cat: '蔬菜' },
      { name: '香菇', qty: '6 朵', cat: '蔬菜' },
      { name: '鸡蛋', qty: '6 个', cat: '肉蛋' },
      { name: '鸡腿', qty: '', cat: '肉蛋', low: true },
      { name: '蒜', qty: '1 头', cat: '调料' },
      { name: '生抽', qty: '半瓶', cat: '调料' },
      { name: '老抽', qty: '半瓶', cat: '调料' },
      { name: '盐', qty: '1 袋', cat: '调料' },
      { name: '糖', qty: '1 罐', cat: '调料' }
    ],
    orders: {
      pending: [
        { id: 1, who: '阿May', dish: '番茄牛腩', icon: '🥩', timeText: '昨天 21:30' },
        { id: 2, who: '小鹿', dish: '蛋炒饭', icon: '🍚', timeText: '今天 12:04' },
        { id: 3, who: '老周', dish: '葱油拌面', icon: '🍜', timeText: '今天 09:12' }
      ],
      accepted: [
        { dish: '蒜蓉青菜', icon: '🥬', who: '她', when: '今天做' },
        { dish: '葱油拌面', icon: '🍜', who: '他', when: '明天' }
      ],
      eaten: [
        { dish: '蛋炒饭', icon: '🍚', date: '11月23日' },
        { dish: '玉米排骨汤', icon: '🍲', date: '11月12日' }
      ]
    },
    friendOrders: [
      { dish: '番茄牛腩', icon: '🥩', timeText: '今天', status: '等接单' },
      { dish: '葱油拌面', icon: '🍜', timeText: '昨天', status: '已接单' }
    ],
    memories: [
      { name: '番茄牛腩', line: '11月24日 · 她做的', icon: '🍲', img: '' },
      { name: '葱油拌面', line: '11月20日 · 他做的', icon: '🍜', img: '' },
      { name: '玉米排骨汤', line: '11月12日 · 一起做的', icon: '🍲', img: '' },
      { name: '蛋炒饭', line: '11月3日 · 深夜', icon: '🍚', img: '' },
      { name: '蒜蓉青菜', line: '10月28日 · 他做的', icon: '🥬', img: '' },
      { name: '香菇滑鸡', line: '10月20日 · 她做的', icon: '🍗', img: '' }
    ],
    photos: {},           // 菜名 -> 本地图片路径
    links: {},            // 菜名 -> 教程链接
    catSkin: 13,          // 猫的花色：assets/cats/cat-01..18.png（13 = 新参考图第二排倒数第二只）
    todayPick: null,      // 今天抽的一桌：{ date, dishes: [荤/素/汤], shop: [顺手买的] }
    visited: [],          // 串门电话：去过的厨房 [{name, code, date}]
    ledger: []            // 买菜记账 [{item, amount, date}]
  };
}

let state = null;

function init() {
  try {
    const v = wx.getStorageSync(KEY);
    state = v && v.name ? v : seed();
  } catch (e) {
    state = seed();
  }
  /* 老数据没有汤时补一道，保证「一荤一素一汤」抽得起来 */
  if (state.dishes && state.dishes.length && !state.dishes.some(d => d.cat === '汤')) {
    const soup = seed().dishes.find(d => d.cat === '汤');
    if (soup) {
      state.dishes = state.dishes.concat([soup]);
      try { wx.setStorageSync(KEY, state); } catch (e) { /* 存不下也先用着 */ }
    }
  }
  /* 猫图整套换新后，旧的花色序号失效：统一回到新参考图第 13 只 */
  if (!state.catSkin || state.catSkin < 1 || state.catSkin > 18 || state.catSkin === 9) {
    state.catSkin = 13;
    try { wx.setStorageSync(KEY, state); } catch (e) { /* 存不下也先用着 */ }
  }
  return state;
}

function get() {
  if (!state) init();
  return state;
}

/* 浅合并写入并持久化；照片只存文件路径，storage 不会超限 */
function set(patch) {
  Object.assign(state, patch);
  try { wx.setStorageSync(KEY, state); } catch (e) { /* 空间不足时数据仍在内存里可用 */ }
  return state;
}

module.exports = { init, get, set, genCode, today };
