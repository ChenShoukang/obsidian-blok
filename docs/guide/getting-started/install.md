# 安装与多端同步

blok 支持桌面端（Windows / macOS / Linux）和移动端（iOS / Android）Obsidian，最低要求 Obsidian **v1.4.0** 及以上版本。

## 方式一：通过 Release 手动安装（推荐）

1. 打开 [GitHub Releases](https://github.com/ChenShoukang/obsidian-blok/releases)，进入最新版本（如 `1.0.1`），下载以下 3 个文件：
   - `main.js`
   - `manifest.json`
   - `styles.css`
2. 打开你的 Obsidian 库所在目录，进入 `.obsidian/plugins/`，新建文件夹 `blok`（如果 `.obsidian` 为隐藏文件夹，请在文件管理器中开启「显示隐藏项目」）。
3. 将 3 个文件放进目录：

```text
<你的 Obsidian 库>/
└── .obsidian/
    └── plugins/
        └── blok/
            ├── main.js
            ├── manifest.json
            └── styles.css
```

4. 重启 Obsidian（或在插件列表点刷新），进入 **设置 → 第三方插件**：
   - 如尚未关闭安全模式，点击「关闭安全模式」。
   - 在已安装插件列表中找到 **blok**，打开右侧开关。

## 方式二：通过 BRAT 插件安装与自动更新

如果你希望以后直接一键更新新版本，可以使用社区插件 **BRAT**：

1. 在 Obsidian 社区插件市场安装并启用 **BRAT**。
2. 打开 **设置 → BRAT**，点击 **Add Beta plugin**。
3. 输入仓库地址并确认：

```text
ChenShoukang/obsidian-blok
```

4. 安装完成后，在 **设置 → 第三方插件** 中开启 **blok**。

## iPhone / iPad 多端同步

blok 的配置 `isDesktopOnly: false` 原生支持移动端，无需在手机上重复下载文件：

### 使用 iCloud Drive 同步（最常见）

1. 确保电脑端与 iPhone 端的 Obsidian 打开的是**同一个 iCloud 云盘里的库**（例如 `iCloud Drive/Obsidian/<你的库名>`）。
2. 在电脑端将 `blok` 放入该库的 `.obsidian/plugins/blok/` 并启用后，等待 iCloud 完成同步（通常 10–30 秒）。
3. 打开 iPhone 上的 Obsidian，进入 **设置 → 第三方插件**，找到 **blok** 并打开开关。
4. 点击右下角菜单或侧栏中的网格图标，即可打开 blok 工作台。

> [!tip]+ 如果 iPhone 里暂时看不到 blok
> 打开 iPhone 自带的 **文件（Files）** App，进入 `iCloud 云盘 → Obsidian → <你的库>`，向下拉刷新让 iCloud 强制下载最新文件，然后彻底划掉 Obsidian 后台并重新打开。

### 使用 Obsidian Sync 或其他同步工具

- **Obsidian Sync**：进入 **设置 → 同步 → 库配置同步**，勾选「已安装的第三方插件」与「活跃的第三方插件列表」，手机端会自动拉取 `blok` 与 `data.json`。
- **Remotely Save / Git**：确认同步规则没有排除 `.obsidian/plugins/` 目录即可。

## 打开工作台与基础设置

启用后，可以通过以下任意方式打开 blok：

- 点击 Obsidian 左侧功能区（Ribbon）的 **网格图标**（`打开 blok 工作台`）。
- 按 `Ctrl + P` / `⌘ + P` 打开 Obsidian 命令面板，输入 `blok` 直接跳转到主页或任意子模块。

在 **设置 → 第三方插件 → blok** 中可配置两项全局参数：

| 设置项 | 默认值 | 说明 |
| --- | --- | --- |
| 归档根目录 | `Blok` | 月度日记卷、书影音归档、阅读归档、复习卡片库与加密密文在库内的保存目录 |
| 默认视觉主题 | `黑` | 可选 `黑`（深色）或 `白`（浅色），与工作台内切换实时同步 |

## 安全升级与卸载

> [!warning]+ 升级时切勿删除 `data.json`
> 手动升级新版本时，只需用新版 `main.js`、`manifest.json`、`styles.css` 覆盖 `.obsidian/plugins/blok/` 中的同名文件。**保留该目录下的 `data.json` 以及库内的 `Blok/` 文件夹**，即可完整保留所有记录、布局和加密密码本。

卸载时在第三方插件中关闭并删除 `blok` 即可；库内已生成的 `Blok/` Markdown 归档文件不会被删除，仍可作为普通 Obsidian 笔记继续查阅。

---

**下一步**：[认识界面与快速上手](../getting-started/quick-start.md)
