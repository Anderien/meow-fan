const store = require('../../utils/store');
const fmt = require('../../utils/format');
const files = require('../../utils/files');

/* 猫的巡游参数：参考图地毯上的活动范围（60ms 一帧） */
const CAT = { MIN: 92, MAX: 298, BASE_Y: 586, HALF_W: 62, TOP_OFF: -57 };

/* 邀请码格式与入口页一致 */
const CODE_RE = /^MIAO-[FO]-[A-HJ-NP-Z2-9]{4}$/;

/* 演示识别的小票金额；接 OCR 时把这里换成真识别结果 */
const REC_MONEY = [
  { name: '番茄', amount: 6.8 },
  { name: '鸡蛋', amount: 15.9 },
  { name: '小葱', amount: 2 }
];

Page({
  data: {
    s: 1, headTop: 40,
    role: 'owner',
    name: '两个人的小厨房',
    codes: { friend: '', owner: '' },
    members: [],
    joinMsg: '',
    sheetOpen: false, sheetView: '',
    fridgeAnim: false, fridgeOpen: false,
    fx: '',
    // 猫
    catL: 134, catT: 595, catR: 0,
    catSkin: 9, catSrc: '/assets/cats/cat-09.png', catSkins: [],
    // 记账：日历 + 小票识别
    calMonth: '', calCells: [], calSel: 0,
    ledgerView: [], calDaySum: 0,
    recScan: [], recN: 0,
    hotL: 160, hotT: 604
  },

  onLoad() {
    const catSkins = [];
    for (let i = 1; i <= 18; i++) {
      catSkins.push({ i, src: '/assets/cats/cat-' + ('0' + i).slice(-2) + '.png' });
    }
    this.setData({ catSkins });
    this.applyState();
    this.fit();
    this._cat = { x: 196, dir: 1, tx: 196, mode: 'idle', until: 30, t: 0, jump: 0 };
    this.startCat();
    this.startFx();
  },

  /* ---------- 家具动效：20s 一轮轮流登场 ---------- */
  startFx() {
    this.stopFx();
    this._fxN = 0;
    this.setData({ fx: 'pot' });
    this._fxTimer = setInterval(() => {
      this._fxN = (this._fxN + 1) % 6;
      this.setData({ fx: ['pot', 'phone', 'frame', 'cal', 'fridge', ''][this._fxN] });
    }, 4000);
  },
  stopFx() {
    if (this._fxTimer) { clearInterval(this._fxTimer); this._fxTimer = null; }
  },

  onShow() {
    this.applyState();
    // 自愈：任何半途状态（没跳成页 / 返回时残留的门动画层）都清掉
    this._going = false;
    if (this.data.fridgeAnim || this.data.fridgeOpen) {
      this.setData({ fridgeAnim: false, fridgeOpen: false });
    }
    const bar = this.getTabBar && this.getTabBar();
    if (bar) {
      bar.setData({ selected: 0, friend: store.get().role === 'friend' });
      // 底部导航「我」跳转过来时自动打开厨房与成员弹层
      if (bar.data.pendingRole) {
        bar.setData({ pendingRole: false });
        this.openSheet('role');
      }
    }
    if (this._cat) this.startCat();
    if (!this._fxTimer) this.startFx();
  },

  onHide() { this.stopCat(); this.stopFx(); },
  onUnload() { this.stopCat(); this.stopFx(); },

  onResize() { this.fit(); },

  applyState() {
    const st = store.get();
    const skin = st.catSkin || 9;
    this.setData({
      role: st.role,
      name: st.name,
      founder: st.founder,
      codes: st.codes,
      members: st.members,
      friend: st.role === 'friend',
      catSkin: skin,
      catSrc: '/assets/cats/cat-' + ('0' + skin).slice(-2) + '.png',
      visited: st.visited || [],
      ledger: st.ledger || [],
      catSay: this.buildCatSay(st)
    });
    this.buildCal();
    this.updateLedgerView();
  },

  /* 「猫说」：按当前冰箱/点单/记账/回忆随机生成三句，别写死成跟数据对不上的假话 */
  buildCatSay(st) {
    const pick = a => a[Math.floor(Math.random() * a.length)];
    const low = (st.fridge || []).filter(x => x.low);
    const pending = (st.orders && st.orders.pending) || [];
    const month = store.today().split('月')[0] + '月';
    const monthSum = (st.ledger || [])
      .filter(x => (x.date || '').indexOf(month) === 0)
      .reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const say = [];

    if (low.length) {
      const n = pick(low).name;
      say.push({ t: pick(['{n}快没了，记得补', '{n}只剩个底了', '冰箱里的{n}该补货了']).replace('{n}', n), tag: '提醒' });
    } else {
      say.push({ t: pick(['冰箱里菜都齐着，今天想做点什么', '冰箱挺满的，挑一样先做吧']), tag: '冰箱' });
    }

    if (pending.length) {
      const o = pick(pending);
      say.push({ t: pick(['{w}点了{d}，还等着呢', '{d}是{w}点的，接不接？']).replace('{w}', o.who).replace('{d}', o.dish), tag: o.timeText });
    } else {
      say.push({ t: '今天还没人点单，你说了算', tag: '点单' });
    }

    if (monthSum) {
      const sum = Math.round(monthSum * 100) / 100;
      say.push({ t: pick(['这个月买菜花了 {s} 元', '记账本上这个月已经 {s} 元']).replace('{s}', sum), tag: month });
    } else if ((st.memories || []).length) {
      const ms = st.memories;
      say.push({ t: pick(['回忆墙上挂着 {n} 张了', '最近一张是{m}，还记得吗']).replace('{n}', ms.length).replace('{m}', ms[0].name), tag: '回忆' });
    }
    return say;
  },

  /* ---------- 记账日历（月份只存「11月」，不带年份，周几按当前年算） ---------- */
  buildCal() {
    const month = this.data.calMonth || (store.today().split('月')[0] + '月');
    const y = new Date().getFullYear();
    const m = parseInt(month, 10);
    const off = (new Date(y, m - 1, 1).getDay() + 6) % 7; // 周一开头
    const days = new Date(y, m, 0).getDate();
    const byDay = {};
    (store.get().ledger || []).forEach(x => {
      if ((x.date || '').indexOf(month) === 0) {
        const d = parseInt(x.date.slice(month.length), 10);
        byDay[d] = (byDay[d] || 0) + (Number(x.amount) || 0);
      }
    });
    const cells = [];
    for (let i = 0; i < off; i++) cells.push({ blank: true });
    for (let d = 1; d <= days; d++) cells.push({ d, sum: byDay[d] || 0 });
    this.setData({ calMonth: month, calCells: cells });
  },
  calShift(e) {
    const nm = parseInt(this.data.calMonth, 10) + Number(e.currentTarget.dataset.d);
    if (nm < 1 || nm > 12) return;
    this.setData({ calMonth: nm + '月', calSel: 0 });
    this.buildCal();
    this.updateLedgerView();
  },
  tapCalDay(e) {
    const d = e.currentTarget.dataset.d;
    if (!d) return; // 空格
    this.setData({ calSel: this.data.calSel === d ? 0 : d });
    this.updateLedgerView();
  },
  updateLedgerView() {
    const all = store.get().ledger || [];
    const d = this.data.calSel;
    const view = d ? all.filter(x => x.date === this.data.calMonth + d + '日') : all;
    const daySum = view.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const monthSum = all
      .filter(x => (x.date || '').indexOf(this.data.calMonth) === 0)
      .reduce((s, x) => s + (Number(x.amount) || 0), 0);
    this.setData({
      ledgerView: view,
      calDaySum: Math.round(daySum * 100) / 100,
      ledgerMonth: this.data.calMonth,
      ledgerTotal: Math.round(monthSum * 100) / 100
    });
  },

  /* ---------- 拍小票记金额（演示识别；接 OCR 时替换 REC_MONEY 来源） ---------- */
  pickRecScan() {
    files.pickPhoto().then(p => {
      if (!p) return;
      this.setData({ recScan: REC_MONEY.map(x => Object.assign({}, x, { on: true })), recN: REC_MONEY.length });
      this.toast('认出 ' + REC_MONEY.length + ' 笔，勾好再记');
    });
  },
  toggleRecScan(e) {
    const i = e.currentTarget.dataset.i;
    const recScan = this.data.recScan.slice();
    recScan[i].on = !recScan[i].on;
    this.setData({ recScan, recN: recScan.filter(x => x.on).length });
  },
  recScanDone() {
    const picked = this.data.recScan.filter(x => x.on);
    if (!picked.length) { this.toast('先勾上要记的'); return; }
    const st = store.get();
    const ledger = picked.map(x => ({ item: x.name, amount: x.amount, date: store.today() })).concat(st.ledger || []);
    store.set({ ledger });
    this.setData({ recScan: [], recN: 0 });
    this.applyState();
    this.toast('记好了 ' + picked.length + ' 笔');
  },

  /* 覆盖式适配：按更长的边缩放，画布铺满屏幕，超出裁掉（原点在顶部）
     底部先扣掉自定义 tabBar（6+44+6+2 ≈ 58px）加安全区，猫脚和地毯才不会被导航挡住
     shortcut: 极短屏（如 SE）宽高比 > 390:800，宽度项仍会裁掉底部约 150px，猫脚可能压到导航上 */
  fit() {
    const info = wx.getWindowInfo();
    const safeB = info.safeArea ? Math.max(0, info.windowHeight - info.safeArea.bottom) : 0;
    const usableH = info.windowHeight - 58 - safeB;
    const s = Math.max(info.windowWidth / 390, usableH / 800);
    let headTop = 40;
    try {
      const cap = wx.getMenuButtonBoundingClientRect();
      headTop = Math.max(12, (cap.bottom + 6) / s);
    } catch (e) { /* 拿不到胶囊位置就用默认值 */ }
    this.setData({ s, headTop });
  },

  /* ---------- 猫 ---------- */
  startCat() {
    this.stopCat();
    this._timer = setInterval(() => this.catFrame(), 60);
  },
  stopCat() {
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
  },
  catFrame() {
    const c = this._cat;
    c.t++;
    let bob, sway;
    if (c.mode === 'walk') {
      const d = c.tx - c.x;
      if (Math.abs(d) < 1.5) {
        c.mode = 'idle';
        c.until = c.t + 40 + Math.random() * 160;
      } else {
        c.dir = d > 0 ? 1 : -1;
        c.x += c.dir * 0.75;
        // 半路偶尔改主意，换个落点
        if (Math.random() < 0.004) {
          c.tx = CAT.MIN + Math.random() * (CAT.MAX - CAT.MIN);
        }
      }
      bob = Math.sin(c.t * 0.24) * 1.7;
      sway = Math.sin(c.t * 0.12) * 2.4;
    } else {
      bob = Math.sin(c.t * 0.06) * 0.9;
      sway = Math.sin(c.t * 0.035) * 1.3;
      if (c.t > c.until) {
        c.mode = 'walk';
        let tx = CAT.MIN + Math.random() * (CAT.MAX - CAT.MIN);
        // 太近就推到另一侧，避免原地反复转身
        if (Math.abs(tx - c.x) < 40) tx = c.x + (Math.random() < 0.5 ? -1 : 1) * (60 + Math.random() * 60);
        c.tx = Math.max(CAT.MIN, Math.min(CAT.MAX, tx));
      }
    }
    if (c.jump > 0) c.jump = Math.max(0, c.jump - 0.032);
    const jh = c.jump > 0 ? Math.sin(c.jump * Math.PI) * 11 : 0;
    const cy = CAT.BASE_Y + bob - jh;
    this.setData({
      catL: c.x - CAT.HALF_W,
      catT: cy + CAT.TOP_OFF,
      catR: sway,
      hotL: c.x - 36,
      hotT: cy - 48
    });
  },
  onCatTap() {
    this._cat.jump = 1;
    this.openSheet('cat');
  },
  pickCat(e) {
    const i = Number(e.currentTarget.dataset.i) || 9;
    store.set({ catSkin: i });
    this._cat.jump = 1;
    this.applyState();
  },

  /* ---------- 热点 ---------- */
  goFridge() {
    if (this._going) return;
    this._going = true;
    this.stopCat(); // 停掉猫的 60ms 刷帧，让门动画独占渲染，不然会卡顿
    try { wx.vibrateShort({ type: 'light', fail: () => {} }); } catch (e) { /* 不支持就算了 */ }
    // 挂载时直接带上 .open，keyframes 动画随插入播放，不需要二次 setData
    this.setData({ fridgeAnim: true, fridgeOpen: true });
    setTimeout(() => {
      wx.navigateTo({
        url: '/pages/fridge/fridge',
        // 无论跳页成败都收尾复位，绝不把厨房留在"开门"状态
        complete: () => this.resetFridge()
      });
      // 兜底：complete 万一没回调（极端情况），也要复位
      setTimeout(() => this.resetFridge(), 1600);
    }, 500);
  },
  resetFridge() {
    if (!this.data.fridgeAnim && !this.data.fridgeOpen && !this._going) return;
    this._going = false;
    this.setData({ fridgeAnim: false, fridgeOpen: false });
  },
  goMenu() { wx.switchTab({ url: '/pages/menu/menu' }); },
  goMemory() {
    if (store.get().role === 'friend') { this.toast('朋友可以点单，回忆是主人的'); return; }
    wx.switchTab({ url: '/pages/memory/memory' });
  },

  /* ---------- 厨房名 ---------- */
  editName() {
    if (store.get().role === 'friend') { this.toast('只有主人能改厨房名'); return; }
    wx.showModal({
      title: '厨房名',
      editable: true,
      placeholderText: store.get().name,
      success: res => {
        if (res.confirm && res.content && res.content.trim()) {
          const v = res.content.trim().slice(0, 16);
          store.set({ name: v });
          this.setData({ name: v });
          this.toast('厨房名改好啦 · ' + v);
        }
      }
    });
  },

  /* ---------- 弹层（成员 / 喵） ---------- */
  openSheet(view) {
    this.setData({ sheetOpen: true, sheetView: view, joinMsg: '' });
  },
  closeSheet() {
    this.setData({ sheetOpen: false });
  },
  copyCode(e) {
    const k = e.currentTarget.dataset.k;
    const code = store.get().codes[k];
    wx.setClipboardData({
      data: code,
      success: () => this.toast('已复制' + (k === 'friend' ? '朋友' : '主人') + '邀请码 · ' + code)
    });
  },
  regenCode(e) {
    const k = e.currentTarget.dataset.k;
    const codes = Object.assign({}, store.get().codes);
    codes[k] = store.genCode(k === 'friend' ? 'F' : 'O');
    store.set({ codes });
    this.setData({ codes });
    this.toast('换了一个新的邀请码');
  },
  onJoinInput(e) { this._joinCode = e.detail.value; },
  join() {
    const code = (this._joinCode || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!code) { this.setData({ joinMsg: '先填一个邀请码' }); return; }
    const st = store.get();
    let via = '';
    if (code === st.codes.friend) via = 'friend';
    else if (code === st.codes.owner) via = 'owner';
    else { this.setData({ joinMsg: '这个码不对，找发起人要一个吧' }); return; }
    const joined = st.members.filter(m => m.joined).length + 1;
    st.members.push({ name: '加入的人 ' + joined, role: via, via: (via === 'friend' ? '朋友' : '主人') + '邀请码', joined: true });
    store.set({ members: st.members, role: via, founder: false });
    this.applyState();
    const bar = this.getTabBar && this.getTabBar();
    if (bar) bar.setData({ friend: via === 'friend' });
    this.closeSheet();
    this.toast(via === 'friend' ? '已用朋友邀请码加入 · 只能看和点单' : '已用主人邀请码加入 · 一起管厨房');
  },
  resetDemo() {
    const st = store.get();
    st.codes = { friend: store.genCode('F'), owner: store.genCode('O') };
    store.set({
      codes: st.codes,
      members: [{ name: '你（发起人）', role: 'owner', via: '创建厨房' }],
      role: 'owner', founder: true
    });
    this.applyState();
    const bar = this.getTabBar && this.getTabBar();
    if (bar) bar.setData({ friend: false });
    this.toast('演示已重置 · 回到发起人视角');
  },
  onAvatar() { this.openSheet('role'); },

  /* ---------- 串门电话 ---------- */
  onPhone() { this.openSheet('phone'); },
  onPhoneCode(e) { this.setData({ phoneCode: e.detail.value, phoneMsg: '' }); },
  visitByCode() {
    const code = (this.data.phoneCode || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!code) { this.setData({ phoneMsg: '先填邀请码，才拨得通' }); return; }
    if (!CODE_RE.test(code)) { this.setData({ phoneMsg: '邀请码格式是 MIAO-F-XXXX / MIAO-O-XXXX' }); return; }
    const st = store.get();
    const visited = [{ name: '朋友的厨房', code, date: store.today() }].concat(st.visited || []);
    store.set({ visited });
    this.applyState();
    this.setData({ phoneCode: '', phoneMsg: '' });
    this.toast('拨通了 · 已记进电话本');
  },

  /* ---------- 买菜记账 ---------- */
  onLedger() { this.openSheet('ledger'); },
  onLedgerName(e) { this.setData({ ledgerName: e.detail.value }); },
  onLedgerAmount(e) { this.setData({ ledgerAmount: e.detail.value }); },
  addLedger() {
    const item = (this.data.ledgerName || '').trim();
    const amount = Number(this.data.ledgerAmount);
    if (!item) { this.toast('先写买了什么'); return; }
    if (!amount || amount <= 0) { this.toast('金额要大于 0'); return; }
    const st = store.get();
    const ledger = [{ item, amount: Math.round(amount * 100) / 100, date: store.today() }].concat(st.ledger || []);
    store.set({ ledger });
    this.applyState();
    this.setData({ ledgerName: '', ledgerAmount: '' });
    this.toast('记好了 · ' + item);
  },
  delLedger(e) {
    const i = e.currentTarget.dataset.i;
    const st = store.get();
    const row = (st.ledger || [])[i];
    if (!row) return;
    wx.showModal({
      title: '删掉这笔？',
      content: row.item + ' · ¥' + row.amount,
      success: res => {
        if (!res.confirm) return;
        store.set({ ledger: st.ledger.filter((x, j) => j !== i) });
        this.applyState();
        this.toast('删掉了');
      }
    });
  },

  toast(msg) {
    const t = this.selectComponent('#toast');
    if (t) t.show(msg);
  }
});
