# AI 助手与模型配置

`07 助手` 可以作为独立全屏页面使用，也可以直接嵌在 `01 主页` 底部随手提问。无论是否配置外部大模型 API，它都可以立即工作。

## 两种工作模式

### 1. 离线本地模式（零配置可用）

未填写 API Key 时，助手完全在本地离线运行，不会发出任何外部请求，可直接响应常用复盘指令：

- 输入包含 **「周报」** 或 **「复盘」** 的问题：自动汇总当前 ISO 周数、笔记数与高频标签、书影音游高分记录与游戏时长、未读阅读、待复习卡及未完成待办，生成 ASCII 边框周报。
- 输入包含 **「口味」** 或 **「书影音」** 的问题：根据你的 5 星记录总结偏好特征并给出延伸书影游参考。
- 输入其他关键词：直接检索近期笔记与各模块待处理事项。

### 2. BYOK 外部大模型模式（实时流式输出）

点击助手顶部的配置按钮，即可接入任意 **OpenAI Chat Completions 兼容接口**（BYOK = Bring Your Own Key）：

| 配置项 | 默认值 / 示例 | 说明 |
| --- | --- | --- |
| Base URL | `https://api.openai.com/v1` | 支持 DeepSeek、OpenRouter、硅基流动、OneAPI、本地 Ollama（`http://localhost:11434/v1`）或 LM Studio |
| API Key | `sk-...` | 仅保存在本地 `data.json` 中；本地 Ollama 可留任意非空占位符 |
| Model | `gpt-4o-mini` | 填入接口支持的任意模型名，如 `deepseek-chat`、`qwen2.5:14b` 等 |

配置好后，每次对话都会启用真实 **SSE 流式输出（`stream: true`）**，逐字实时响应。

> [!info]+ 五大模块实时上下文（不含密码本）
> 向外部模型提问时，助手会自动注入你的 **笔记、待办、影音、阅读、复习卡片** 实时摘要作为上下文，方便你直接问「总结我这周的思考」「帮我按未读文章列个周末阅读计划」。
> **密码本数据永远不会被读取或发送给任何模型。**

## 常见接口配置参考

| 服务商 | Base URL 示例 | 常见模型名示例 |
| --- | --- | --- |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini`、`gpt-4.1-mini` |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat`、`deepseek-reasoner` |
| OpenRouter | `https://openrouter.ai/api/v1` | `anthropic/claude-sonnet-4` 等 |
| 本地 Ollama | `http://localhost:11434/v1` | `qwen2.5:14b`、`llama3.1:8b` |

## 置入主页与对话管理

- **置入主页 / 移出主页**：在 `07 助手` 顶部或命令面板输入 `/主页助手`，可随时把助手卡片放进 `01 主页` 或从主页移除（也可以在主页 `⊞ 编辑布局` 中控制显隐与宽度）。
- **对话持久化与清空**：聊天历史会自动持久化保存，关闭重新打开 Obsidian 不会丢失；需要开启新话题时，点击 **清空对话** 即可重置。

---

**下一步**：[命令面板与快捷键](../reference/shortcuts.md)
