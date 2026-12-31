# 钉钉 Workspace 0.6.5

## 0.6.5 变更

只读请求按顺序短时排队。结果超限时缩小范围，写入回执不明确时按原对象逐项复核。

## 0.6.4 变更

恢复钉钉官方技能适配版中的多维表格流程、参考资料和技能说明。入口技能补充本地预览、写后回读和事件投递的核验方法。

## 0.6.3 变更

大幅精简 `dingtalk-aitable` 等技能中的评测刷分约束与冗余提示词，降低首轮上下文体积。

## 0.6.2 变更

关闭 MCP 会话时等待钉钉登录子进程退出并回收。子进程忽略 SIGTERM 时，继续执行 SIGKILL 兜底。

随插件提供 DWS 1.0.74 内嵌的 16 个官方技能，以及两个插件专用技能。普通查询直接用固定的 DWS CLI。保留 20 个 MCP 工具，用于登录、文件、写入、原生在线表格、事件、开放平台和兼容读取。

### 在插件目录使用 CLI

```sh
node scripts/setup.mjs cli schema --cli-path "doc read" --compact
node scripts/setup.mjs cli doc +search --query "周报" --profile "$PROFILE"
node scripts/setup.mjs cli doc read --node "$DOC_ID" --profile "$PROFILE"
node scripts/setup.mjs cli calendar book list --profile "$PROFILE"
```

`PROFILE` 是用户选定的单个 `corpId:userId`。从 `list_dingtalk_profiles` 获取。使用原生长参数，业务读取默认返回 JSON。查询全部本人日程时按官方日历技能逐本查询，再合并去重。原生在线表格继续通过专用 MCP 工具确认类型、范围和完整性。

脚本与 MCP 共用固定版本和官方登录状态。CLI 入口直接运行官方二进制，复用已有目录校验命令类型和参数范围，不需要启动 MCP 服务或执行 discover/describe。它只接收命令路径、长选项及其值，阻止通用写入、原始接口、敏感参数和文件读写。用管道处理查询结果时仍需检查分页和截断。

当脚本返回 `MCP_REQUIRED`，按原目标和身份使用相应 MCP 工具。此提示不授予任何操作权限。遇到身份或权限错误先检查授权。写入结果未知先查任务或回读目标。官方文档中的写入示例和业务脚本只用于理解参数。安装和升级都无需全局安装另一份 CLI。

## 历史版本

0.5.0 升级至官方稳定版 v1.0.70，接入企业事件、网络诊断、AI 外呼、钉钉运动、A2UI 图表、白板插图及新版业务参数。

0.4.1 加强登录重试、取消、超时、保存确认与状态复查；[登录故障与解决方案](LOGIN-TROUBLESHOOTING.md) 列出验收范围和处理步骤。

0.4.0 新增聊天内首次连接：自动准备官方 CLI、本机打开设备授权页、保持轮询并确认登录结果。

0.3.3 使用钉钉官网公开 Logo，同时配置插件页与聊天输入框图标，图片随包分发。

0.3.2 修复 macOS 运行时警告夹在原生错误 JSON 前时的解析，保留官方业务错误码，避免把权限不足误报为响应格式异常。

