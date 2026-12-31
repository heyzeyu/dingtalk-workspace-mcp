# dingtalk-workspace-mcp

<img src="plugins/dingtalk-codex-bridge/assets/dingtalk.png" width="80" height="80" alt="DingTalk" />

钉钉 Workspace，当前版本 **0.6.5**。

## 0.6.5 变更

只读请求按顺序短时排队。结果超限时缩小范围，写入回执不明确时按原对象逐项复核。

## 0.6.4 变更

恢复钉钉官方技能适配版中的多维表格流程、参考资料和技能说明。入口技能补充本地预览、写后回读和事件投递的核验方法。

## 0.6.3 变更

大幅精简 `dingtalk-aitable` 等技能中的评测刷分约束与冗余提示词，降低首轮上下文体积。

## 0.6.2 变更

关闭 MCP 会话时等待钉钉登录子进程退出并回收。子进程忽略 SIGTERM 时，继续执行 SIGKILL 兜底。

随插件提供 DWS 1.0.74 内嵌的 16 个官方技能，以及两个插件专用技能。普通查询直接用固定的 DWS CLI。保留 20 个 MCP 工具，用于登录、文件、写入、原生在线表格、事件、开放平台和兼容读取。

这是基于官方 CLI 的非官方开源适配插件。插件实现采用 [MIT 许可证](LICENSE)；上游元数据、第三方声明与钉钉品牌资源的来源见 [UPSTREAM.md](plugins/dingtalk-codex-bridge/UPSTREAM.md)。

- 索引 **1,744** 条命令，含 1,707 条官方 Schema 命令和 37 条本机工具命令。
- **1,569** 条业务命令接入统一结构化读写；事件、Raw API、已发布 MCP、只读诊断分别适配。
- **131** 条命令走本机流程，其中 75 条需由当前账号核验功能权限。另有 **33** 条官方不可用或兼容占位。
- 104 项 Node.js 测试和 9 项 Python 打包测试。真实业务验收范围按版本记录。

查看[验收记录](VALIDATION.md)和 [MCP 兼容清单](CLI-COVERAGE.md) / [CSV](CLI-COVERAGE.csv)。

## 安装与首次连接

本机需要 Node.js 20 或以上。官方 DWS CLI 会在首次连接时由插件下载并校验。

从 GitHub 克隆并安装：

```bash
git clone https://github.com/heyzeyu/dingtalk-workspace-mcp.git
cd dingtalk-workspace-mcp
codex plugin marketplace add .
codex plugin add dingtalk-codex-bridge@dingtalk-local
```

也可使用 [Gitee 仓库](https://gitee.com/qts_server/dingtalk-workspace-mcp)，安装步骤相同。

使用 ZIP 时，保留整个解压目录，包括隐藏的 `.agents/`，进入根目录后从添加 marketplace 的命令开始执行。Node.js 要求 20 或以上；Python 仅用于维护与重新打包。

安装后新开一个聊天，直接说：

> 连接钉钉，帮我完成首次授权。

插件会检查并准备官方 CLI，在本机浏览器打开钉钉官方授权页。你只需扫码、选择组织并确认；插件会保持设备授权进程，检查完成后继续原来的操作。首次连接不使用 `127.0.0.1` 回调，也不要求把 Token 或授权链接粘贴到聊天中。

已有可读取的 DWS 登录会直接复用。若授权页没有打开，可以说“重新打开钉钉授权页面”；等待期间不要重复发起登录。通过当前账号读取真实资源后，才能确认对应的组织与资源权限。

更新旧版后需重新打开聊天，必要时重启 Codex。安装包不含凭据、企业资源内容、真实账号 ID 或 CLI 二进制。

SSH/无桌面环境、无法访问 GitHub、Node.js 不可用以及组织尚未开通 CLI，仍需要相应环境处理；本次桌面引导重点验证 macOS。手动安装、离线安装与终端设备授权见插件 README。

[登录故障与解决方案](plugins/dingtalk-codex-bridge/LOGIN-TROUBLESHOOTING.md) · [使用和环境配置](plugins/dingtalk-codex-bridge/README.md) · [依赖来源与许可](plugins/dingtalk-codex-bridge/UPSTREAM.md)

分享前请使用 [发布打包脚本](plugins/dingtalk-codex-bridge/scripts/package-release.py)，以 release-files.json 为逐文件允许清单。分发检查与边界见 [RELEASE-REVIEW.md](RELEASE-REVIEW.md)。
