# 喵来了饭 微信小程序 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 `D:\codehub\opencode skill\喵来了饭\docs\concepts\prototype.html` 原型 1:1 实现为可上线的原生微信小程序（云开发预留、身份先单机演示）。

**Architecture:** 原生小程序，无第三方框架。数据全部本地（wx.setStorageSync + FileSystemManager 存照片），`store.js` 单一状态入口，后续接云数据库只动这一个文件。厨房页用原型同款「390×800 固定画布 + transform scale 适配」方案保证热点对位。

**Tech Stack:** 微信小程序原生（WXML/WXSS/JS）、custom-tab-bar、FileSystemManager；asset 导出用无头 Edge + PowerShell。

**Spec:** 设计要点见本文件 Global Constraints；原型源文件为视觉/交互唯一事实。

## Global Constraints（从原型逐字拷贝）

- 色板：`--cream:#FDF7EA; --card:#FFFDF6; --ink:#5B4636; --ink-2:#9A8469; --sage:#A9CFB8; --sage-d:#7FAE94; --wood:#D2A574; --pink:#F3B9AE; --line:#C8A57C; --line-2:#E8D7BC; --stroke:#8A6A4E; --shadow:#EAD7B8`
- 卡片统一：`border:2px solid #8A6A4E; box-shadow:0 3px 0 #EAD7B8; border-radius:14px; background:#FFFDF6`
- 底部标签 4 个：厨房/点单/菜单/回忆，custom-tab-bar，高 72px，选中底色 #FBE3DA
- 食材分类：`['蔬菜','肉蛋','调料','其他']`，图标 `🥬🥚🫙🧺`
- 加菜表情行：`🍲🍜🍚🥘🍗🥬🍅🍳`
- 邀请码：`MIAO-F-XXXX` / `MIAO-O-XXXX`，字符集 `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`
- 教程预设：下厨房 `https://www.xiachufang.com/search/?keyword=`、B站 `https://search.bilibili.com/all?keyword=`、豆果 `https://www.douguo.com/search?keyword=`、小红书 `https://www.xiaohongshu.com/search_result?keyword=`
- 身份规则：friend 隐藏回忆 tab、相框热点、加菜/加分类/加食材/加回忆/删回忆/改教程/换照片/做这道；friend 只能点单
- 缺料判断：`dish.ing` 中不在冰箱清单里的为缺料，徽章 `食材齐了` / `还差X`
- storage key 全部前缀 `miao_`；照片存 `USER_DATA_PATH/photos/` 下文件
- 个人主体无 web-view：教程链接 = `wx.setClipboardData` 复制 + toast 提示

## Review Focus

1. **friend 身份越权**：friend 点任何主人操作（加菜/删回忆/改链接）应 toast 拒绝 → Task 8 逐项核。
2. **storage 溢出**：照片绝不进 storage（走文件），store.js 写入失败要降级提示 → Task 2。
3. **热点错位**：厨房 hotspot/猫/标签坐标必须与 PNG 场景同坐标系 → Task 4。
4. **缺料徽章实时性**：冰箱变更后菜单徽章要重算 → Task 5/7 共用 store 单源。
5. **空态**：分类无菜、无回忆、无教程链接各有空文案（原型 `empty` 类）→ Task 5/9。

---

### Task 1: 项目骨架 + 全局工具

**Files:** Create `project.config.json`（appid 占位 `touristappid`，`cloudfunctionRoot: "cloudfunctions/"`）、`app.json`（6 页、custom tabBar 4 项、`navigationStyle: custom`）、`app.js`（guarded `wx.cloud.init`，env 常量在顶部）、`app.wxss`（色板变量、卡片基类、`cat`/`seg`/`chip` 通用类）、`sitemap.json`、`utils/store.js`、`utils/format.js`（todayText/genCode/normUrl/hostOf/recGuess/dishStatus）、`utils/files.js`（chooseMedia→copyFile→返回本地路径；删除）、`README.md`（appid/云环境替换说明）。

**Interfaces:**
- Produces: `store.get()` / `store.set(patch)`（自动写 storage，key `miao_state_v1`）；`format.dishStatus(dish, fridge) → {ready:bool, miss:[]}`；`files.pickPhoto() → Promise<path|null>`

- [ ] Step 1: 写以上文件（seed 数据一并放 store.js：11 样食材、6 道菜、3 单待接+2 接单+2 吃过、6 张回忆、3 条猫语录，全部照原型）
- [ ] Step 2: `node --check` 校验三个 utils 与 app.js 语法
- [ ] Step 3: 询问用户在开发者工具打开确认编译通过

### Task 2: 无头浏览器导出场景图

**Files:** Create `tools/export-scene.ps1`（生成两个 HTML：完整场景去掉 `#catMover`、单独的猫置于品红 `#FF00FF` 底）；产物 `assets/scene.png`（780×1600，2x）、`assets/cat.png`（品红像素置透明）。

- [ ] Step 1: 用原型 SVG 组装两个临时 HTML
- [ ] Step 2: `msedge --headless=new --screenshot`（Edge 不在则试 chrome，都无则停下请用户手动导出）
- [ ] Step 3: PowerShell `System.Drawing` 批量把品红像素 alpha=0，另存 `assets/cat.png`
- [ ] Step 4: 检查两图存在且尺寸正确，cat.png 背景透明