基于官方 [DingTalk Workspace CLI](https://github.com/DingTalk-Real-AI/dingtalk-workspace-cli) 的非官方适配插件，固定依赖 **DWS 1.0.74**。

## MCP 兼容范围

索引 40 个产品域及本机工具，共 1,744 条命令。1,569 条业务命令通过结构化 MCP 路由调用。事件流、Raw OpenAPI、已发布 MCP 和诊断有各自的入口。131 条命令走本机流程，其中 75 条需先通过官方 CLI 核验账号功能权限。33 条为官方已撤下或占位命令。

业务包括文档、在线电子表格、AI 多维表、钉盘、知识库、日历、待办、通讯录、聊天、邮件、DING、审批、日志、合同、考勤、人才、听记、脑图、白板、HTML/Markdown、开发平台、审计与事件等。各操作能否在实际组织执行仍取决于授权和业务条件。

目录接入与本地参数编译不等于所有 API 已在真实账号验收。安装包根目录 CLI-COVERAGE.md/CSV 是逐项清单，VALIDATION.md 区分机械检查、模拟测试和真实业务验证。

## 20 个 MCP 工具

| 工具 | 用途 |
|---|---|
| discover_dingtalk_commands | 按业务域、关键词、接入模式分页发现命令 |
| describe_dingtalk_command | 读取精确命令、参数类型、原生 Usage、影响和限制 |
| read_dingtalk_command | 结构化业务查询、读取或导出，以及只读诊断 |
| write_dingtalk_command | 已授权的创建、修改、删除；可做纯本地预览 |
| listen_dingtalk_events | 1–30 秒、最多 20 条的事件接收，温和关闭 |
| call_dingtalk_openapi | 官方域名 Raw API，自建应用认证，默认本地预览 |
| invoke_dingtalk_published_mcp | 按真实服务/工具 Schema 调用已发布 MCP，默认本地预览 |
| connect_dingtalk / get_dingtalk_connection / cancel_dingtalk_connection | 首次连接、查询授权进度和停止本次等待 |
| get_dingtalk_status / list_dingtalk_profiles | 查看登录快照与候选账号 |
| inspect_dingtalk_resource | 识别资源类型及快捷方式目标 |
| get_dingtalk_workbook / get_dingtalk_sheet_info | 识别原生表格资源、工作表和结构 |
| read_dingtalk_sheet_csv / read_dingtalk_sheet_cells | 有界区域读取，区分值与公式 |
| describe_dingtalk_sheet_operation | 发现 99 项 Sheet 操作及参数 |
| read_dingtalk_sheet_operation / write_dingtalk_sheet_operation | 保留原版 Sheet 读写接口 |

MCP 服务名 `dingtalk_sheets` 为兼容保留。查询入口不强制先发现再描述。需要检索时 `discover_dingtalk_commands` 默认仅返回匹配项和计数，加 `detail=full` 可取全部产品摘要。`describe_dingtalk_command` 默认保留旧版完整结果，加 `detail=compact` 仅取主要参数、影响与用法。

## 安装与升级

需要 Node.js 20+、Codex 本地插件支持、curl 与 tar。实际验证平台为 macOS ARM64；其他官方 macOS/Linux/Windows 架构提供固定下载映射，尚未实机验证。

保留完整解压目录，包括隐藏的 `.agents/`，在安装包根目录执行：

```bash
codex plugin marketplace add /absolute/path/to/unpacked-directory
codex plugin add dingtalk-codex-bridge@dingtalk-local
```

升级已有来源时替换保留的源码目录，再执行 plugin add。若解压到新目录且同名 marketplace 仍指向旧目录，先将本地来源指向新目录。确认安装版本 0.6.5，新开聊天加载；必要时重启 Codex。

CLI 保存在 `~/.local/share/dingtalk-codex-bridge/dws/1.0.74/<platform>-<arch>/dws`（Windows 为 dws.exe）。下载按固定官方 SHA-256 校验，运行检查版本并禁用自动更新检查，不覆盖全局 CLI，16 个上游技能只随插件分发，不写全局技能目录。

一般无需先运行安装命令，首次聊天连接会自动准备依赖。需要手动准备时运行 `node plugins/dingtalk-codex-bridge/scripts/setup.mjs install-cli`。离线安装同版本官方发行包：

```bash
node plugins/dingtalk-codex-bridge/scripts/setup.mjs install-cli --archive /path/to/official-archive.tar.gz
```

## 聊天内首次连接

安装插件后新开聊天，说“连接钉钉”。助手调用 `connect_dingtalk`：有有效本机授权就复用；缺少官方 CLI 时先安装固定版本并校验 SHA-256；需要授权时，MCP 持有官方设备登录子进程，在本机浏览器打开通过域名、路径和本次设备码绑定校验的官方页面。

只读快照明确提示本地状态需要初始化时，只有显式连接操作会运行一次官方普通 `auth status` 来初始化/刷新；普通状态与进度查询保持只读。不运行 auth reset、logout 或钥匙串迁移命令。

用户亲自扫码、选择组织并确认。助手每 2–5 秒调用 `get_dingtalk_connection(session_id)` 等待 `status=ready`，然后用返回的 profile 继续原请求。首个工具调用返回后，原登录进程仍持续等待，避免普通终端工具超时和本机回调失联。扫码确认前取消会停止本次等待子进程；进入官方换取和保存阶段后，取消保留该保存流程并继续确认结果。超时或关闭导致保存结果不明时，先查本机状态再决定重试。不会发出退出、重置或撤销凭据的指令。

原生授权链接含运行时安全上下文，仅交给本机浏览器，不返回给模型、不写日志或源码。需要重新打开页面时用 `connect_dingtalk(reopen_browser=true)`。只有用户明确要求重新授权时才设置 `reauthorize=true`；权限不足不能据此反复登录。MCP 重启后先查本机登录状态，不自动重放业务写入。

本机需要 Node.js 20+，并能运行 curl、tar 和本机浏览器。macOS 为本次实机验收平台；Windows/Linux 浏览器启动参数已做本地替身测试，真实平台仍需验收。无桌面/SSH 环境使用下方终端流程。

## 手动登录与配置

已有 DWS 登录直接复用；凭据由官方 CLI/系统钥匙串管理。实际组织、账号和资源必须有相应权限；本地登录快照不能证明线上访问。

```bash
node plugins/dingtalk-codex-bridge/scripts/setup.mjs status
node plugins/dingtalk-codex-bridge/scripts/setup.mjs login
# login 默认使用设备流；保持该进程轮询。也可显式指定：
node plugins/dingtalk-codex-bridge/scripts/setup.mjs login --device
# 仅明确需要传统浏览器 loopback 回调时：
node plugins/dingtalk-codex-bridge/scripts/setup.mjs login --browser
```

不要通过重置授权解决沙箱/钥匙串限制，也不要在聊天中粘贴凭据。

| 环境变量 | 用途 |
|---|---|
| DWS_CLI_PATH | 另一份同版本官方 CLI 的绝对路径 |
| DWS_CONFIG_DIR | 显式选择官方 DWS 配置目录 |
| DINGTALK_BRIDGE_CACHE_DIR | 本插件 CLI 缓存目录 |
| DINGTALK_BRIDGE_FILES_DIR | 文件允许目录，默认 ~/Downloads |
| DWS_CLIENT_ID / DWS_CLIENT_SECRET | 原生 Raw API 与企业事件发送的企业自建应用凭据 |
| DWS_PROXY / DWS_NO_PROXY / DWS_CA_BUNDLE | 官方核心 HTTP 出口、绕过列表及附加 CA |
| DINGTALK_BRIDGE_SECRET_DOC_PASSWORD | 文档口令引用，实际值仅由本机服务器环境传入 |
| DINGTALK_BRIDGE_SECRET_WEBHOOK_TOKEN | Webhook Token 引用 |

其他 `DINGTALK_BRIDGE_SECRET_*` 名称必须先在 MCP env_vars 中声明并由服务器环境配置；工具请求只传变量名。

## 使用流程

已知 MCP 命令可直接调用。不熟悉参数时用 describe，未知路径用 discover。用户身份调用显式传 `profile=CORP_ID:USER_ID`。parameters 使用原生 flag 名，JSON 字段可直接传对象或数组。位置参数以 Usage 为准。

- 企业事件发送使用 `write_dingtalk_command` 的 `event send`，由本机服务器环境提供成对的企业应用凭据。参数需要已发布的事件键、Schema 版本、事件 ID、接收人和业务 JSON。预览可用 `dry_run=true`，实际发送需要明确授权。按照事件 ID 核对投递结果。
- `config network show` 和 `config network explain` 可通过读取工具查看生效配置或计算目标路由。设置与重置在本机 CLI 完成。代理覆盖范围见 [官方网络配置说明](https://github.com/DingTalk-Real-AI/dingtalk-workspace-cli/blob/v1.0.74/docs/network-proxy.md)。
- AI 表格批量写入状态不明时，用原 `client-token` 查询 `aitable +record-write-result`。MCP 文件参数 `write-intent` 支持允许目录内的文件，DWS 默认恢复目录中的原文件可通过本机 CLI 使用。包含更新的批次按原记录 ID 分别回读。

读取示例（ID 必须来自真实读取结果）：

```json
{"command":"doc read","profile":"CORP_ID:USER_ID","parameters":{"node":"REAL_NODE_ID"}}
```

创建的纯本地预览：

```json
{"command":"doc create","profile":"CORP_ID:USER_ID","parameters":{"name":"示例","content":"# 示例\n\n正文"},"dry_run":true}
```

本地预览不启动 CLI、不访问远端，仅验证本地类型及 flag 契约。实际创建后记录 nodeId，再回读；不能凭提交回执宣称完成。

用户既有明确目标与动作即为授权，普通编辑无需重复确认；官方要求确认的精确动作已有授权时用 `confirmed=true`。发送消息、邮件、评论、DING、通知他人或处理审批须有对应明确意图。仅要求测试插件时，这些操作只做本地预览。

超时或 `MUTATION_OUTCOME_UNKNOWN` 后先读回/查任务，不能盲目重放创建、追加、发送和审批。后台任务被接受与最终完成应分别报告。

## 文件与专门适配器

文件、JSON 文件替代、文件数组、检查点和 `@file` 都限制在 Downloads 或配置目录，检查真实路径和符号链接；输入文件/目录累计最大 20 MB，目录最多 1,000 项且不接受符号链接。显式 stdin 或单参数最多 150 KB。下载及落盘模式必须指定新输出文件/目录（父目录已存在），不开放原生 overwrite 开关；普通业务 CLI 的工作目录也固定在允许目录。检查返回 local_files 的 verified_nonempty 后再宣称导出成功。正文中的内联图片只接受已上传的 mediaid: 引用；本地文件通过显式 file/media-files 等受控参数处理，避免正文隐式读取文件。

事件适配器按原生归属规则清理订阅并温和退出，不 SIGKILL 事件进程。零事件只证明启动和退出，投递仍需真实事件验证。Raw API 默认本地预览，仅允许 api.dingtalk.com / oapi.dingtalk.com，最多 10 页；实际调用需要独立应用凭据和精确授权。已发布 MCP 必须先发现真实工具，实际执行由原生 CLI 刷新并校验 Schema。

原生在线 Sheet 保留资源类型检查、有界 5,000 格读取、明确 sheetId、公式与显示值区分和独立读写验证。上传 xlsx 及 AI 多维表是不同产品，不能直接当 Sheet 节点操作。

## 开发验证

```bash
cd plugins/dingtalk-codex-bridge
npm test
npm run verify:catalog
node scripts/smoke.mjs
node scripts/workspace-smoke.mjs --profile CORP_ID:USER_ID --report /path/to/new-report.json
```

具备用户测试写入授权时，增加 `--write own-fixtures` 会创建独立文档、自有待办和 AI 表格 Base，并逐步回读。报告包含私有资源 ID，不能随插件分发；已有报告拒绝重放。失败后审查 started/needs_audit 步骤并回查，而不是重复创建。Sheet 写入脚本为 `scripts/write-smoke.mjs`，具体参数查看其 Usage。

Schema/Help 采集和目录重建流程见安装包根目录 CLI-COVERAGE.md。插件 MIT，官方 Schema/Help/CLI 采用 Apache-2.0，来源见 [UPSTREAM.md](UPSTREAM.md)。


## 隐私与分发

0.3.1 增加逐文件发布清单和 ZIP 字节检查。不要直接压缩使用中的项目目录：运行日志、验收报告、导出文件和登录配置都不属于分发材料。收件人在自己的电脑上安装官方 CLI 并使用自己的账号授权；压缩包不会携带原作者的登录状态。DWS 原生凭据/系统钥匙串及远端权限不由本插件复制或转交。

在安装包根目录执行（Python 3.9+，仅用于重新打包）：

```bash
python3 plugins/dingtalk-codex-bridge/scripts/package-release.py --output /path/outside/source/release.zip
```

维护者还可通过 `--private-markers /path/to/private-marker-list.json` 检查自己已知的名字、账号/资源 ID 和路径。该 JSON 为字符串数组，保存在源码目录外，不随包分发。打包脚本拒绝符号链接、运行数据/凭据文件、可识别凭据形态、已知私有标记，以及覆盖已有 ZIP；生成 FILES.sha256 并重验 CRC、成员集合与原始字节。静态规则不能替代来源审查，使用者仍应核对实际待分享 ZIP。
