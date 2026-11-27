# 喵来了饭 · 微信小程序

两个人的小厨房：冰箱里有什么、今天做什么、谁点了单、记下每一顿饭。
由原型 `D:\codehub\opencode skill\喵来了饭\docs\concepts\prototype.html` 1:1 移植。

## 怎么打开

1. 微信开发者工具 → 导入项目 → 选择本目录（`D:\codehub\meow-fan`）
2. AppID 选「测试号」（`project.config.json` 里是 `touristappid` 占位）
3. 编译即可看到厨房首页

## 结构

```
pages/entry     入口选择（初次进入：我的厨房 / 好友家厨房）
pages/kitchen   厨房首页（场景图热点 + 猫动画 + 厨房名 + 邀请码/成员；点冰箱有开门动画）
pages/fridge    冰箱（拍小票 / 手动添加）
pages/orders    点单板（主人接单 / 朋友点单）
pages/menu      菜单（分类栏 + 缺料徽章 + 加菜 + 打卡）
pages/detail    菜品详情（教程链接 / 换照片）
pages/memory    回忆墙（照片 + 大图预览）
custom-tab-bar  底部标签（厨房/点单/菜单/回忆）
utils/store.js  全部数据的单一入口（storage + seed）
utils/format.js 日期 / 链接 / 缺料判断
utils/files.js  照片存取（USER_DATA_PATH，不受 storage 1MB 限制）
tools/export-scene.ps1  从原型重新导出 assets/scene.png、assets/cat.png、assets/fridge-door.png
```

## 与原型的三处有意差异

1. WXML 不能内嵌 SVG → 厨房场景与猫导出为 PNG；猫保留走动/摇摆/点击跳跃，眨眼简化。
2. 个人主体小程序没有 web-view → 教程链接改为「复制链接 → 提示去浏览器打开」。
3. 拍小票识别是演示数据（拍照后给出示例清单勾选确认）。

## 上线前清单

- [ ] `project.config.json`：把 `appid` 换成你注册的小程序 AppID
- [ ] （启用云开发时）`app.js`：把 `CLOUD_ENV` 换成云开发环境 ID，并在开发者工具开通云开发；再创建 `cloudfunctions/` 下的云函数
- [ ] （升级真实双人账号时）把 `utils/store.js` 的读写换成云数据库集合，页面代码不用动；邀请码届时绑定真实微信用户
- [ ] 小票识别接 OCR：替换 `utils/format.js` 里 `REC_SAMPLE` 的来源（云函数调 OCR 接口）
- [ ] 类目与审核：本小程序无支付、无用户生成内容公开展示，建议类目「生活服务 / 工具」；隐私协议需声明「相册/相机」用途
- [ ] 回忆照片只存本机；如需双端同步回忆照片，需上传到云存储
