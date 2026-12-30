# DSH RSS Reader

[![DeepSeek Harness 插件](https://img.shields.io/badge/DeepSeek%20Harness-plugin-315e48)](https://github.com/deepseek-ai/deepseek-harness)
[![GitHub Release](https://img.shields.io/github/v/release/hiwujie/dsh-rss-reader?label=release&color=315e48)](https://github.com/hiwujie/dsh-rss-reader/releases/latest)
[![License: GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue)](LICENSE)

**在 DeepSeek Harness 里读 RSS：订阅、正文与 AI 伴读，都在同一个侧边栏。**

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的个人 RSS / Atom 阅读插件。不用再在阅读器、翻译工具和 AI 对话之间来回切换：选好订阅，点开文章，有疑问就直接问。

[English](#english) · [安装](#安装) · [功能一览](#功能一览) · [常见问题](#常见问题)

![DSH RSS Reader 界面导览](assets/screenshots/overview.png)

> 图为界面示意，使用演示数据。

## 为什么值得一试

- **一个侧边栏，读完一篇文章。** 订阅列表、文章正文、原生 AI 对话在同一个工作区，不再来回切窗口。
- **外文也能顺畅读。** 在原文、译文和 AI 解读之间切换；解读版会把原文重新讲成更通俗易懂的中文，帮助读者真正读懂，而不是换词洗稿。缺失的版本交给 Harness 已配置的模型生成，并缓存在本地。
- **从「看过」到「看懂」。** 选中正文就能让 AI 伴读带着上下文解释、比较和追问，不用复制粘贴。
- **订阅由你掌握。** 直接添加 RSS 地址、从 40 个精选的知名源中发现新内容，或用 OPML 把旧阅读器里的订阅搬过来。

## 安装

需要 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 0.4.0-rc.1+（0.4.x）和 **Node.js 24.9+**。

在终端运行一条命令，从 GitHub Release 安装：

```bash
# 桌面端 profile 为 desktop；Web 端请把 desktop 换成 web
dsh plugin --profile desktop add https://github.com/hiwujie/dsh-rss-reader/releases/download/v0.5.0/dsh-rss-reader-0.5.0.tgz
```

也可以先从 [Releases](https://github.com/hiwujie/dsh-rss-reader/releases/latest) 下载 `.tgz`，再本地安装：

```bash
dsh plugin --profile desktop add ./dsh-rss-reader-0.5.0.tgz
```

安装完成后，在 DSH 侧边栏打开 **RSS Reader**。如果侧边栏还没有出现，重新启动 DSH 即可。

> 当前版本 **v0.5.0**，适配 DeepSeek Harness 0.4.0-rc.1。更新时，把命令里的版本号换成 [最新 Release](https://github.com/hiwujie/dsh-rss-reader/releases/latest) 的版本即可。

## 三步上手

1. **添加订阅**：点「订阅源」栏的 `+`，直接输入 RSS 地址；也可以打开「探索订阅」，从精选推荐源里挑。已有订阅可以用 OPML 一次性导入。
2. **开始阅读**：在「全部 / 未读 / 收藏」之间切换，或用搜索找文章。聚合区里的「我的收藏」汇总全部来源；宽屏下还可以切换两栏或三栏布局。
3. **让 AI 帮忙**：选中正文中的一段话，或点工具栏的魔法棒，右侧会打开 Harness 原生对话。输入框里会带上选段引用，再点「概括要点」「翻译全文」「解释选段」「追问证据」等快捷提示词，或直接输入自己的问题。

> 译文、AI 解读和 AI 伴读使用 Harness 里已配置的模型，插件不内置 API Key。

## 功能一览

### 订阅：把想读的源收进来

- **常驻订阅源树**：分组、未读数和折叠状态一目了然；右键可查看属性并修改订阅地址（保存前会校验新源，匹配上的文章尽量保留已读、收藏与 AI 版本）、重命名、移动到文件夹或取消关注。属性页还提供可选的「自定义请求头」，用于需要浏览器 Cookie 才能抓取的源（如 WSJ 中文网），Cookie 仅保存在本机。
- **只看有更新的源**：一键筛选出有未读文章的订阅源。
- **探索与添加**：浏览内置的 40 个精选推荐源（知名媒体、机构与技术博客，2026-12-29 实测近 3 个月内有更新），按名称或标签搜索，或直接输入 RSS 地址订阅；普通网页若声明了标准 RSS/Atom 自动发现链接会自动识别，否则明确提示该地址不是订阅源。想推荐新的订阅源？欢迎[提交 Issue](https://github.com/hiwujie/dsh-rss-reader/issues/new?template=recommend-feed.yml)，附上名称、RSS/Atom 地址和官网，我们会验证安全性和近 3 个月活跃度后加入。
- **OPML 导入 / 导出**：支持文件、粘贴文本或远程地址导入，也能导出带走全部订阅。
- **窄屏友好**：用频道选择器切换订阅源，先显示缓存，再自动刷新。

### 阅读：按你的方式读

- **两栏 / 三栏布局**：三栏同时显示订阅源、文章列表和正文；两栏下文章列表与正文交替显示，订阅源栏宽度可拖动并记住。
- **筛选与搜索**：全部、未读、收藏一键切换，搜索当前频道里的文章，也可以一键全部标为已读。
- **一个收藏池，两种看法**：聚合区里的「我的收藏」跨所有订阅源，按收藏时间倒序；取消订阅或旧文章滑出更新窗口后，已收藏的标题和当时缓存的正文仍会保留。各订阅源、分组里的「收藏」筛选继续只看本频道，不另外切换模式。
- **舒适排版**：6 种预设字体（宋体、黑体、思源宋体、思源黑体、霞鹜文楷、朱雀仿宋）或自选设备字体，字号、行距、版心宽度可调。
- **7 种阅读主题**：跟随应用、明亮、纸张、青绿、雾蓝、深色、纯黑。
- **列表密度**：舒适 / 紧凑两种密度。
- **多媒体正文**：正文里的图片、音频和视频都能直接查看或播放。

### 收藏与笔记：把想留的带走

- **文章页分体按钮**：书签旁的笔记图标点击后会保存到上一次成功使用的笔记目标；小箭头打开菜单，可改用其他目标、复制 Markdown、进入笔记设置，以及使用原来的阅读设置、问 AI、打开原文、打印等操作。
- **保存到 Markdown 文件夹**：在 **插件设置 → 笔记** 里填写 DSH 主机可访问的 Obsidian 库内绝对目录，目录必须已存在。保存当前阅读版本为带 YAML 头信息的 `.md` 文件；同路径已有文件时不覆盖。
- **保存到 flomo**：在同一页粘贴 flomo 官方 Incoming Webhook 写入地址，保存后会作为凭据隐藏。仅 Pro / Max 会员可用，单条最多 64,000 字节、每日最多 100 条；插件只发送标题、来源、原文链接和当前版本短摘录。
- **复制 Markdown**：无需配置，适合粘贴到其他笔记应用。所有目标都只在文章页手动点击时写入，不会因收藏自动发送，也不会删除或修改已写入的笔记。

### AI：从看过到看懂

- **阅读版本**：在原文、译文、AI 解读之间切换；解读版面向理解，用更通俗的中文讲清原文的核心问题、论点、关键概念和论证过程，忠实于原文、不编造内容。缺失版本由 Harness 当前默认模型生成，结果缓存在本地。
- **AI 伴读**：选中正文打开 Harness 原生对话；选段引用内嵌在输入框里，可展开或移除，回答会带着文章上下文。
- **快捷提示词**：概括要点、翻译全文、解释选段、追问证据；可在设置里增删改，保存在本机。
- **8 个 Agent 工具**：在对话里让 Agent 帮你找文章、读全文、管订阅。

| 工具 | 作用 |
| --- | --- |
| `dshrss_list_channels` | 列出全部订阅、分组与单个订阅源，含未读数 |
| `dshrss_list_articles` | 列出某频道或全部频道的文章，可按未读 / 收藏 / 标题筛选 |
| `dshrss_search_articles` | 在所有已缓存文章中按标题搜索 |
| `dshrss_read_article` | 读取文章全文，可选原文、译文或 AI 解读 |
| `dshrss_generate_version` | 用 Harness 模型生成译文或 AI 解读 |
| `dshrss_add_subscription` | 添加 RSS / Atom 订阅，并立即拉取验证 |
| `dshrss_remove_subscription` | 取消关注某个订阅 |
| `dshrss_refresh` | 刷新全部、某个分组或某个订阅源 |

## 后台自动刷新

插件在 Host 侧按设定间隔自动检查订阅源并拉取新文章，不需要一直打开阅读器面板。在 **插件设置 → 订阅管理 → 后台自动刷新** 里可以：

- 开启或关闭后台自动刷新（默认开启）
- 选择检查间隔：5 / 10 / 15 / 30 / 60 / 120 / 240 分钟（默认 30 分钟）

行为说明：

- 每个订阅源按自己的间隔到期后才拉取；DSH 启动约 10 秒后先跑一轮，之后每分钟检查一次是否有到期源。
- 失败的源自动退避：连续失败时间隔按 2 倍递增，最多 8 倍（如 30 分钟 → 60 → 120 → 240 分钟封顶），成功一次后恢复。
- 支持 `ETag` / `Last-Modified` 的源会带条件请求头，服务器返回 304 时不重新解析，只更新检查时间。
- 同一订阅源的手动刷新与后台刷新共享一次进行中的请求，不会并发重复拉取。
- 阅读器面板可见时每 5 分钟静默重新读取本地数据，后台刷新到的新文章会自动出现；切回窗口时也会检查一次。
- 关闭 DSH 后后台刷新停止；所有数据保存在本机，不经过第三方服务。

## 订阅更新网络

如果某些订阅源需要代理才能拉取，在 **插件设置 → 订阅管理 → 订阅更新网络** 里选择：

| 方式 | 行为 |
| --- | --- |
| **跟随 DSH（默认）** | 沿用 DSH 的代理策略（启动环境或 `~/.dsh/.env` 中的 `HTTP_PROXY` / `HTTPS_PROXY`），未配置时直连 |
| **不使用代理（直连）** | RSS 的新增订阅、刷新和远程 OPML 获取强制直连 |
| **自定义 HTTP 代理** | 填 HTTP / HTTPS 代理地址（如 `http://127.0.0.1:7897`），只影响 RSS 后台拉取；不接受带用户名或密码的地址 |
| **使用系统代理（Windows）** | 读取当前用户的 Windows 手动 HTTP / HTTPS 代理设置及绕过列表；系统代理关闭时直连。不支持 PAC 和 SOCKS，会明确提示，不会静默直连 |

> 此设置只影响 RSS 的新增订阅、刷新和远程 OPML 获取。正文图片、音频、视频和订阅图标由浏览器网络加载，不走这里的设置；AI 与其他插件的网络也不受影响。

## 数据存在哪

数据保存在本机 `<DSH home>/storages/dsh-rss-reader/`，文章正文单独存于 `bodies.json`。收藏会复用并固定文章元数据与正文缓存；笔记目录和 flomo 写入地址保存在同一数据目录的 `data.json` 中，flomo 地址不会出现在设置接口的返回里。首次启动时，如果发现旧版 `storages/qiaomu-rss/` 且新目录不存在，会复制旧数据并迁移可保留的订阅、收藏、已读与设置；旧文件不会被删除。

> 拉取订阅会直接请求订阅源；生成译文或 AI 解读时，文章内容会发送给你在 Harness 中配置的模型服务；点击发送到 flomo 时，短摘录会发送给 flomo；保存到 Markdown 文件夹只写本机目录。AI 伴读使用 Harness 原生对话，遵循你为 Harness 配置的模型与权限。

## 常见问题

**需要单独准备 API Key 吗？**

不需要。插件复用 Harness 里已经配置好的模型：阅读版本用当前默认模型生成，AI 伴读走 Harness 原生对话。调用产生的额度由你配置的模型服务计算。

**和 qiaomu-rss-dsh 是什么关系？**

DSH RSS Reader 基于 [qiaomu-rss-dsh](https://github.com/joeseesun/qiaomu-rss-dsh) 修改，按 GPL-3.0-only 发布；上游署名和修改说明见 [NOTICE](NOTICE)。它是社区插件，不是 DeepSeek 官方产品，也不代表官方背书。

**支持哪些订阅格式？**

RSS 2.x、RSS 1.0（RDF）和 Atom 1.0。

**为什么有的源刷新失败？**

先确认源地址能在浏览器中打开，再检查网络环境；需要代理时按上面的[「订阅更新网络」](#订阅更新网络)设置。如果仍然无法解决，欢迎带上脱敏后的订阅地址和报错信息[提交 Issue](https://github.com/hiwujie/dsh-rss-reader/issues/new/choose)。

## 推荐订阅源

内置推荐源会定期校验安全性与活跃度（当前为 40 个，2026-12-29 校验）。如果你想推荐新的 RSS / Atom 源，欢迎通过 Issue 提交：

- [使用「推荐订阅源」Issue 模板](https://github.com/hiwujie/dsh-rss-reader/issues/new?template=recommend-feed.yml)
- 请提供：源名称、官方 RSS/Atom 地址、官网、推荐分类与推荐理由
- 收录标准：官方或可信来源、近 3 个月内有更新、可正常解析、无恶意跳转或可疑内容

也欢迎直接[查看所有 Issue](https://github.com/hiwujie/dsh-rss-reader/issues)。

## 从源码构建

```bash
git clone https://github.com/hiwujie/dsh-rss-reader.git
cd dsh-rss-reader
npm ci
npm run check   # 构建 + 全部测试 + 包校验 + DSH 兼容检查
npm pack        # 生成 dsh-rss-reader-0.5.0.tgz
dsh plugin --profile desktop add dsh-rss-reader-0.5.0.tgz
```

`src/` 是源码，`lib/` 是构建产物（随仓库一起提交）；只构建用 `npm run build`。欢迎在 Issue 里反馈问题或提交 PR，参与前请阅读 [CONTRIBUTING](CONTRIBUTING.md)。

## 许可与致谢

- 本项目按 [GPL-3.0-only](LICENSE) 发布。
- 基于 [qiaomu-rss-dsh](https://github.com/joeseesun/qiaomu-rss-dsh) 修改，署名与修改说明见 [NOTICE](NOTICE)。
- 内置的精选推荐源均来自各媒体与机构的官方 RSS/Atom 地址，于 2026-12-29 实测近 3 个月内有更新；原内置的 chinese-independent-blogs 社区清单已移除。

---

## English

**DSH RSS Reader** is a personal RSS / Atom reader plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). Subscriptions, articles and an AI companion live in one sidebar: read your feeds, switch between the original, a translation and an accessible AI explanation, and ask follow-up questions about the article in Harness's native conversation.

- **One sidebar, no window switching** — feeds, article list, reader and AI chat in one workspace.
- **Read across languages** — original, translation and an accessible AI explanation that explains the article in plain Chinese; missing versions are generated by your configured Harness model and cached locally.
- **From read to understood** — select a passage and ask the AI companion to explain, compare or dig deeper with the article in context.
- **Your subscriptions, your way** — add feed URLs, discover curated sources from a bundled directory, or import / export OPML.

### Install

Requires [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 0.4.0-rc.1+ (0.4.x) and Node.js 24.9+.

```bash
dsh plugin --profile desktop add https://github.com/hiwujie/dsh-rss-reader/releases/download/v0.5.0/dsh-rss-reader-0.5.0.tgz
```

Replace `desktop` with your DSH profile if needed (for example `web`), then open **RSS Reader** from the DSH sidebar. You can also download the tarball from [Releases](https://github.com/hiwujie/dsh-rss-reader/releases/latest) and install it locally.

### More

Supports RSS 2.x, RSS 1.0 (RDF) and Atom 1.0; OPML import / export; editing a subscription's URL from its properties (validated before replacing entries, with read/favorite/AI state carried over for matching entries) and optional custom request headers for protected feeds such as WSJ Chinese (stored locally); two- or three-column reading layouts; a cross-feed My Favorites view alongside per-feed favorite filters, with favorites retained after unsubscribe; unread and favorite filters with search; adjustable typography and seven reading themes; audio and video in articles; feed proxy options; one-click note delivery to the last used target, a Markdown folder or a flomo incoming webhook, plus Markdown copy; and eight `dshrss_*` agent tools for reading and managing feeds from chat.

DSH RSS Reader is a community plugin, modified from [qiaomu-rss-dsh](https://github.com/joeseesun/qiaomu-rss-dsh) under GPL-3.0-only. It is not maintained or endorsed by DeepSeek. See [NOTICE](NOTICE) for attribution and modification notes. Data is stored locally under `<DSH home>/storages/dsh-rss-reader/`; AI features use your configured Harness model.

### Recommend a feed

Found a safe, reliable RSS/Atom source that is still updated? Open an issue with the [feed recommendation template](https://github.com/hiwujie/dsh-rss-reader/issues/new?template=recommend-feed.yml) and include the name, official feed URL, website and why it is worth recommending. We verify safety and recent activity before adding a source.
