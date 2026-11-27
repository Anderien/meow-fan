const store = require('../../utils/store');
const fmt = require('../../utils/format');
const files = require('../../utils/files');

Page({
  data: {
    role: 'owner',
    memories: [], total: 0,
    sheetOpen: false,
    mPhoto: '', mName: '', mWho: '我做的', mNote: '',
    lbOpen: false, lbIndex: -1, lbIcon: '', lbImg: '', lbCap: ''
  },

  onShow() {
    const st = store.get();
    this.setData({
      role: st.role,
      friend: st.role === 'friend',
      memories: st.memories,
      total: st.memories.length
    });
    const bar = this.getTabBar && this.getTabBar();
    if (bar) bar.setData({ selected: 3, friend: st.role === 'friend' });
  },

  /* ---------- 加一张回忆 ---------- */
  openAdd() {
    if (store.get().role === 'friend') { this.toast('只有主人能加回忆'); return; }
    this.setData({ sheetOpen: true, mPhoto: '', mName: '', mWho: '我做的', mNote: '' });
  },
  pickMPhoto() {
    files.pickPhoto().then(p => { if (p) this.setData({ mPhoto: p }); });
  },
  onMName(e) { this.setData({ mName: e.detail.value }); },
  onMNote(e) { this.setData({ mNote: e.detail.value }); },
  pickMWho(e) { this.setData({ mWho: e.currentTarget.dataset.w }); },
  memDone() {
    const d = this.data;
    const name = d.mName.trim() || '一顿饭';
    const line = [fmt.todayText(), d.mWho, d.mNote.trim()].filter(Boolean).join(' · ');
    const st = store.get();
    store.set({ memories: [{ name, line, icon: d.mPhoto ? '' : '🍲', img: d.mPhoto }].concat(st.memories).slice(0, 12) });
    this.setData({ sheetOpen: false });
    this.onShow();
    this.toast('贴进回忆墙啦 · ' + name);
  },
  closeSheet() { this.setData({ sheetOpen: false }); },

  /* ---------- 大图预览 / 删除 ---------- */
  openLb(e) {
    const i = e.currentTarget.dataset.i;
    const m = this.data.memories[i];
    this.setData({
      lbOpen: true, lbIndex: i,
      lbImg: m.img || '', lbIcon: m.icon || '🍲',
      lbCap: m.name + (m.line ? ' · ' + m.line : '')
    });
  },
  closeLb() { this.setData({ lbOpen: false, lbIndex: -1 }); },
  delLb() {
    if (store.get().role === 'friend') { this.toast('只有主人能删回忆'); return; }
    const i = this.data.lbIndex;
    if (i < 0) return;
    const st = store.get();
    files.removePhoto(st.memories[i].img);
    store.set({ memories: st.memories.filter((x, j) => j !== i) });
    this.closeLb();
    this.onShow();
    this.toast('已删掉这张回忆');
  },
  stop() { /* 挡住冒泡 */ },

  noop() {},

  toast(msg) {
    const t = this.selectComponent('#toast');
    if (t) t.show(msg);
  }
});
