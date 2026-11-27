const store = require('../../utils/store');
const fmt = require('../../utils/format');
const files = require('../../utils/files');

Page({
  data: {
    role: 'owner',
    dish: null, badge: '', missText: '', photo: '', hasLink: false, link: '',
    presets: [], url: ''
  },

  onLoad(q) {
    this._id = Number(q.id);
  },

  onShow() {
    const st = store.get();
    const dish = st.dishes.find(x => x.id === this._id);
    if (!dish) { wx.navigateBack(); return; }
    const s = fmt.dishStatus(dish, st.fridge);
    const link = st.links[dish.name] || dish.tip || '';
    const presets = fmt.TUT_PRESETS.map(p => ({
      name: p[0],
      label: p[0] + '搜「' + dish.name + '」',
      url: p[1] + encodeURIComponent(dish.name)
    }));
    this.setData({
      role: st.role,
      friend: st.role === 'friend',
      dish: dish,
      catName: dish.cat || '未分类',
      ingText: (dish.ing || []).join(' · ') || '还没写食材',
      missText: s.ready ? '食材齐了' : '还差' + s.miss.join('、'),
      ready: s.ready,
      photo: st.photos[dish.name] || '',
      link: link, hasLink: !!link,
      linkHost: link ? fmt.hostOf(link) : '',
      presets: presets,
      url: link
    });
  },

  /* ---------- 照片 ---------- */
  changePhoto() {
    if (store.get().role === 'friend') { this.toast('只有主人能给菜换照片'); return; }
    files.pickPhoto().then(p => {
      if (!p) return;
      const photos = Object.assign({}, store.get().photos);
      photos[this.data.dish.name] = p;
      store.set({ photos });
      this.onShow();
      this.toast('照片已存进「' + this.data.dish.name + '」');
    });
  },
  clearPhoto() {
    const photos = Object.assign({}, store.get().photos);
    delete photos[this.data.dish.name];
    store.set({ photos });
    this.onShow();
    this.toast('已恢复成表情图标');
  },

  /* ---------- 教程链接 ---------- */
  onUrl(e) { this.setData({ url: e.detail.value }); },
  pickPreset(e) {
    this.setData({ url: e.currentTarget.dataset.url });
    this.toast('已生成搜索链接，点「保存」存进菜单');
  },
  saveLink() {
    const url = fmt.normUrl(this.data.url);
    if (url && !fmt.validUrl(url)) { this.toast('链接看起来不太对'); return; }
    const links = Object.assign({}, store.get().links);
    links[this.data.dish.name] = url;
    store.set({ links });
    this.onShow();
    this.toast(url ? '教程链接已存进这道菜' : '已清空教程链接');
  },
  clearLink() {
    const links = Object.assign({}, store.get().links);
    delete links[this.data.dish.name];
    store.set({ links });
    this.onShow();
    this.toast('已清除教程链接');
  },
  /* 个人主体无 web-view：复制链接去浏览器打开 */
  copyLink() {
    wx.setClipboardData({
      data: this.data.link,
      success: () => wx.showModal({
        title: '链接已复制',
        content: '去浏览器粘贴打开就能看教程啦（' + this.data.linkHost + '）',
        showCancel: false,
        confirmText: '好的'
      })
    });
  },

  /* ---------- 做这道 / 点这道 ---------- */
  cook() {
    if (store.get().role === 'friend') { this.toast('朋友可以点单，做饭交给主人吧'); return; }
    wx.navigateBack();
    this.toast('在菜单里点「做这道」就能打卡啦');
  },
  order() {
    const st = store.get();
    store.set({
      friendOrders: [{ dish: this.data.dish.name, icon: this.data.dish.emoji, timeText: '刚刚', status: '等接单' }]
        .concat(st.friendOrders)
    });
    this.toast('已点 · ' + this.data.dish.name);
  },

  toast(msg) {
    const t = this.selectComponent('#toast');
    if (t) t.show(msg);
  },

  goBack() { wx.navigateBack(); }
});
