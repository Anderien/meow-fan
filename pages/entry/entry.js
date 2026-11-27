const store = require('../../utils/store');

/* 邀请码格式：MIAO-F-XXXX / MIAO-O-XXXX（字符集不含 I、O、0、1） */
const CODE_RE = /^MIAO-[FO]-[A-HJ-NP-Z2-9]{4}$/;

Page({
  data: {
    name: '两个人的小厨房',
    catSrc: '/assets/cats/cat-09.png',
    showJoin: false,
    code: '',
    joinErr: ''
  },

  onShow() {
    // 已选过身份的直接进厨房（从转发/历史入口进来也不会停在这一页）
    if (store.get().entered) {
      wx.switchTab({ url: '/pages/kitchen/kitchen' });
      return;
    }
    const st = store.get();
    const skin = st.catSkin || 9;
    this.setData({ name: st.name, catSrc: '/assets/cats/cat-' + ('0' + skin).slice(-2) + '.png' });
  },

  chooseCreate() {
    store.set({ role: 'owner', founder: true, entered: true });
    wx.switchTab({ url: '/pages/kitchen/kitchen' });
  },

  expandJoin() {
    this.setData({ showJoin: true, joinErr: '' });
  },
  onCode(e) {
    this.setData({ code: e.detail.value, joinErr: '' });
  },
  joinNow() {
    const code = (this.data.code || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!code) {
      this.setData({ joinErr: '加入厨房要填邀请码，找发起人要一个吧' });
      return;
    }
    if (!CODE_RE.test(code)) {
      this.setData({ joinErr: '邀请码格式是 MIAO-F-XXXX / MIAO-O-XXXX，再核对一下' });
      return;
    }
    const st = store.get();
    const via = code.charAt(5) === 'F' ? 'friend' : 'owner';
    st.members.push({ name: '你（' + (via === 'friend' ? '朋友' : '共同主人') + '）', role: via, via: (via === 'friend' ? '朋友' : '主人') + '邀请码', joined: true });
    store.set({ role: via, founder: false, entered: true, members: st.members });
    wx.switchTab({ url: '/pages/kitchen/kitchen' });
  }
});
