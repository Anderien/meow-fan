const store = require('../../utils/store');
const fmt = require('../../utils/format');
const files = require('../../utils/files');

const EMOJIS = ['🍲', '🍜', '🍚', '🥘', '🍗', '🥬', '🍅', '🍳'];

Page({
  data: {
    role: 'owner',
    cats: [],           // [{name, n}]
    activeCat: '全部',
    dishes: [],         // 展示用（含 ready/missText/photo/hasLink）
    sheetOpen: false, sheetView: '',
    emojis: EMOJIS,
    // 加菜表单
    aName: '', aIcon: '🍲', aCat: '', aIng: '', aTip: '', aPhoto: '',
    // 打卡表单
    cDish: null, cDate: '', cWho: '我做的', cPhoto: '', cNote: ''
  },

  onShow() {
    const st = store.get();
    const cats = ['全部'].concat(st.cats).map(name => ({
      name: name,
      n: name === '全部' ? st.dishes.length : st.dishes.filter(d => d.cat === name).length
    }));
    const fridgeNames = {};
    st.fridge.forEach(x => { fridgeNames[x.name] = true; });
    const dishes = st.dishes.map(d => {
      const s = fmt.dishStatus(d, st.fridge);
      return {
        id: d.id, name: d.name, emoji: d.emoji, cat: d.cat, ing: d.ing, em: d.em,
        ready: s.ready,
        missText: s.ready ? '食材齐了' : '还差' + s.miss.join('、'),
        photo: st.photos[d.name] || '',
        hasLink: !!(st.links[d.name] || d.tip)
      };
    });
    this.setData({
      role: st.role,
      friend: st.role === 'friend',
      cats, dishes,
      aCat: st.cats[0] || '素菜'
    });
    const bar = this.getTabBar && this.getTabBar();
    if (bar) bar.setData({ selected: 2, friend: st.role === 'friend' });
    this.setData({
      readyCount: dishes.filter(d => d.ready).length,
      shownCount: this.shown().length
    });
  },

  switchCat(e) {
    this.setData({ activeCat: e.currentTarget.dataset.cat, shownCount: this.shown().length });
  },
  shown() {
    const c = this.data.activeCat;
    return this.data.dishes.filter(d => c === '全部' || d.cat === c);
  },

  /* ---------- 加新分类 ---------- */
  addCat() {
    if (store.get().role === 'friend') { this.toast('只有主人能加新分类'); return; }
    wx.showModal({
      title: '新分类',
      editable: true,
      placeholderText: '分类名，比如 面食',
      success: res => {
        if (!res.confirm || !res.content || !res.content.trim()) return;
        const st = store.get();
        const name = res.content.trim().slice(0, 8);
        if (st.cats.indexOf(name) >= 0) { this.toast('已经有这个分类啦'); return; }
        store.set({ cats: st.cats.concat([name]) });
        this.onShow();
        this.setData({ activeCat: name });
        this.toast('新分类 · ' + name);
      }
    });
  },

  /* ---------- 加菜弹层 ---------- */
  openAdd() {
    if (store.get().role === 'friend') { this.toast('只有主人能加菜'); return; }
    const st = store.get();
    this.setData({
      sheetOpen: true, sheetView: 'add',
      aName: '', aIcon: '🍲', aCat: st.cats[0] || '素菜', aIng: '', aTip: '', aPhoto: ''
    });
  },
  pickIcon(e) { this.setData({ aIcon: e.currentTarget.dataset.e }); },
  pickACat(e) { this.setData({ aCat: e.currentTarget.dataset.c }); },
  onAName(e) { this.setData({ aName: e.detail.value }); },
  onAIng(e) { this.setData({ aIng: e.detail.value }); },
  onATip(e) { this.setData({ aTip: e.detail.value }); },
  pickAPhoto() {
    files.pickPhoto().then(p => { if (p) this.setData({ aPhoto: p }); });
  },
  addDone() {
    const d = this.data;
    const name = d.aName.trim();
    if (!name) { this.toast('先起个菜名'); return; }
    const st = store.get();
    if (st.dishes.some(x => x.name === name)) { this.toast('菜单里已经有这道菜啦'); return; }
    let tip = fmt.normUrl(d.aTip);
    if (tip && !fmt.validUrl(tip)) { this.toast('教程链接看起来不太对'); return; }
    const dish = {
      id: Date.now(), name, emoji: d.aIcon, cat: d.aCat,
      ing: fmt.splitIng(d.aIng), tip,
      times: 0, em: '新加的 · 还没做过'
    };
    const photos = Object.assign({}, st.photos);
    if (d.aPhoto) photos[name] = d.aPhoto;
    store.set({ dishes: st.dishes.concat([dish]), photos });
    this.setData({ sheetOpen: false });
    this.onShow();
    this.toast('已加进菜单 · ' + name);
  },

  /* ---------- 打卡（做这道） ---------- */
  startCook(e) {
    if (store.get().role === 'friend') { this.toast('朋友可以点单，做饭交给主人吧'); return; }
    const dish = store.get().dishes.find(x => x.id === e.currentTarget.dataset.id);
    if (!dish) return;
    this.setData({
      sheetOpen: true, sheetView: 'cook',
      cDish: dish, cDate: '今天 · ' + fmt.todayText(),
      cWho: '我做的', cPhoto: '', cNote: ''
    });
  },
  pickCWho(e) { this.setData({ cWho: e.currentTarget.dataset.w }); },
  pickCNote(e) { this.setData({ cNote: e.detail.value }); },
  pickCPhoto() {
    files.pickPhoto().then(p => { if (p) this.setData({ cPhoto: p }); });
  },
  cookDone() {
    const d = this.data;
    if (!d.cDish) return;
    const st = store.get();
    const line = [fmt.todayText(), d.cWho, d.cNote.trim()].filter(Boolean).join(' · ');
    const memories = [{ name: d.cDish.name, line, icon: d.cPhoto ? '' : d.cDish.emoji, img: d.cPhoto }]
      .concat(st.memories).slice(0, 12);
    const dishes = st.dishes.map(x => {
      if (x.id !== d.cDish.id) return x;
      const times = x.times + 1;
      return Object.assign({}, x, { times, em: '做过 ' + times + ' 次' });
    });
    store.set({ memories, dishes });
    this.setData({ sheetOpen: false });
    this.onShow();
    this.toast('已记进回忆 · ' + d.cDish.name);
  },

  /* ---------- 点这道（朋友） ---------- */
  orderDish(e) {
    const dish = store.get().dishes.find(x => x.id === e.currentTarget.dataset.id);
    if (!dish) return;
    const st = store.get();
    store.set({
      friendOrders: [{ dish: dish.name, icon: dish.emoji, timeText: '刚刚', status: '等接单' }].concat(st.friendOrders)
    });
    this.toast('已点 · ' + dish.name);
  },

  /* ---------- 进详情 / 换照片 ---------- */
  openDetail(e) {
    wx.navigateTo({ url: '/pages/detail/detail?id=' + e.currentTarget.dataset.id });
  },
  pickDishPhoto(e) {
    if (store.get().role === 'friend') { this.toast('只有主人能给菜换照片'); return; }
    const name = e.currentTarget.dataset.name;
    files.pickPhoto().then(p => {
      if (!p) return;
      const photos = Object.assign({}, store.get().photos);
      photos[name] = p;
      store.set({ photos });
      this.onShow();
      this.toast('照片已存进「' + name + '」');
    });
  },
  noop() { /* 挡住卡片点击穿透 */ },

  toast(msg) {
    const t = this.selectComponent('#toast');
    if (t) t.show(msg);
  }
});
