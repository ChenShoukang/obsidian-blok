# blok

> 融合现代极简排版与生成式 ASCII 艺术美学的 **Obsidian 一站式个人生活与知识工作台**。
>
> **[项目主页 (csk66.ink)](https://csk66.ink/projects/blok/)** · **[在线使用手册](https://csk66.ink/docs/blok/)** · **[仓库内文档](./docs/guide/index.md)** · **[Releases](https://github.com/ChenShoukang/obsidian-blok/releases)**

<p align="center">
  <img src="./docs/preview-dark.png" alt="blok 纯黑主题" width="100%" />
</p>

<details>
  <summary>查看「纯白」浅色主题预览</summary>
  <p align="center">
    <img src="./docs/preview-light.png" alt="blok 纯白主题" width="100%" />
  </p>
</details>

## 核心模块（7 合 1 · 深度联动 Obsidian 库）

1. **主页（10 大 Bento 积木 + 二次元盲文/ASCII 实时艺廊 + YoRHa 美学）**：参考 `NieR:Automata YoRHa`、`WebTUI`、`Sacred Computer (SRCL)`、`btop`、`tty-clock` 与 `Hearth` 重构为纯黑白漫画终端美学（反转高亮侧栏、动态颜文字状态条、可开关漫画网点纸背景、`┌ ┐ └ ┘` 四角标尺、半块像素大时钟、52 周字符密度矩阵 `· ░ ▒ ▓ █` 及底部 TUI 状态栏）：
   - **二次元 ASCII 艺廊（`GALLERY`）**：内置 2×4 Unicode 盲文点阵 / ASCII / 漫画网点实时着色器，自带 **终端少女 / 樱夜鸟居 / 雨夜新都 / 零号机甲** 4 套动态场景，支持**上传任意二次元图实时转换**、一键复制纯文本字符画及存为库内 `.md` 笔记。
   - **库内文档（`VAULT`）**：实时读取当前 Obsidian 库最近与置顶 `.md` 文档，支持筛选、一键在原生编辑器打开与原地新建笔记。
   - **待办与库任务（`TASKS`）**：支持「快捷待办」与「全库 `- [ ]` 任务」双页签，勾选直接写回对应 `.md` 原文件。
   - **习惯打卡（`HABITS`）**：7 日黑白 ASCII 矩阵（`[×]` / `[·]`）+ 连续天数统计 + 活跃矩阵联动。
   - **可拖动像素宠物 / 6 阶段成长盆景 / 3D ASCII 光环**：4 种宠物自由拖拽与全局悬浮、3 种树种 6 阶段成长、3D 光环惯性旋转。
2. **笔记**：一天多条记录、快捷模板、一键转待办/转复习卡，自动按月写入 `Blok/日记卷/YYYY-MM.md`，支持「在库中打开」与「从库读取」双向同步。
3. **影音**：Open Library / iTunes 零密钥在线检索封面、Canvas 实时 `字符画 / 4×4 Bayer 点阵 / 原图` 三模式渲染、ASCII 游戏时长条、复古分享卡与一键生成单部作品专属 `.md` 笔记。
4. **阅读**：**一键网页剪藏**（粘贴链接自动提取正文并保存至库内 `.md`）、无跨域 RSS/Atom 订阅刷新，以及 **内置 ASCII 纯净阅读器**（点击段落一键制卡）。
5. **复习**：**FSRS-4.5** 间隔重复调度、一键**从库扫描 `问题 :: 答案` 与 `==挖空==` 卡片**并跳回原笔记，支持 `Space` + `1/2/3/4` 键盘盲操。
6. **密码本**：原生 WebCrypto（`PBKDF2 120K + AES-256-GCM`）本地端到端加密，首次自设主密码、5 分钟自动锁定，Vault 仅落盘密文 `Blok/.vault.enc.json`。
7. **助手**：自动检索当前 Obsidian 库真实 `.md` 笔记与 5 模块实时数据（支持离线检索与任意 OpenAI 兼容流式接口），引用 `[[笔记名]]` 可直接点开原笔记，回答可一键「存为笔记」；侧栏常驻带专注主题与 7 日火花线的番茄计时器 + `Ctrl + K` 命令面板。

---

## 安装到 Obsidian

### 方式一：通过 Release 下载安装（推荐）

1. 前往 [Releases](https://github.com/ChenShoukang/obsidian-blok/releases) 下载最新版本的 `main.js`、`manifest.json`、`styles.css`。
2. 放入你的 Obsidian 库目录：
   ```text
   <你的 Obsidian 库>/.obsidian/plugins/blok/
     ├── main.js
     ├── manifest.json
     └── styles.css
   ```
3. 重启 Obsidian，在 **设置 → 第三方插件** 中开启 **blok**。

### 方式二：通过 BRAT 插件一键安装

在 Obsidian 的 **BRAT** 插件中点击 `Add Beta plugin`，填入：
```text
ChenShoukang/obsidian-blok
```

---

## 本地开发

```bash
npm install
npm run dev           # 浏览器热更新预览
npm run dev:plugin    # 监听打包 Obsidian 插件
npm run build         # 全量构建（TypeScript + Web + Obsidian 插件）
```

---

## 致谢

- 工作台整合思路与生态设计参考 [yeshimei/bz](https://github.com/yeshimei/bz) 与 `bz-review`
- 间隔重复调度参考 [open-spaced-repetition / FSRS](https://github.com/open-spaced-repetition/fsrs4anki)
- 媒体元数据追踪、拖拽布局与终端待办交互参考 [IgnisDa/ryot](https://github.com/IgnisDa/ryot)、[clauderic/dnd-kit](https://github.com/clauderic/dnd-kit) 与 [dooit-org/dooit](https://github.com/dooit-org/dooit)

## License

[MIT](./LICENSE)
