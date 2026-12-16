# 希望小树 · 完整可玩买断版 v2.5（正式模块化项目）

一棵在雨夜窗边慢慢长大的小树。每天浇水、写盼头、勾掉 3 件轻待办；也可以随时打开，切换四曲风 Lo-fi 音乐盒、点空中微光球即兴弹琴、按配方引出窗边访客、撸窗台活体橘猫、和深夜敲窗的邻居聊两句。

零广告、零月卡、零内购墙，所有内容均在游戏内通过陪伴与微光解锁，数据保存在浏览器 `localStorage`（支持版本迁移与 JSON 存档导入导出）。

---

## 快速开始

```bash
npm install
npm run dev          # 启动本地网页开发服务器（热更新）
npm run build        # 构建 Web 生产包至 dist/
npm run cap:sync     # 编译 Web 并同步到 Android 原生工程
npm run android:open # 用 Android Studio 打开 android/ 工程
```

---

## 打包成 Android 手机 APK（两种方式）

本项目已集成 **Capacitor 9**（包名 `com.hopetree.game`，应用名「希望小树」），并已完成手机端专属适配：
- **原生触感反馈（Haptics）**：浇水、接光成曲、撸猫、完成轻待办均有轻震动；
- **Android 硬件返回键**：按返回键依次关闭延时回放 → 关闭弹层 → 双击退出；
- **沉浸式深色状态栏 & 竖屏锁定**：防雾窗画画时下拉刷新/误回弹，离线秒开；
- **专属矢量图标与暗夜启动图**：已配置至 `android/app/src/main/res/`，高清源图见 `assets/app-icon.svg`。

### 方式一：本机 Android Studio 出包（适合真机调试 / 上架 TapTap 签名 Release APK）
1. 安装 [Android Studio](https://developer.android.com/studio)（本机已检测到 OpenJDK 17，装好 Android Studio 会自动补齐 Android SDK）。
2. 每次改完游戏代码，执行：
   ```bash
   npm run cap:sync
   npm run android:open
   ```
3. 在 Android Studio 顶部菜单点击 **Build → Build Bundle(s) / APK(s) → Build APK(s)**（上架 TapTap 买断制选 **Generate Signed Bundle / APK** 签正式包）。

### 方式二：零安装云端自动编 APK（GitHub Actions）
已内置 `.github/workflows/build-android.yml`：将项目推到 GitHub 仓库后，进入仓库 **Actions → Build Android APK**，2 分钟左右即可直接下载 `hope-tree-android-apk` 安装到安卓手机。

---

## 开启「真实玩家匿名漂流瓶」（免费 Serverless 后端）

`server/` 目录已内置完整的 **Cloudflare Workers + D1 SQLite** 漂流瓶后端（免费额度每日 10 万次请求，含敏感词/广告过滤、每设备每日限发 5 条、送暖光、累计 2 次举报自动隐藏）：

```bash
cd server
npm install
npx wrangler login                             # 登录 Cloudflare（免费账号即可）
npx wrangler d1 create hope-tree-bottles-db    # 创建数据库，把返回的 database_id 填进 server/wrangler.toml
npm run db:init                                # 初始化数据表和 3 个种子瓶
npm run deploy                                 # 上线并拿到 https://hope-tree-bottles.xxx.workers.dev
```

上线拿到地址后：
- 本地开发：复制 `.env.example` 为 `.env`，填入 `VITE_BOTTLES_API=你的Workers地址`；
- 云端 APK 打包：在 GitHub 仓库 **Settings → Secrets and variables → Actions → Variables** 新增变量 `VITE_BOTTLES_API` 填入该地址，重新跑一次 **Build Android APK** 即可让所有装了 APK 的真实玩家实时互寄漂流瓶！

> 根目录仍保留单文件版 `希望小树.html` 作为独立备份，可直接双击打开。

---

## 项目目录结构

```text
├── index.html                  # 应用入口
├── package.json                # 依赖与脚本
├── vite.config.js              # Vite 相对路径打包配置
├── src/
│   ├── main.js                 # 启动入口、交互绑定、主循环与调试 API
│   ├── styles/
│   │   └── main.css            # 样式系统
│   ├── data/                   # 【内容扩展层】后续版本加新树种/窗景/访客/小信只需改这里
│   │   ├── config.js           # 成长阈值与微光经济配置
│   │   ├── catalog.js          # 挂饰 / 窗景 / 花盆 / 摆件 / 5大树种 / 6位访客 / 心情 / 四季 / 邻居
│   │   └── copy.js             # 天气文案 / 盼头提示 / 漂流瓶 / 16封短句 / 6封连载故事 / 回复规则
│   ├── core/                   # 【核心逻辑层】
│   │   ├── utils.js            # 确定性随机数、日期计算与基础工具
│   │   ├── state.js            # 全局状态与 Schema 版本化存档迁移器（兼容旧版存档）
│   │   ├── game.js             # 每日流转、浇水、盼头、访客记录、时间胶囊与漂流瓶
│   │   └── ai.js               # 本地组合回复 + window.HopeTreeAI 后端大模型接口位
│   ├── audio/
│   │   └── sound.js            # 五轨 Web Audio 实时合成混音台（雨/钢琴/壁炉/海浪/虫鸣）
│   ├── render/                 # 【Canvas 渲染层】
│   │   ├── layout.js           # 响应式窗框/窗台/花盆布局与离屏缓存
│   │   ├── tree.js             # 树骨架、5大树种专属叶形与飘落花瓣/银杏叶
│   │   ├── environment.js      # 4套窗景（含灯塔/列车动态层）、散景、雨雪、体积光、纱帘、雾窗画画
│   │   ├── entities.js         # 窗框、3种花盆、蜡烛、3种摆件、6位访客、6件挂饰、盼头果
│   │   └── effects.js          # 微光粒子、爆发特效、浇水动画与主场景合成
│   └── ui/                     # 【交互面板层】
│       ├── hud.js              # 顶部 HUD、底部操作状态、Toast 与新手引导
│       ├── modal.js            # 通用弹层容器
│       ├── panels.js           # 树洞/回响、布置工坊、窗外图鉴、小信/连载、专注混音、延时回放、统计/存档
│       └── shareCard.js        # 900×1200 纸质纪念卡片生成
└── 希望小树.html                # 单文件独立备份版
```

---

## 调试与扩展入口

- **控制台调试**：
  ```js
  HopeTree.state
  HopeTree.set({ growth: 620, glimmers: 500 })
  HopeTree.set({ species: 'sakura', view: 'train', event: 'cat', eventDone: false })
  HopeTree.workshop() / HopeTree.outside() / HopeTree.focus() / HopeTree.timelapse()
  ```
- **后续打包建议**：
  - **PC 买断版（Steam / itch.io）**：直接用 Tauri 指向 `dist/`；
  - **手机买断版（iOS / Android / TapTap）**：直接用 Capacitor 指向 `dist/`。