### Task 3: custom-tab-bar + 自定义 toast

**Files:** Create `custom-tab-bar/`（index 四项，图标用 emoji，选中样式照原型）、`components/toast/`。

**Interfaces:** Produces: 页面里 `<toast id="toast"/>` + `this.selectComponent('#toast').show(msg)` 模式（所有后续页面用）

- [ ] Step 1: 实现 + 在 app.json 注册 `"usingComponents"` 全局
- [ ] Step 2: 厨房页先挂一版空实现，tab 切换可用

### Task 4: 厨房首页

**Files:** Create `pages/kitchen/`。

要点：390×800 固定画布 `transform: scale(s)`（`s=min(1,vw/390,vh/800)`，onResize 重算）；scene.png 铺底；4 个热点（冰箱→冰箱页、灶台→菜单 tab、相框→回忆 tab[owner]、猫→喵语录弹层）；厨房名点击改（`wx.showModal editable:true`）；头像→「厨房与成员」弹层（两个邀请码复制/换一个/输码加入/成员列表/重置演示，逻辑照原型）；猫 PNG 用 setInterval 60ms 走动+上下浮动+轻摆，点热点猫跳一下（transform transition）；三条浮标签 + 底部提示语。

- [ ] Step 1: 布局 + 热点 + 缩放适配
- [ ] Step 2: 成员弹层 + 厨房名编辑
- [ ] Step 3: 猫动画
- [ ] Step 4: `node --check` kitchen.js；请用户在开发者工具核对热点对位

### Task 5: 菜单页（含加菜弹层）

**Files:** Create `pages/menu/`。

要点：左分类栏（计数、＋新分类 input 提交）、菜品卡（缩略图=表情或照片+📷角标[owner]、徽章用 `format.dishStatus` 现算、em 记录行、做这道[owner]/点这道[friend]）、右下角 ＋ → 加菜弹层（菜名校验、表情行、分类 seg、食材逗号切分、教程链接、照片选填）、点菜名/图 → 详情页。

- [ ] Step 1: 分类栏 + 菜单列表 + 状态徽章
- [ ] Step 2: 加菜弹层 + 新分类
- [ ] Step 3: `node --check`；冰箱改动后徽章联动留 Task 8 收口

### Task 6: 菜品详情页

**Files:** Create `pages/detail/`。

要点：hero（大图/表情+徽章+换图[owner]）、这道菜 dsec（菜名/分类/食材·/记录）、教程 dsec（有链接→复制按钮+完整地址；无→空态；owner→四个预设搜索+输入保存+清除）、底部 做这道/点这道。

- [ ] Step 1: 全部实现
- [ ] Step 2: `node --check`；复制链接到剪贴板验证（用户侧）

### Task 7: 冰箱页

**Files:** Create `pages/fridge/`。

要点：计数、分组列表（快没了徽章）、手动添加弹层（名字/数量/分类 seg）、拍小票弹层（选照片→示例清单 chips 勾选→自定义追加→确认入冰箱），全部 owner-only 入口。

- [ ] Step 1: 列表 + 两个弹层
- [ ] Step 2: `node --check`；确认加完食材后菜单徽章联动正确（读 store 单源应天然成立）

### Task 8: 点单板

**Files:** Create `pages/orders/`。

要点：owner 视图（待接单卡：谁·时间/菜名/跳过+接单→进已接单；已接单列表；吃过列表）；friend 视图（说明文案 + 我点的：等接单/已接单状态，点单来自菜单页 `store.set` 追加）。

- [ ] Step 1: 双视图 + 接单流转
- [ ] Step 2: `node --check`

### Task 9: 回忆墙

**Files:** Create `pages/memory/`。

要点：照片网格（奇偶微旋转、无图用表情）、＋加回忆弹层（照片/菜名/谁做的 seg/一句话）、点卡片大图 lightbox（owner 可删、删后同步删图片文件）、计数同步。

- [ ] Step 1: 全部实现
- [ ] Step 2: `node --check`

### Task 10: 收口验收

- [ ] Step 1: 过一遍 Review Focus 5 条（friend 限制逐个按钮试）
- [ ] Step 2: README 补「上线前清单」：替换 appid、云环境、说明小票识别为演示、无 web-view 的说明
- [ ] Step 3: 请用户在微信开发者工具整体走查（打开→厨房→四个 tab→冰箱→详情→打卡→回忆）

## Self-Review

- 覆盖：原型 8 个弹层、6 屏、双身份、照片、教程、猫动画均有对应任务；打卡弹层（锅照/一句话/谁做的→写进回忆）归入 Task 5 的「做这道」按钮流程，弹层组件在 Task 9 前可先复用 sheet 结构 → 已在 Task 5 Step 2 中带上 viewCook。
- 一致性：`store.get/set`、`format.dishStatus`、`files.pickPhoto`、`toast.show` 各任务签名一致。
- 比例：计划约与代码 1:8，只锁接口与原型精确值，正文不誊写代码。
