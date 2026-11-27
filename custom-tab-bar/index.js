Component({
  data: {
    selected: 0,
    friend: false,
    pendingRole: false,
    list: [
      { path: 'pages/kitchen/kitchen', text: '厨房', icon: '/assets/icons/kitchen.png', iconOn: '/assets/icons/kitchen-on.png' },
      { path: 'pages/orders/orders', text: '点单', icon: '/assets/icons/orders.png', iconOn: '/assets/icons/orders-on.png' },
      { path: 'pages/menu/menu', text: '菜单', icon: '/assets/icons/menu.png', iconOn: '/assets/icons/menu-on.png' },
      { path: 'pages/memory/memory', text: '回忆', icon: '/assets/icons/memory.png', iconOn: '/assets/icons/memory-on.png', ownerOnly: true },
      { path: '', text: '我', icon: '/assets/icons/me.png', iconOn: '/assets/icons/me-on.png', action: true }
    ]
  },
  methods: {
    switchTab(e) {
      const d = e.currentTarget.dataset;
      if (d.action) { this.openRole(); return; }
      wx.switchTab({ url: '/' + d.path });
    },
    /* 「我」：在厨房页直接弹「厨房与成员」；在别的页先跳回厨房再弹 */
    openRole() {
      const pages = getCurrentPages();
      const k = pages.filter(p => p.route.indexOf('kitchen') > -1).pop();
      if (k) { k.openSheet('role'); return; }
      this.setData({ pendingRole: true });
      wx.switchTab({ url: '/pages/kitchen/kitchen' });
    }
  }
});
