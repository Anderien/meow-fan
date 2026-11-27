// 上线前把 CLOUD_ENV 换成你的云开发环境 ID（开发者工具 → 云开发控制台可查）
const CLOUD_ENV = '';

App({
  onLaunch() {
    if (CLOUD_ENV && wx.cloud) {
      try { wx.cloud.init({ env: CLOUD_ENV, traceUser: true }); } catch (e) { /* 云环境未开通时静默，本地存储照常工作 */ }
    }
    require('utils/store').init();
    // 初次使用先去入口选：进我的厨房 / 去好友家厨房
    if (!require('utils/store').get().entered) {
      wx.reLaunch({ url: '/pages/entry/entry' });
    }
  }
});
