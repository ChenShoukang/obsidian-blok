# blok

> 融合现代极简排版与生成式 ASCII 艺术美学的 **Obsidian 一站式个人生活与知识工作台**。

<p align="center">
  <img src="./docs/preview-dark.png" alt="blok 墨夜主题" width="100%" />
</p>

<details>
  <summary>查看「霜白」浅色主题预览</summary>
  <p align="center">
    <img src="./docs/preview-light.png" alt="blok 霜白主题" width="100%" />
  </p>
</details>

## 核心模块（7 合 1）

1. **主页**：大字号等宽时钟、60 秒动态脉冲标尺、52 周活跃矩阵热力图、极简字符待办清单、可选内嵌 AI 助手，以及 60fps 生成式 ASCII 动态画布（**3D 实时光照圆环** / **枯山水盆景** / **高分辨率半块像素猫**）。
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
- 媒体元数据追踪与终端待办交互参考 [IgnisDa/ryot](https://github.com/IgnisDa/ryot) 与 [dooit-org/dooit](https://github.com/dooit-org/dooit)

## License

[MIT](./LICENSE)
