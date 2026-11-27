const store = require('../../utils/store');

Page({
  data: {},

  onShow() {
    const st = store.get();
    this.setData({
      role: st.role,
      friend: st.role === 'friend',
      pending: st.orders.pending,
      accepted: st.orders.accepted,
      eaten: st.orders.eaten,
      friendOrders: st.friendOrders
    });
    const bar = this.getTabBar && this.getTabBar();
    if (bar) bar.setData({ selected: 1, friend: st.role === 'friend' });
  },

  guard() {
    if (store.get().role === 'friend') { this.toast('点单板归主人管，朋友负责点'); return false; }
    return true;
  },

  skipOrder(e) {
    if (!this.guard()) return;
    const id = Number(e.currentTarget.dataset.id);
    const st = store.get();
    store.set({ orders: Object.assign({}, st.orders, { pending: st.orders.pending.filter(o => o.id !== id) }) });
    this.onShow();
  },
  acceptOrder(e) {
    if (!this.guard()) return;
    const id = Number(e.currentTarget.dataset.id);
    const st = store.get();
    const o = st.orders.pending.find(x => x.id === id);
    if (!o) return;
    store.set({
      orders: Object.assign({}, st.orders, {
        pending: st.orders.pending.filter(x => x.id !== id),
        accepted: [{ dish: o.dish, icon: o.icon, who: '你', when: '今天做' }].concat(st.orders.accepted)
      })
    });
    this.onShow();
    this.toast('已接单 · ' + o.dish);
  },

  toast(msg) {
    const t = this.selectComponent('#toast');
    if (t) t.show(msg);
  }
});
