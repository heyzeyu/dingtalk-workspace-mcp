---
name: dingtalk-aitable
description: 管理与分析钉钉 AI 表格（多维表）：Base、数据表、字段、记录、评论、视图、应用页面、Widget、看板与仪表盘，支持自然语言问数、SQL 查询、CSV/Excel 导入导出、附件及数据源同步。原生在线电子表格走 dingtalk-sheets，文档编辑走 dingtalk-doc。
metadata:
  cli_version: ">=0.2.14"
  category: product
  requires:
    bins:
      - node
---

> **Codex 插件适配**　普通查询把本文和引用里的 `dws` 换成 `node "<插件根>/scripts/setup.mjs" cli`，插件根是本文件目录的上两级。命令后加单一 `--profile corpId:userId`，同一流程不换账号。不确定参数时查 `schema --cli-path "命令路径" --compact`。不使用全局 dws。
>
> 登录、写入、发送、审批、文件、事件、原始 API 和 `MCP_REQUIRED` 走[钉钉入口](../dingtalk-workspace/SKILL.md)的 MCP，原生在线表格走[表格入口](../dingtalk-sheets/SKILL.md)。下文业务脚本和写命令仅作流程或参数参考，不直接运行脚本、`--yes`、升级或登录命令。结果未知时先读回。

# 钉钉 AI 表格 Skill

监听记录、字段、视图、数据表或仪表盘变更时，使用 `dws event consume`，转到 [事件监听指南](../dingtalk-event/references/event-aitable.md)。DWS 会在启动前自动检查监听能力；不要直接调用 MCP 的 `get_event_capability`。普通数据查询或写入无需预检。

表单条件显隐使用 `aitable form field update --display-condition`（或 `+form-field-update`），清除用 `--clear-display-condition=true`。先用当前构建的 help/schema 确认入口；支持本表单单选 eq、单层 and/or、1至20条，值用选项ID。无接口能力时说明缺口，不能编造菜单。保留必填和固定隐藏，禁止用永久隐藏或取消必填替代跳题。查看 `verificationStatus/completedOperations/actual`；仅 verified 算完成，pending/unknown/partial 只读核对，不重放写入。

## 创建前先选对象

创建前先按用户指定的对象类型、所在容器和用途选择入口，再填写参数；名称不决定对象类型。

| 用户要的对象与用途 | 入口 |
| --- | --- |
| 数据表的看板视图/Kanban：按状态等字段分列，记录以卡片展示和流转 | `view create --view-type Kanban` |
| 仪表盘/Dashboard：汇总指标、趋势和多张分析图 | `dashboard create` |
| 已有仪表盘或 App 页面内的看板组件 | 对应父容器的 `chart create` 或 `app widget create`，`chartType=KANBAN_VIEW`；不另建父容器 |

明确要看板视图就保留视图目标；明确要仪表盘也不因名称含“看板”改成视图。仅说“销售看板”且上下文无法区分时，简短询问要“按列管理记录的看板视图”还是“展示指标趋势的仪表盘”；目标清楚时直接执行。命令失败或能力不足时说明缺口，不静默创建另一种对象代替。

交付前利用本轮回执和必要回读核对真实类型、父容器及关键配置：看板视图核对 `tableId/viewId`、`viewType=Kanban` 和所需分组；内嵌组件核对原 `dashboardId/pageId` 与 `chartType`。名称相同或接口成功不等于满足目标；类型不符时如实报告，不自动补建另一对象或删除已有对象。

