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

## 核心模块（7 合 1）

1. **主页（Bento 可拖拽积木网格）**：基于 `@dnd-kit` 构建的 12 列自由积木主页，点 `⊞ 编辑布局` 即可对 **时钟速记 / 宠物与种树 / 数据概览 / 活跃矩阵 / 今日待办 / 近期笔记 / 近期影音 / AI 助手** 8 大积木自由拖动排序、一键切换宽窄比例（`1/3 · 1/2 · 2/3 · 全宽`）及增删显隐，布局自动持久化：
   - **可拖动像素宠物**（参考 `vscode-pets`）：支持 **小黑猫 / 柴犬 / 小狐狸 / 小机甲** 随时切换，画布内自主散步/打盹、随时拎起拖动带重力回弹，并支持一键开启 **全局底部悬浮漫步**。
   - **6 阶段成长盆景**（参考 `cbonsai` / `Forest`）：支持 **樱花 / 青松 / 银杏** 三种树种，从「种子 → 破土嫩芽 → 初成幼苗 → 成形小树 → 繁茂盆景 → 盛花古树」随每日笔记/专注/浇水逐步生长。
   - **3D 光环雕塑**：支持鼠标拖动自由旋转的实时光照 3D ASCII 圆环。
2. **笔记**：一天多条记录、心情符号与 `#标签` 检索，自动同步生成 Obsidian 月度卷册（`Blok/日记卷/YYYY-MM.md`）。
3. **影音**：支持 **Open Library / iTunes 零密钥在线检索** 自动填表与封面拉取、Canvas 实时 **字符画 / 4×4 Bayer 半调点阵 / 原图** 三模式渲染、Steam 时长排行与复古分享卡片。
4. **阅读**：文章收藏与真实 **RSS / Atom 订阅拉取**（Obsidian 内基于 `requestUrl` 无跨域限制），支持未读管理、Markdown 同步归档与一键转为复习卡。
5. **复习**：内置 **FSRS-4.5 间隔重复调度算法**，支持键盘翻面/评分（`Space` + `1/2/3/4`）、卡组筛选与一键从笔记/阅读制卡。
6. **密码本**：原生 WebCrypto（`PBKDF2 120K + AES-256-GCM`）本地端到端加密，Vault 仅落盘密文 `Blok/.vault.enc.json`。
7. **助手**：自定义任意 OpenAI 兼容接口生成周报复盘与笔记问答；支持自由选择置入主页或独立页面使用；侧栏常驻跨页不中断**番茄专注计时器**与 `Ctrl + K` 快捷命令栏。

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
