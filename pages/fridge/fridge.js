const store = require('../../utils/store');
const fmt = require('../../utils/format');
const files = require('../../utils/files');

const ING_CATS = ['蔬菜', '肉蛋', '调料', '其他'];
const ING_ICON = { '蔬菜': '🥬', '肉蛋': '🥚', '调料': '🫙', '其他': '🧺' };

/* 常见食材的 emoji，认不出的退回分类图标 */
const EMOJI = {
  番茄: '🍅', 青菜: '🥬', 小葱: '🌿', 香菇: '🍄', 白菜: '🥬', 土豆: '🥔',
  胡萝卜: '🥕', 洋葱: '🧅', 青椒: '🫑', 萝卜: '🥕', 豆腐: '🍚',
  鸡蛋: '🥚', 鸡腿: '🍗', 牛腩: '🥩', 排骨: '🍖', 猪肉: '🥓', 鱼: '🐟', 虾: '🦐',
  牛奶: '🥛', 奶酪: '🧀', 蒜: '🧄', 生抽: '🫙', 老抽: '🫙', 盐: '🧂', 糖: '🍬',
  醋: '🫙', 油: '🫙', 米: '🍚', 面: '🍜', 米饭: '🍚'
};

Page({
  data: {
    role: 'owner',
    shelves: [], doorRacks: [[], []], total: 0,
    ingCats: ING_CATS.concat('__custom'), customOpen: false, customName: '', ingIcons: ING_ICON,
    sheetOpen: false, sheetView: '',
    iName: '', iQty: '', iCat: ING_CATS[0],
    recPhoto: '', recItems: [], recCustom: '', recEmpty: '',
    todayPick: null, shopText: '', reel: [], drawing: false
  },

  onShow() {
    const st = store.get();
    // 自定义分类：不在固定三样里的 cat 都算，跟着食材存取
    const base = ['蔬菜', '肉蛋', '调料'];
    const extra = [];
    st.fridge.forEach(x => {
      if (x.cat && base.indexOf(x.cat) < 0 && x.cat !== '其他' && extra.indexOf(x.cat) < 0) extra.push(x.cat);
    });
    // 冰箱内页：内胆层 = 蔬菜/肉蛋 + 自定义分类（有「其他」也占一层），调料放门上两排搁架
    const items = st.fridge.map(x => Object.assign({}, x, { emoji: EMOJI[x.name] || ING_ICON[x.cat] || '🧺' }));
    const pickCat = c => items.filter(x => x.cat === c);
    const doorItems = pickCat('调料');
    const half = Math.ceil(doorItems.length / 2);
    const shelfCats = ['蔬菜', '肉蛋'].concat(extra);
    if (pickCat('其他').length) shelfCats.push('其他');
    this.setData({
      role: st.role,
      friend: st.role === 'friend',
      ingCats: base.concat(extra, ['其他', '__custom']),
      shelves: shelfCats.map(cat => ({ cat, items: pickCat(cat) })),
      doorRacks: [doorItems.slice(0, half), doorItems.slice(half)],
      total: st.fridge.length,
      todayPick: st.todayPick && st.todayPick.date === fmt.todayText() ? st.todayPick : null
    });
    const pick = this.data.todayPick;
    this.setData({ shopText: pick && pick.shop ? pick.shop.join('、') : '' });
  },

  guard() {
    if (store.get().role === 'friend') { this.toast('只有主人能改冰箱'); return false; }
    return true;
  },

  /* ---------- 手动添加 ---------- */
  openIng() {
    if (!this.guard()) return;
    this.setData({ sheetOpen: true, sheetView: 'ing', iName: '', iQty: '', iCat: ING_CATS[0], customOpen: false, customName: '' });
  },
  onIName(e) { this.setData({ iName: e.detail.value }); },
  onIQty(e) { this.setData({ iQty: e.detail.value }); },
  pickICat(e) {
    const c = e.currentTarget.dataset.c;
    if (c === '__custom') { this.setData({ customOpen: true }); return; }
    this.setData({ iCat: c, customOpen: false });
  },
  onCustomName(e) { this.setData({ customName: e.detail.value }); },
  confirmCustom() {
    const name = (this.data.customName || '').trim().slice(0, 6);
    if (!name) { this.toast('先写个分类名'); return; }
    // 新分类的 chip 立刻出现在列表里（插在「其他」前面）
    const cats = this.data.ingCats.slice();
    if (cats.indexOf(name) < 0) cats.splice(cats.indexOf('其他'), 0, name);
    this.setData({ iCat: name, customOpen: false, customName: '', ingCats: cats });
  },
  ingDone() {
    const name = this.data.iName.trim();
    if (!name) { this.toast('先写个食材名'); return; }
    const st = store.get();
    if (st.fridge.some(x => x.name === name)) { this.toast('冰箱里已经有啦'); return; }
    store.set({ fridge: st.fridge.concat([{ name, qty: this.data.iQty.trim() || '1 份', cat: this.data.iCat }]) });
    this.setData({ sheetOpen: false });
    this.onShow();
    this.toast('已放进冰箱 · ' + name);
  },

  /* ---------- 拍小票（演示识别；接 OCR 时替换 format.REC_SAMPLE 的来源） ---------- */
  openReceipt() {
    if (!this.guard()) return;
    this.setData({
      sheetOpen: true, sheetView: 'receipt',
      recPhoto: '', recItems: [], recCustom: '',
      recEmpty: '先拍一张小票，会认出买的东西；也可以自己在下面加。'
    });
  },
  pickRecPhoto() {
    files.pickPhoto().then(p => {
      if (!p) return;
      const items = fmt.REC_SAMPLE.map(x => Object.assign({}, x, { on: true }));
      this.setData({
        recPhoto: p, recItems: items,
        recEmpty: '共 ' + items.length + ' 样，勾好再确认；没认出来的可以在下面补。'
      });
      this.toast('认出 ' + items.length + ' 样，勾一下再确认');
    });
  },
  toggleRec(e) {
    const i = e.currentTarget.dataset.i;
    const items = this.data.recItems.slice();
    items[i].on = !items[i].on;
    this.setData({ recItems: items });
  },
  onRecCustom(e) { this.setData({ recCustom: e.detail.value }); },
  recAdd() {
    const v = this.data.recCustom.trim();
    if (!v) { this.toast('先写个名字'); return; }
    const items = this.data.recItems.concat([{ name: v, qty: '1 份', cat: fmt.recGuess(v), on: true }]);
    this.setData({ recItems: items, recCustom: '' });
    this.toast('加进来了 · ' + v);
  },
  recDone() {
    const picked = this.data.recItems.filter(x => x.on);
    if (!picked.length) { this.toast('还没勾选要加的东西'); return; }
    const st = store.get();
    const names = {};
    st.fridge.forEach(x => { names[x.name] = true; });
    const fresh = picked.filter(x => !names[x.name]);
    if (!fresh.length) { this.toast('这些冰箱里都有啦'); return; }
    store.set({ fridge: st.fridge.concat(fresh.map(x => ({ name: x.name, qty: x.qty, cat: x.cat }))) });
    this.setData({ sheetOpen: false });
    this.onShow();
    this.toast('已加入冰箱 · ' + fresh.length + ' 样');
  },

  /* ---------- 抽一桌：一荤一素一汤 ---------- */
  draw() {
    this.clearDraw();
    const st = store.get();
    const combo = fmt.pickCombo(st.dishes, st.fridge);
    if (combo.every(x => x.empty)) { this.toast('菜单里还没有能配的菜'); return; }
    this.combo = combo;
    this.pools = combo.map((x, i) => {
      const all = st.dishes.filter(d => d.cat === fmt.MEAL_SLOTS[i]);
      return (all.length ? all : [x]).map(d => ({ name: d.name, emoji: d.emoji }));
    });
    this.tick = 0;
    this.setData({ sheetOpen: true, sheetView: 'draw', drawing: true, reel: this.reelAt(0) });
    this.timer = setInterval(() => {
      this.tick++;
      this.setData({ reel: this.reelAt(this.tick) });
      if (this.tick >= 18) this.finishDraw();
    }, 70);
  },

  /* 每 70ms 刷一帧；荤 10 帧停、素 14、汤 18 */
  reelAt(tick) {
    return this.combo.map((c, i) => {
      if (c.empty) return { cat: c.cat, id: 0, name: c.name, emoji: c.emoji, miss: [], empty: true, spinning: false };
      if (tick >= 10 + i * 4) return { cat: c.cat, id: c.id, name: c.name, emoji: c.emoji, miss: c.miss, spinning: false };
      const pool = this.pools[i];
      const r = pool[Math.floor(Math.random() * pool.length)];
      return { cat: c.cat, id: 0, name: r.name, emoji: r.emoji, miss: [], spinning: true };
    });
  },

  finishDraw() {
    this.clearDraw();
    const shop = [];
    this.combo.forEach(x => x.miss.forEach(m => { if (shop.indexOf(m) < 0) shop.push(m); }));
    const pick = { date: fmt.todayText(), dishes: this.combo, shop: shop };
    store.set({ todayPick: pick });
    this.setData({ drawing: false, todayPick: pick, shopText: shop.join('、'), reel: this.reelAt(18) });
  },

  clearDraw() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  },

  openDish(e) {
    if (this.data.drawing) return;
    const id = e.currentTarget.dataset.id;
    if (!id) { wx.switchTab({ url: '/pages/menu/menu' }); return; }
    wx.navigateTo({ url: '/pages/detail/detail?id=' + id });
  },

  closeSheet() {
    this.clearDraw();
    this.setData({ sheetOpen: false, drawing: false });
  },

  onUnload() { this.clearDraw(); },

  goBack() {
    wx.navigateBack({
      fail: () => wx.switchTab({ url: '/pages/kitchen/kitchen' })
    });
  },

  toast(msg) {
    const t = this.selectComponent('#toast');
    if (t) t.show(msg);
  }
});