仪表盘选图或不确定正式 `chartType` 时，先查[图表与组件类型](references/aitable/aitable-dashboard-chart.md#图表与组件类型)，再取所选类型的模板。

## 记录写入恢复要点

按当前回执按需参考：混合 `groupOutcomes` 读 [aitable-error-recovery.md](references/aitable/aitable-error-recovery.md#混合记录写入回执)，`+record-write-result` 读 [aitable-record-ops.md](references/aitable-record-ops.md#写入未知结果的只读恢复)，附件与更新读 [attachment](references/aitable/aitable-attachment.md) / [record-update](references/aitable/aitable-record-update.md)。

- 恢复时使用原回执或 checkpoint 中的 Base、Table 和记录 ID。创建组按 `clientToken` 或 `acceptedRecordIds` 对账，更新组按原 `requestedRecordIds` 回读。
- 更新/混合 upsert 的 `--records` 顶层为数组 `[{"recordId":"<原记录ID>","cells":{}}]`（创建项省略 `recordId`），不要包裹外层 `{"records":[...]}`。
- `cells` key 支持 `fieldId` 或表内精确匹配的唯一字段名；`--key-field-id` 仅接受字段 ID。
- 记录写入返回 `unknown`、`PARTIALLY_COMPLETED`、附件 `unconfirmed` 或 `retryable=false` 时停止后续写入，先只读核对，不盲目重放。
- 展示对象访问链接时，直接保留回执中的完整原始 URL（脱敏上传签名 URL 和 token），不自行拼接或改写参数。

<!-- DWS_RUNTIME_CONTRACT_START -->
## 最小 DWS 执行契约

- 钉钉业务操作只通过 `dws` CLI；本 Skill 明确发布的脚本可编排 `dws` 并完成预签名文件上传。结构化读取使用 `--format json`，按真实返回判断结果。references 中的复合 shell 示例仅供普通终端。写命令不加 `--jq`，避免执行后过滤失败丢失回执。
- **AI 表格命令执行：**按既有参数/确认规则组装命令，用宿主执行工具逐条原样执行，不附加 shell 管道、重定向、分号、`&&`、`cd`/`env` 前缀或 `echo`/`wc`。Schema/读取查询可按既有规则使用 CLI 原生 `--jq` 投影及 `--format`，不属额外命令加工；保留命令原始输出，不另加命令加工回执、触发展示或重复确认已核验结果。业务必需的独立读回及本地链接核对照常，组合核验不重复拆步；任务可分多次执行。不额外调用工具在浏览器中打开或展示结果；侧边栏由宿主 Hook 按支持范围处理，宿主明确要求的交付/登记仍按约定执行。
- 已知 leaf 直接执行。只有参数或安全语义不确定时，最多读取一次 `dws schema --cli-path "aitable <leaf>" --compact --format json`；仅当该 compact leaf Schema 与 Cobra 实际不一致时，才读取同一 leaf 的 `dws aitable <leaf> --help`。禁止通过父级 Help、产品 Help 或完整 Catalog 探索命令。
- 不猜命令、flag、字段、ID、账号或时间。后续 ID 必须来自真实返回；零命中、多候选或类型不明时停止并消歧。
- 解析目标、读取上下文和最终执行必须使用同一 profile；不得跨组织复用 userId、openDingTalkId 或 openConversationId。多账号组织只使用明确的 `isOrgCurrent=true` 默认账号；没有默认账号时要求用户指定，禁止选择第一项、最近登录或最近使用账号。
- 不输出或记录 token、refresh token、appSecret、webhook token 等凭据；宿主已注入认证时不要索要凭据。
- 写操作必须符合用户明确意图。是否需要确认以最终 Runtime gate 和 Schema 为准；本轮用户已明确要求执行、目标与影响无歧义的非破坏性写操作时，该明确指令就是本次确认，首次调用直接携带 Runtime 所需的 `--yes`，不先制造 `confirmation_required`。文件导入是非幂等操作，仍按 Golden Route 先触发 Runtime 确认门禁，确认后再追加 `--yes`。删除、停用自动化等破坏性或高风险动作仍须先说明对象、动作与影响并取得独立确认。仅补确认标记时，保持目标、名称、字段、类型及其他业务参数不变，不夹带修正，不使用占位类型或重复 JSON 键。
- 写后按任务结果契约验证；不能仅凭退出码宣称成功。部分结果、未知投递状态和失败项必须如实保留。
- Runtime Schema 是当前能力与安全语义的权威来源；同一 leaf 任务内只读一次并复用。只有 Schema 缺字段、含义不清或与真实执行冲突时才读 leaf Help；版本、profile 变化或出现契约错误时立即作废缓存。
- mutation 返回、HTTP 200 和退出码 0 都只是调用回执，不是最终对象状态。写后必须清除受影响的读取缓存，用返回的真实 ID/唯一键发起独立读回，不复用写前结果。
- 同一 Base 的写入默认串行；只有不同 Base、无数据/ID/顺序依赖且失败可独立回读时，才允许受控并发写。无依赖只读调用默认最多 4 路并发。
- 写调用超时、连接中断或返回结果未知时，禁止原样自动重放；先查真实状态。只读调用可对瞬态错误做有上限重试。
- 结构化结果可能是统一 `ok/outcome`、旧 `status` 或 boolean `success` 信封；不固定假设 `data` 层级。`partial_failure` 可以在 stdout 中并返回退出码 7，必须先解析信封再判断执行结果。
- 文件上传返回的 `uploadUrl`、token、authorization、signature 等是凭据；不输出、不写日志，结构化错误也要递归脱敏。
- 时间戳面向用户展示时转换为带时区的可读时间；默认使用当前会话时区，必要时同时保留原值。
- 遇到认证、权限、profile、confirmation 或未知错误时，只加载 `dingtalk-shared` 中对应 reference；不要连续猜测替代命令。
<!-- DWS_RUNTIME_CONTRACT_END -->

实际执行 `form share update` 或 `+form-share-update` 后，同时检查 `shareFormUuid`、`status`、`cpSynced`；`cpSynced=true` 表示分享闭环完成，部分失败或 `cpSynced=false` 时不要自行重放写入。

> 命令参考：[aitable.md](references/aitable.md)；PostgreSQL 只读查询：[aitable-psql.md](references/aitable/aitable-psql.md)；复杂命令按需加载 `references/aitable/*.md`；剧本：[06-data-analytics.md](references/06-data-analytics.md)。

<!-- VISIBLE_SHORTCUTS_START -->
## Shortcut 发现（按需）

`aitable` 当前有 140 条公开 shortcut，完整清单保留在 Runtime Catalog 与 Schema，不在高频产品根 Skill 中重复展开。已知 leaf 直接执行。参数只查 `dws schema --cli-path "aitable <leaf>" --compact --jq '{cli_path,parameters,constraints,confirmation}' -f json`；仅需且已发布 `result` 时查 outcomes/pagination，字段级再查 `data_schema`；缺失不以 Help/样例推断。Schema 不可用才读一次已知 leaf Help；`unknown flag` 用同 leaf Help 修正一次。`unknown command` 禁 Help：错误 suggestion → 已加载 Skill/reference 明确入口；均无则报漂移。禁全 Catalog/root/parent/product Help；低频 reference 不默认 Help；同一任务只读一个 Reference。

仅当根路由、精确 task reference 和 `references/aitable.md` 的低频原子索引都无法定位能力时，才执行 `dws shortcut list --service aitable --format json` 做最终回退；不要为已知意图加载完整 Shortcut Catalog 或产品级 Schema。
<!-- VISIBLE_SHORTCUTS_END -->

## Golden Route（高频复合任务）

- 数据来源确认是 AI 表格时使用 `ask` 问数流程；先确认并定位 Base，来源不明先澄清。
- 调用 `ask` 时尽量保留用户原问题中的时间、筛选条件与统计口径作为 `-q` 参数（最多 500 字符），回复中的数字与口径以工具返回结果为准，不要凭空编造数字。

用户原句：“按季度统计设备检修次数，分别列出东区和西区，并保留没有记录的季度。”

```bash
dws aitable ask -d <baseId> -q '按季度统计设备检修次数，分别列出东区和西区，并保留没有记录的季度。' --format json
```

已由当前 AITable 调用返回且类型已确认的 ID 直接使用；名称先唯一解析为稳定 ID。用户直接提供的 `/i/nodes/` URL 或来源未验证的 nodeId 先执行 `dws drive info`；若为 `extension=dlink`，将返回的 `result.fileId` 保存为快捷方式入口 ID 并传给 `dws doc info`，再逐跳读取目标 `linkSourceInfo`，最终确认 `extension=able` 后将目标 `linkSourceInfo.nodeId` 作为 baseId。解析失败、字段缺失、ID 重复或最终类型不是 able 时停止；只有明确移动、改名或删除快捷方式入口本身时才保留最初的 `result.fileId` 并切到 Drive。零命中或多候选时也停止，不默认选第一项。

确认数据来源是 AI 表格并定位 Base 后，自然语言问数（统计、计数、去重、占比或达标率、排名、按月/按周汇总，以及“有哪些”“是否每周都有”这类要从表里算出数字或做判断的问题）先执行 `dws aitable ask -d <baseId> -q '<原问题>' --format json`，问题原样传入；默认 Markdown 仅供人工展示，不用于 Agent 状态判断。服务端会生成并执行只读 SQL、做数据体检，返回「结论」和查询结果。附加语义核对失败时可能保留已有结论，不能声称所有结论均已通过语义核验。回复时以它的结论和表格为准：数字原样引用，可以删减，不补充它没有给出的统计、推断或“均/都/每”这类全称判断。总结类任务（如提炼某人工作总结）先用它取次数、日期、缺失周等数字事实，文字内容再从记录中提炼。JSON 中 `outcome=pending` 或 `data.status=pending` 时，只按 `meta.operation.next_command` 用同一 `askId` 续等并保持 `--format json`，不重新提问、不降级；缺少续等命令时保留 pending 并说明缺口，不猜命令。pending 的退出码 0 仅表示受理，不表示完成。全局 `--timeout` 默认 30 秒；长问题或续等可显式加 `--timeout 90`，这不承诺服务端在固定时限内返回。只有明确失败且非认证/权限拒绝时，才按下文说明原因并降级；超时或状态未知不当作明确失败。

在 AI 表格里写表、标注、建视图或看板时也一样：凡是要先从数据里算出来的内容（跨表匹配或比对、筛出符合条件的记录、计数、改一个条件后结果会怎样），第一步仍用 `dws aitable ask -d <baseId> -q '<原问题>' --format json`，按上述状态契约等待完成，再按它返回的名单和数字写表、写标题或说明。下游更新、标注等记录操作仍须获取并核对真实 `recordId`；结果未含 ID 时按已确认的唯一键定向查询，不把名称或行号当 recordId。不得全量读记录后逐条比对，也不得在 Agent context、Python、jq、JavaScript 或电子表格中本地心算/计算。回复、看板标题和卡片说明里的每个数字都要能在本轮工具返回中找到；想补充一个还没查过的数字，先用 `ask` 查，查不到就不写。

普通分析不因涉及 PostgreSQL/SQL/SELECT/JOIN 或跨表关联而跳过 `ask`。只有用户明确要求执行已写好的 SQL 或指定底层命令时，才可直达相应入口；非分析的原始记录筛选、排序、Top N 或字段投影可直接用 `record query`。普通分析只有 `ask` 明确失败且非认证/权限拒绝时，才说明原因并按原始意图降级：单表直接标量、分组或去重聚合用 `record stats` / `record group-stats`；同 Base JOIN、字段间算术、CASE、聚合后派生、汇总结果 Top N 或排名、窗口计算等复杂服务端分析用 `psql`。任一入口发生认证/权限失败都停止，先修复认证/权限，绝不跨入口规避。选用 `psql` 时先读 [aitable-psql.md](references/aitable/aitable-psql.md)，固定同一 DWS 入口，先用 `dws aitable psql -d <baseId> -l` 发现逻辑表，再用 `-t <tableId>` 查看列类型，使用返回的 `Name` 执行 `LIMIT 3` 最小查询，成功后才以 `-c <SQL>` 执行正式只读查询；`psql` 输出 PostgreSQL 表格文本，不添加 `--format json`。psql 明确失败且非认证/权限拒绝时，只能从原始意图重新判定：完全属于单表非分析原始记录时可改走 `record query`，完全属于单表直接统计且符合上述直达或降级条件时可改走 `record stats` / `record group-stats`；必须丢弃 psql 未完成结果并说明切换原因，复杂分析、结果合并和本地等价计算均禁止降级。

| 用户意图 | 唯一推荐入口 | 关键边界 |
|---|---|---|
| 从已确认的 AITable URL 解析稳定 ID | `dws aitable +url-resolve --url <URL>` | 解析表、视图、记录、字段、表单、App/Page、Application 和流程 ID；保留完整 URL 的定位参数，不远程解析 dlink；原始节点先按上文确认类型，dlink 使用已确认目标 |
| 按名称唯一定位并操作 Base/Table | `dws aitable +resolve-base --name <名称>` → `dws aitable +resolve-table --base <ID> --name <表名>` | 默认精确匹配；只有用户明确接受模糊匹配时才加 `--fuzzy` |
| 搜索 Base 候选或检查是否存在 | `dws aitable +base-search --query <关键词>` | 用户说“搜索/找一下/候选/如果没有就创建”时直接走本入口，不先调用 `+resolve-base`；返回 `hasMore/nextCursor`，仅 `hasMore=true` 时续页；AITable Base 名称不得路由到 `dws aisearch person` |
| 浏览 Base 下的数据表 | `dws aitable +list-tables --base <ID>` | 只返回 tableId/tableName，不加载字段 |
| 新建独立空白 Base，未指定自定义表结构 | `dws aitable base create --name <名称>` | 保留平台默认结构，不额外创建默认同名表或写入业务记录；不以 `tables=[]` 表达空白 Base；未独立核验记录数时，不宣称已验证零记录 |
| 新建 Base 与整套表字段 | `dws aitable +base-bootstrap --name <名称> --tables '[{"name":"<表名>","fields":[{"fieldName":"<字段名>","type":"text"}]}]' --yes` | 表对象键必须是 `name`，不是 `tableName`；字段使用 `fieldName/type/config`，可选 `description`；用户已明确要求新建时首次调用即带 `--yes`；用户未要求时不写示例记录；明确要求交付的表逐表核对登记及正文链接，使用各表自身入口，Base 不默认追加 |
| 复制 Base | `dws aitable +base-copy --base-id <B_OR_URL> [--target-folder-id <FOLDER_ID_OR_URL>] [--only-struct] [--new-name <名称>]` | `base-id` 可传 Base ID 或标准节点 URL；`target-folder-id` 可传 dentryUuid、标准节点 URL 或 Drive 文件夹 URL，省略时复制到源 Base 所在工作区根目录；参数解析与目标验证由 AITable MCP 负责 |
| 已有 Base 新建一张表与字段 | `dws aitable +table-bootstrap --base-id <ID> --name <表名> --fields '<JSON数组>' --yes` | 字段使用 `fieldName/type/config`，可选 `description`；自动按 15 个字段分片并读回验证 |
| 读取字段目录或完整配置 | `dws aitable field list --base-id <B> --table-id <T>` / `dws aitable +field-get --base-id <B> --table-id <T>` | 只需 fieldId/name/type 用 `field list`；需要 config 用 `+field-get`；不存在 `+field-list` 或 `+list-fields` |
| 按名称解析人员、部门或群组实体 | `dws aitable entity search --entity-type PERSON\|DEPARTMENT\|GROUP --keyword <名称>` | 返回候选和可用于筛选的稳定身份；零命中、重名、模糊命中或分页不完整时停止，不默认选择第一项 |
| 非分析的原始记录查询、筛选/排序、Top N 或字段投影 | `dws aitable +record-query --base-id <ID> --table-id <ID> [--record-ids <IDs>] [--field-ids <IDs>] [--filters <JSON>] [--sort <JSON>] [--query <关键词>]` | 用户要求“只返回/仅查看”指定字段时必须传对应 `--field-ids`，不能只在最终文本删列；自然语言统计或复杂分析先执行上述 `ask --format json`，仅明确指定底层命令或满足上述失败降级条件时才用 stats/group-stats 或 psql。已获用户明确许可的非分析完整逐行明细可直接使用原子 `record query --all --page-limit <N>`，不需要 ask，也不触发 psql 降级门禁；不得用于本地计算。 |
| 新增单条或批量记录 | `dws aitable record create --base-id <ID> --table-id <ID> --records <JSON>` | 当前无 `+record-create`；写前取字段定义，写后按新 ID 回读 |
| 按原写入 token 核对记录结果 | `dws aitable +record-write-result --base-id <B> --table-id <T> --client-token <原UUID> [--write-intent <原恢复文件>]` | 含创建的 `+record-upsert` 写前自动保存原操作号和恢复文件；回执已有 `writeIntentFiles` 时必须沿原文件核对，不能省略 `--write-intent` 或改写文件绕过身份/端点校验。unknown 为 pending，不代表未写入，停止后续写入，下一步仍按原 Base/Table/token/文件只读对账，不改成全表查询；applied 的 ID 集合不保证整批完整或输入顺序，未返回 ID 的记录仍未核实，不按数量差额或输入位置补写；完整 ID 集合确认后再逐 ID 核对实际值，查询失败不是可以重建的写入终态；创建组以 token 核对，更新组另按原 recordId 回读 |
| 更新已知 recordId | `dws aitable +record-update --base-id <ID> --table-id <ID> --records <JSON> --yes` | 自动分片并读回；只传需修改字段 |
| 查询一条记录的变更历史 | `dws aitable +record-history-list --base-id <ID> --table-id <ID> --record-id <ID>` | 已知 recordId 时直接执行，不探测 Help、Catalog 或全量 Schema |
| 管理一条记录的评论 | 查询用 `dws aitable comment list --base-id <B> --table-id <T> --record-id <R>`；创建、回复、更新和删除按需使用同组 leaf | 先读 [comment](references/aitable/aitable-comment.md)；topicId/commentKey 只复用同一记录真实返回；空评论页仍读取 `meta.pagination`，仅 `meta.pagination.endpoint_exhausted=true` 时停止，否则将 `meta.pagination.next_token` 原样传给下一次 `--cursor`；写入未知状态先 list 对账 |
| 按业务键同步或按条件批改 | 唯一键用 `dws aitable +record-upsert-by-key ...`；有界批改用 `dws aitable +record-bulk-patch ... --max-matches <N>` | upsert 仅允许 0 条创建、1 条更新；批改必须有 query/filters/record-ids 边界。无需数据计算的 update/upsert 直接执行；需计算条件或写入值时先 ask，后续操作仍核对真实 recordId；只有历史、分享、删除恢复、空行或特殊字段值才读 [record-ops](references/aitable-record-ops.md)；明确 AND/OR、日期或比较操作符只读 [filter-sort](references/aitable/aitable-filter-sort.md) |
| 生成记录分享链接并发送给联系人 | `dws aitable +record-share-links --base <B> --table <T> --record-ids <IDs>` → `dws chat +dm --to <姓名> --content <完整链接文本>` | AITable 只生成链接；用户要求“发送”时还必须完成真实发送，不能停在联系人解析 |
| 创建或复制视图 | 创建用 `dws aitable view create --base-id <B> --table-id <T> --view-type <Grid|FormDesigner|Gantt|Calendar|Kanban|Gallery> [--name <名称>]`；复制用 `dws aitable +view-duplicate --base-id <B> --table-id <T> --view-id <V> [--new-name <名称>]` | 创建和复制直接执行；需要配置时按下方“按需加载”选择一个 View Reference |
| 创建并验证 Dashboard，按需创建 Chart | 涉及数据计算时先执行上述 `ask --format json` 并等待完成，再 `dws aitable dashboard create --base-id <B> --name <名称>` → `dws aitable +dashboard-get --base-id <B> --dashboard-id <D>`；需要 Chart 时按下方“按需加载”处理 | 普通 Dashboard CRUD 可直达；分析步骤遵守 ask 的 pending、失败降级与认证/权限边界；只使用创建返回的真实 dashboardId，失败时不要猜同义命令或更换 dashboardId |
| 只查看 AI 表格应用模式 | `dws aitable app inspect --base-id <B>` / `dws aitable app page list-readonly --base-id <B>` | 固定 autoCreate=false；无 App 返回 APP_NOT_FOUND，不自动补建。能力未知时停止，不改用初始化入口 |
| 初始化或修改 AI 表格应用模式 | 明确接受初始化时 `dws aitable app get --base-id <B>` / `dws aitable app page list --base-id <B>`；按需 `app page create/update/move/delete` 或 `app widget create/get/list/update/delete` | 默认查询可能初始化 App。原子入口无需确认，`+app-get` / `+app-page-list` 在确认后使用 `--yes`。页面 `pageId` 同时是对应 Dashboard ID。Widget 的 `config`/`layout` 是完整对象，更新前先读回；创建操作未知状态时不得自动重放 |
| Base 内创建 Section 并移动节点 | `dws aitable +section-create --base-id <B> --name <名称>` → `dws aitable +section-move-node --base-id <B> --node-id <N> --new-parent-section-id <S>` → `dws aitable +section-list-nodes --base-id <B>` | Table、Dashboard、Section 都是 AITable 的 nsheet 节点；禁止改走 Wiki/Drive 文件夹或移动命令 |
| 将本地 CSV/XLSX/XLS 追加到已有表 | `dws aitable field list --base-id <BASE_ID> --table-id <TABLE_ID>` → `dws aitable +import-file --base-id <BASE_ID> --file <FILE_PATH> --table-id <TABLE_ID> --field-mapping '{"目标字段名":"源列名"}'` | 映射的键逐字使用 `field list` 读回的字段名（用户写 amount、表里是 Amount 就写 Amount），值使用源文件表头原文；只映射用户指定的列，以及名称、含义和单位都一致的同名列（同名列不需要用户点名，默认一并映射，也不为此反问，用户明确说只导入某几列时才排除），其余源列不导入、目标字段留空；原价与实付价、单价与总额、含税与不含税都算不一致；用户已给出映射时直接执行，不再反问；源表头不确定时，用`python3 <本 Skill 目录>/scripts/read_import_headers.py <文件>`（按本 Skill 的实际路径替换）（多 Sheet 时用 `--sheet <工作表>` 指定，并在导入时用 `--src-sheet-name` 传入同一名称）；只读取源文件表头行，不读取数据行；该脚本只支持 CSV/XLSX 的首行表头；其他格式、表头不在首行或无法仅取表头时停止并请用户提供源表头，读到的内容只用于确定映射，不用来写入、改写或补全导入数据，也不逐行 `record create`；同样先触发 Runtime 确认门禁 |
| 将本地 CSV/XLSX/XLS 导入新表 | `dws aitable +import-file --base-id <BASE_ID> --file <FILE_PATH>` | 存储示例不预置 `--yes`；首次调用先触发 Runtime 确认门禁，取得明确确认后由执行方追加。DWS 在进程内完成申请凭证、空 Content-Type PUT 和 `import data`，且不暴露签名 URL；不要猜 `+import-csv` 或给 `import upload` 传 `--file` |
| 接入外部数据源（审批等） | `dws aitable +datasource-list-sources --base-id <ID> --datasource-type OA` → 解析 result 构造 sourceConfig → `dws aitable +datasource-create --base-id <ID> --datasource-type OA --source-config '<JSON>'` | 当前仅支持 OA 审批；processCode/name/iconUrl/url 从 list-sources 原样透传，创建后用 `+datasource-sync-status` 查同步结果 |

### 简单 leaf

除 `aitable psql` 外，结构化命令使用 `--format json` 并从真实返回中提取稳定 ID（`aitable ask` 的结论在 `data.markdown`，pending 续等命令在 `meta.operation.next_command`）；`aitable psql` 输出 PostgreSQL 表格文本且不支持 `--format json`，按 `aitable-psql.md` 执行。

意图明确时直接使用；参数不确定才读 leaf Schema：

| 用户意图 | 入口 |
|---|---|
| 查看 / 改名 / 删除 Base | `+base-get` / `+base-update` / `+base-delete` |
| 搜索模板 | `+template-search` |
| 查看 / 跨 Base 复制 / 改名 / 删除 Table | `+table-get` / `+table-copy` / `+table-update` / `+table-delete` |
| 创建 / 更新 / 删除普通字段 | `field create` / `field update` / `field delete` |
| 查看 / 删除 View | `+view-get` / `+view-delete` |
| 查看 / 改名 / 删除 Dashboard | `+dashboard-get` / `+dashboard-update` / `+dashboard-delete` |
| 只查看 / 初始化 / 修改应用模式 App | `app inspect` / `app get` / `app update` |
| 只读列出应用页面 / 管理应用页面 | `app page list-readonly` / `app page create/get/list/update/move/delete` |
| 管理页面 Widget | `app widget create/get/list/update/delete` |

命令接在 `dws aitable` 后；资源 ID 使用 `--base-id/--table-id/--field-id/--view-id/--dashboard-id/--page-id/--widget-id`，改名使用 `--name`。应用模式所有命令都要求 `--base-id`；`app widget create` 另要求包含 `chartType` 的 `--config` 和包含 `x/y/w/h` 的 `--layout`。`+table-copy` 参数不规则，执行前只读其 leaf Schema。不读操作 Reference、Help 或产品 Catalog。

数据源查看来源用 `+datasource-list-sources`，获取字段用 `+datasource-get-fields`，创建、更新、同步、查状态和查配置用 `+datasource-create` / `+datasource-update` / `+datasource-sync` / `+datasource-sync-status` / `+datasource-get-config`。

## 执行约束

- 已有 ID 直接使用；URL 只解析一次；“唯一定位并操作”用 `+resolve-base` / `+resolve-table`，“搜索候选/存在性检查”直接用 `+base-search`。人员、部门或群组只有显示名称时用 `entity search` 取得稳定身份；这些路径不要串行探测。filters/sort 缺 fieldId 时才读取字段目录。
- Golden Route 已给出准确命令和参数时直接执行；不预读或默认读取通用 `references/aitable.md`。只有操作参数、JSON 结构或恢复语义确实缺失时，才读取下方一个精确操作 Reference。
- Shortcut 已含分片或验证时不重复拆步；已有 Base 新建完整表结构直接用 `+table-bootstrap`。`+base-bootstrap`／`+table-bootstrap` 成功即已逐层读回，返回的字段已含 fieldId，后续写入直接使用，不再用 `+list-tables`、`field list`、`+record-query` 重复核对。
- 明确仪表盘设计、大小混排或纵向叠放时保留显式 layout，创建后不默认 arrange。多图集中编排用 `+charts-create`；含日期区间或需绑定组件契约时，先按 dashboard-chart 专项确认版本和入口；需要多步依赖和中断接续时读 dashboard-chart 专项，使用 `+build-plan` / `+build-plan-verify`。
- AI submitted 只表示有真实 taskId 的受理；新状态入口已部署且有固定目标记录时才使用 `+field-wait-ai`。本轮终态与结果写回可读分别判断，缺少版本证据时保持 pending。
- 单产品线性任务直接执行，不创建 TodoWrite；只有跨产品或多个独立分支的长任务才建计划，并且只在阶段切换时更新，不在每条 CLI 后刷新状态。
- 用户要求资源名带当前时间戳时只取一次并在 Base、Table、Dashboard 等名称中复用同一值；不要为每个资源分别取时间。
- JSON 已返回所需字段时立即复用；不得为寻找同一字段改用 `--verbose`、`raw`、`pretty` 重复请求。

- 记录 filter/sort 缺 fieldId 时才读取字段目录。
- record filter/sort 与 view filter/sort/group 的协议和 Reference 互斥。非分析 record query 及无需数据计算的 create/update/upsert 可直达；涉及计算时先按 Golden Route 执行 ask，后续记录操作使用真实 recordId。只有历史、分享、删除恢复、空行或特殊字段值读 `record-ops`。
- 普通字段 type 使用 `text/number/date/singleSelect/currency`；`singleSelect` 的 config 为 `{"options":[{"name":"<选项>"}]}`，人民币 `currency` 为 `{"currencyType":"CNY","formatter":"FLOAT_2"}`，`date` 只用 `{"formatter":"YYYY-MM-DD"}`（默认）、`"YYYY-MM-DD HH:mm"` 或 `"YYYY-MM-DD HH:mm:ss"`，不写 `dateFormat`/`includeTime` 等未列出的键（会被丢弃，bootstrap 读回报 `config mismatch`）。日期单元格写 `"YYYY-MM-DD HH:mm"` 字符串，不自行换算时间戳。
- 仅任务包含 4 个及以上独立业务步骤或用户明确要求时使用 TodoWrite；不按单条 CLI 拆步，只在阶段切换时更新。
- 多个资源名要求同一时间戳时，只取一次并复用。
- 复用 JSON 已返回字段，不以 `--verbose/raw/pretty` 重复请求。
- 数据源创建前必须先 `+datasource-list-sources` 获取 processCode 等透传字段，不凭记忆构造 sourceConfig。

## 记录稳定约束

- 记录分页报 `INVALID_CURSOR`、`CURSOR_SNAPSHOT_CHANGED` 或 `CURSOR_SNAPSHOT_UNAVAILABLE` 时，必须丢弃全部累计结果与旧 cursor，不存在可续传的新 cursor，也不能保留第一页再去重拼接。前两者核对条件后不传 `--cursor` 从第一页只读重查；UNAVAILABLE 需先等待服务修复。不得重跑含写入的整条命令。仅普通可恢复错误且实际提供有效断点时可续传，详见 [record-query](references/aitable/aitable-record-query.md)。
- 查询、写入、筛选或排序前，先用 `field get` 获取目标字段的 `fieldId`、`type` 和 `config`；`cells` 的 key 必须使用 `fieldId`，不是字段中文名。
- select/multipleSelect 写入传选项名称；过滤时先唯一解析 option ID。对 multipleSelect 或其他数组型字段，第二个 operand 必须是 option ID/稳定 ID 数组，不能传裸字符串。
- 人员、部门、群组和关联记录等条件先解析为稳定的结构化 ID；零命中、多命中或类型不符时停止，不得把展示名称或原值直接透传。
- 已获用户明确许可的非分析完整逐行明细可直接使用 `record query --all --page-limit 0`，不需要也不触发 psql 降级门禁；不得用它替代 psql 复杂分析，或在 Agent context、Python、jq、JavaScript、电子表格等本地工具做计算。自动翻页禁止模型手写循环；手动分页必须透传真实 `data.nextCursor`，且查询条件不变。成功空续页 `records=[]` 且 `nextCursor` 为空是正常末页，不得报错、重试或判定漏查。
- 新增或更新只使用真实返回的 ID 回读；写入效果未知时回读，不重放成功批次。
- 全量查询检查 `hasMore`，批量写检查最终状态；分页未结束或 `partial_success` 都不得声称完整完成。

- 记录 `cells` 使用当前 fieldId，按真实字段类型写值，只读字段不得写入。
- 新增或更新只使用真实返回的 ID 回读；写入效果未知时回读，不重放成功批次。
- 全量查询检查 `hasMore`，批量写检查最终状态；分页未结束或 `partial_success` 都不得声称完整完成。

## 安全边界

- 删除不可逆，按 Runtime confirmation 核对真实目标；`base list` 只是最近访问。字段零/多候选、类型不明时停止；多批写保留已完成批次和续跑位置。
- 评论 create/reply 非幂等，评论写操作未知状态时先 `comment list` 对账，不自动重放；delete 只删除本人评论且不可恢复，关联回复处理不作保证。
- 只查看 App/页面默认使用 `app inspect` / `app page list-readonly`，固定 JSON boolean `autoCreate=false`。`APP_NOT_FOUND` 表示尚未初始化，不自动补建，也不回退旧入口；能力不可用时停止。list 回执没有 created/appId，不能从空列表识别静默初始化。
- 两个纯读入口一次仅支持一个 `--profile`；多个身份请分别执行。多身份请求在能力发现和业务调用前返回 validation/退出码 3，dry-run 同样拒绝，不能当作上游协议错误。
- 解释页面纯读结果时明确区分：已有 App 无可见页面是成功 `pages=[]/total=0`；无 App 是失败 `APP_NOT_FOUND`。只返回可见 `type=page`，保持导航顺序，最多 100 页；不能混同空成功与无 App。
- App 纯读能力预检检查的是上游 `get_app` / `list_app_pages` 的 **MCP tools/list inputSchema.autoCreate**，不是 CLI flags。CLI 不暴露 `autoCreate` 是预期行为，不能把它等同于上游参数缺失。上游必须明确支持 boolean false；缺失、类型不明或不接受 false 时停止，零业务调用，不删 false、不改成字符串、不换旧入口。
- **tools/list 元数据不能单独证明全部 Provider 已就绪；工具上线须等待 MCP 项目发布**，随后验收全部 Provider/路由的真实 false 行为并排除旧版本混流。元数据能力未知或 Provider/流量池未确认时，答复应说明这两项发布前置条件并保持停止；本机 Schema 的 `availability`、`created=false` 声明或 CLI 无覆盖参数都不能替代部署验收。
- 解释 App 查询入口时，按当前 Schema 一并说明 `effect`、`risk`、`confirmation`、`idempotency` 四项，不能只说明副作用和确认而省略风险级别。旧入口均为 `effect=write`、`idempotency=idempotent`，无 App 时可初始化。原子 `app get` / `app page list` 为 `risk=low`、`confirmation=not_required`；`+app-get` / `+app-page-list` 为 `risk=medium`、`confirmation=user_required`，确认后传 `--yes`。纯读两入口为 `read/low/not_required/idempotent`。幂等声明不允许在提交未知后重放。`app page/widget create` 非幂等且不自动重试。删除 Page 会级联删除全部 Widget，删除 Widget 会同步清理布局，均需独立确认。
- 数据源 `+datasource-create` / `+datasource-update` 会触发真实数据同步；执行前确认目标 Base 和 sourceConfig。`+datasource-sync` 单次最多 5 张表。

## 按需加载（复杂 JSON 与恢复语义）

Golden/次级直达覆盖时不读 Reference；否则按最终专有能力读取一个精确 Reference，不再读取其他 AITable Reference。自然语言分析（含写表/看板所需计算）先执行 `dws aitable ask -d <baseId> -q '<原问题>' --format json`，按上述 pending 续等与失败规则处理，不能以加载 Reference 绕过 ask。分析仪表盘的配置步骤按专项处理；仅用户明确要求执行已写 SQL 或指定底层命令，或 ask 明确失败且非认证/权限拒绝、已说明原因并按原意图降级时，统计步骤才可补读 record-stats 或 psql。这只是单 Reference 的限定例外，不改变分析入口；普通 Dashboard CRUD 仍直达。

| 触发条件 | Reference |
|---|---|
| `+record-query`、upsert、bulk patch 的记录 filters/sort/date/AND/OR/比较操作符 | [filter-sort](references/aitable/aitable-filter-sort.md) |
| 记录历史、分享、删除恢复、空行或特殊字段值 | [record-ops](references/aitable-record-ops.md) |
| 记录分页错误、失效游标或快照恢复 | [record-query](references/aitable/aitable-record-query.md) |
| 明确指定 record stats/group-stats，或 ask 明确失败且非认证/权限拒绝后按原意图降级为单表直接聚合；自然语言统计先 ask | [record-stats](references/aitable/aitable-record-stats.md) |
| 记录评论查询、创建、回复、更新或删除 | [comment](references/aitable/aitable-comment.md) |
| 查询记录的主键文档，或为记录创建主键文档 | 首次建表前读取 [primary-doc](references/aitable/aitable-primary-doc.md)；普通 Base/Table/字段/记录创建与导入不读取 |
| AI 字段、关联字段、lookup/filterUp 或其他复杂 config | [field](references/aitable/aitable-field.md) |
| formula 字段或公式语法 | [formula-guide](references/aitable/aitable-formula-guide.md) |
| 导入导出任务恢复 | [export-import](references/aitable/aitable-export-import.md) |
| 视图列顺序、移到/放到/固定在最左、filter、sort、group（不得转读记录 `filter-sort`） | [view-config](references/aitable/aitable-view-config.md) |
| Kanban/Gallery 的 card、Gantt 的 timebar、Grid 的 aggregate | [view-types](references/aitable/aitable-view-types.md) |
| 视图锁定、明确冻结前 N 列、行高或填色 | [view-extras](references/aitable/aitable-view-extras.md) |
| Base 内 Section/节点移动或清理 | [section](references/aitable-section.md) |
| 新建/重构分析仪表盘、选图/指标/布局语义不明、图表批建恢复决策或数值/页面异常复验；Chart config 或 Dashboard 完整 config/arrange；涉及计算先 ask，再处理配置，统计补读仅限上述条件；普通 Dashboard CRUD 仍直达 | [dashboard-chart](references/aitable/aitable-dashboard-chart.md) |
| 表单创建、题目或分享 | [form](references/aitable/aitable-form.md) |
| 附件上传或移除 | [attachment](references/aitable/aitable-attachment.md) |
| 自动化工作流 | [workflow](references/aitable/aitable-workflow.md) |
| 普通角色或高级权限 | [advperm](references/aitable/aitable-advperm.md) |
| 数据源接入、同步管理、sourceConfig 构造或审批数据同步 | [datasource](references/aitable/aitable-datasource.md) |
| Supabase 访问密钥创建、查询或撤销 | [supabase api-key](references/aitable/aitable-api-key.md) |
| 明确要求执行已写 SQL 或指定 psql 命令，或 ask 明确失败且非认证/权限拒绝后按原意图降级为复杂服务端分析；自然语言 SQL/JOIN 分析先 ask | [psql](references/aitable/aitable-psql.md) |
| 产品边界不明确 | [intent-guide](references/intent-guide.md) |
| 只有上述 Reference 仍无法定位的低频原子能力 | [aitable.md](references/aitable.md) 的对应章节 |

不要预加载这些 Reference。

## 错误最短路径

1. 零/多候选、字段歧义或分页不完整：停止并返回证据；仅有效分页会话可透传真实 `nextCursor`。失效游标先执行上方“记录稳定约束”，不能套用普通断点续传。
2. 类型错误只复核目标字段，不删字段或丢输入；`partial_success` 或未知写入结果应先保留原 ID、已完成步骤及已知副作用，对受影响的原对象只读核实后，再按当前契约和授权补齐。只读核实仍无法确定写入结果或补齐范围时，停止后续写入并说明未确认项，不重放创建。checkpoint、失败计数或输入错误不构成重放许可；不得自行新建替代 Base，或通过改名、清理旧对象掩盖问题；确需替代或清理时，说明影响并按既有规则取得相应授权。原 partial 与恢复核验结果分别说明。
3. 需要进程退出码时在首次业务命令的同一次执行中立即捕获 `$?`，或使用执行工具已返回的退出码，同时保留 stdout/stderr。首次未取得就说明缺失，不为补退出码、日志、trace 或截图重放，纯读也一样。用户限定一次调用或返回 `retryable=false` 时立即停止；只有不违反这些限制时，才按错误给出的 `actions` / `available_flags` 中的 `next_command` 修正一次。目标 ID 类型不符时停止。
4. 数据源同步 `errorCode=4014` 表示同步运行中重复触发，可稍后重试；非数据源表触发同步前先用 `+base-get` 确认 `sync=true`。

## 跨产品边界

- Excel 式单元格、区域和公式操作 → `dingtalk-misc` 的 Sheet。
- Base 作为整体在普通文件夹间移动或做外层存储重命名 → Drive；Base 结构复制/删除，以及 Base 内 Table、Dashboard、Section 的创建、复制、移动、重命名、删除 → AITable。
- 记录主键文档正文 → 取得真实 nodeId 后切 `dingtalk-doc`。

## 对象访问链接

对象访问链接复用 Web 定位参数：数据表/视图/字段使用 `sheetId/viewId/fieldId`，应用模式使用编码 `appId/pageId`，普通仪表盘和说明文档使用 `applicationId`，自动化使用 `flowId/autoOpenAutomation=true`。字段复合创建及续跑结果逐项保留 `sheetId/fieldId` 链接；展示方式参考前文“过程展示建议”。表单管理入口 `entrance=form` 与公开填写链接不同，不能因此开启分享；自动打开流程编辑器不会启用流程。字段业务 type 不作为链接对象类型。

`+url-resolve` 默认仅做本地解析，覆盖 Base、Table、View、Record、Field、Form、App/Page、Application 和 Workflow；参数冲突、缺父级或混用不同对象族时明确拒绝，不能把子对象降级为 Base 验证。`--verify` 只调用对应只读接口并核对所属关系；Application 经 `list_nsheet_nodes` 的 `nodeId/nodeType` 核对仪表盘/说明文档导航节点，不能用底层文档 UUID 或 Base 存在证明目标节点存在。自动化入口保留的后台表/视图/Application 参数不作为目标；无 flowId 时仅验证 Base，有 flowId 时验证流程。仅 App 链接暂无只读验证入口，必须明确拒绝验证，不能调用会隐式创建 App 的 `get_app/list_app_pages`；含 Page 的链接通过 `get_app_page` 同时核对 App/Page。公开表单分享 URL 不作为 Base 对象链接解析。

`+url-resolve` 使用统一 `ok/outcome` 信封，成功的稳定 ID 位于 `data.target`；仅 `data.verified=true` 表示只读验证通过。失败保留错误分类和非零退出码，不能把本地解析成功当作远程存在证明。
