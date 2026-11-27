/* 纯函数工具：日期、链接、缺料判断 */

function todayText() {
  const d = new Date();
  return (d.getMonth() + 1) + '月' + d.getDate() + '日';
}

function normUrl(s) {
  s = (s || '').trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  return s;
}

function hostOf(u) {
  const m = /^https?:\/\/([^/?#]+)/i.exec(u || '');
  return m ? m[1].replace(/^www\./, '') : '教程页面';
}

/* 菜谱食材链接是否合法（保存前校验） */
function validUrl(u) {
  return /^https?:\/\/[^/\s]+\.[^/\s]+/i.test(u || '');
}

function splitIng(s) {
  return (s || '').split(/[,，、\s]+/).filter(Boolean);
}

/* 缺料判断：dish.ing 里不在冰箱清单的 */
function dishStatus(dish, fridge) {
  const have = {};
  (fridge || []).forEach(x => { have[x.name] = true; });
  const miss = (dish.ing || []).filter(x => !have[x]);
  return { ready: miss.length === 0, miss: miss };
}

/* 今天的食谱：一荤一素一汤。先挑食材齐的；某一类没有齐的，才允许“差一样”的菜。 */
const MEAL_SLOTS = ['荤菜', '素菜', '汤'];

function pickCombo(dishes, fridge, rng) {
  const r = rng || Math.random;
  return MEAL_SLOTS.map(cat => {
    const pool = (dishes || [])
      .filter(d => d.cat === cat)
      .map(d => ({ d: d, s: dishStatus(d, fridge) }))
      .filter(x => x.s.ready || x.s.miss.length === 1);
    const ready = pool.filter(x => x.s.ready);
    const use = ready.length ? ready : pool;
    if (!use.length) return { cat: cat, id: 0, name: '还没着落', emoji: '·', miss: [], empty: true };
    const p = use[Math.floor(r() * use.length)];
    return { cat: cat, id: p.d.id, name: p.d.name, emoji: p.d.emoji, miss: p.s.miss };
  });
}

/* 小票"识别"：原型为演示假数据，接 OCR 时只改这一个函数 */
const REC_SAMPLE = [
  { name: '番茄', qty: '4 个', cat: '蔬菜' },
  { name: '鸡蛋', qty: '10 个', cat: '肉蛋' },
  { name: '牛腩', qty: '1 盒', cat: '肉蛋' },
  { name: '小葱', qty: '1 把', cat: '蔬菜' },
  { name: '生抽', qty: '1 瓶', cat: '调料' }
];

function recGuess(name) {
  if (/番茄|青菜|葱|菜|菇|瓜|萝卜|土豆|笋/.test(name)) return '蔬菜';
  if (/蛋|肉|牛|鸡|鱼|虾|奶|排/.test(name)) return '肉蛋';
  if (/油|盐|糖|酱|醋|生抽|老抽|料|粉|淀/.test(name)) return '调料';
  return '其他';
}

/* 教程预设（个人主体无 web-view，链接走复制） */
const TUT_PRESETS = [
  ['下厨房', 'https://www.xiachufang.com/search/?keyword='],
  ['B站', 'https://search.bilibili.com/all?keyword='],
  ['豆果', 'https://www.douguo.com/search?keyword='],
  ['小红书', 'https://www.xiaohongshu.com/search_result?keyword=']
];

module.exports = { todayText, normUrl, hostOf, validUrl, splitIng, dishStatus, REC_SAMPLE, recGuess, TUT_PRESETS, MEAL_SLOTS, pickCombo };
