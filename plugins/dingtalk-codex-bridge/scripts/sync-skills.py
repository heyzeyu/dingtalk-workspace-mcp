"""Extract DWS's embedded multi-skill bundle in a disposable HOME, never the user's agent home."""
import argparse
from pathlib import Path
import os
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1] / "skills"
EXPECTED = set("aicard aisearch aitable calendar chat contact doc drive event mail minutes misc shared tag todo wiki".split())
ROUTE = """\
> **Codex 插件适配**　普通查询把本文和引用里的 `dws` 换成 `node "<插件根>/scripts/setup.mjs" cli`，插件根是本文件目录的上两级。命令后加单一 `--profile corpId:userId`，同一流程不换账号。不确定参数时查 `schema --cli-path "命令路径" --compact`。不使用全局 dws。
>
> 登录、写入、发送、审批、文件、事件、原始 API 和 `MCP_REQUIRED` 走[钉钉入口](../dingtalk-workspace/SKILL.md)的 MCP，原生在线表格走[表格入口](../dingtalk-sheets/SKILL.md)。下文业务脚本和写命令仅作流程或参数参考，不直接运行脚本、`--yes`、升级或登录命令。结果未知时先读回。"""

def adapt(text, name):
    _, head, body = text.split("---\n", 2)
    head = head.replace("      - dws\n", "      - node\n").replace('cliHelp: "dws ', 'cliHelp: "node scripts/setup.mjs cli ')
    if name == "misc":
        head = re.sub(r"(?m)^description:.*$", "description: 钉钉审批、考勤、日志、合同、脑图、白板、DING、会议、外呼、运动、开发接口等产品的官方索引。在线表格用 dingtalk-sheets，多维表用 dingtalk-aitable。", head)
    body = body.replace("只用 `dws`", "用插件固定的 `dws`").replace("确认后才加 `--yes`", "授权覆盖精确动作时通过 MCP 传 confirmed=true")
    body = body.replace("国际版、海外版或 `.io` 区域登录必须执行 `dws auth login --intl`（无头环境再加 `--device`）；`--intl` 只用于登录，后续业务命令按所选 profile 自动路由。", "国际版已有账号按 profile 路由。新建国际版授权需要官方 --intl 选项，国内扫码流程不可代替。")
    body = body.replace("仅 `retryable=true` 按原命令重试一次", "仅只读查询且 `retryable=true` 时可按原命令重试一次。写入超时先查结果，不重放")
    body = body.replace("只有明确 `retryable=true` 时才按服务端节奏重试", "只有只读请求明确 `retryable=true` 时才按服务端节奏重试，写入未知先核实")
    body = body.replace("缺少重试语义时用 `--verbose` 获取诊断并停止", "缺少重试语义时保留脱敏错误码并停止")
    if name == "calendar":
        body = body.replace("以下脚本路径相对本 Skill 根目录；执行时使用实际安装目录中的脚本。", "按下方 SOP 使用固定 CLI。上游脚本只供查看编排逻辑，写操作经 MCP。")
        body = re.sub(r"(?m)^(\| .*?\| )`python scripts/calendar_today_agenda\.py.*$", r"\1按 SOP-1 先查 `calendar book list` 再逐本查 `calendar event list` |", body)
        body = body.replace("**首选脚本**：按意图表执行 `calendar_today_agenda.py`；脚本内先执行一次 `dws calendar book list --format json`，Agent 不另查一遍。", "**确认日历本**　执行一次 `dws calendar book list --format json`。")
        body = body.replace("用户指定日历本时，脚本加 `--calendar-id <CALENDAR_ID>`（可重复）", "用户指定日历本时，仅查询指定的真实 ID")
        body = body.replace("**CLI 降级**：脚本不可用时，先查一次 `book list` 并按上述规则选日历；逐本执行", "**逐本查询**　复用上述日历列表，逐本执行")
    if name == "misc":
        body = body.replace("Report、Sheet 或 Dev", "Report 或 Dev")
        body = body.replace("`dws sheet` | [sheet.md](references/sheet.md)", "专用 MCP | [dingtalk-sheets](../dingtalk-sheets/SKILL.md)")
        body = re.sub("Sheet 常见闭环只读 .*", "在线 Sheet 先用 dingtalk-sheets 的专用工具，按需参考 sheet.md 的业务语义。", body)
    return "---\n" + head + "---\n\n" + ROUTE + "\n\n" + body.lstrip("\n")

def sync(binary):
    with tempfile.TemporaryDirectory(prefix="dws-skill-source-") as tmp:
        home = Path(tmp)
        env = {k: os.environ[k] for k in ("PATH", "SystemRoot", "WINDIR") if k in os.environ}
        env.update(HOME=tmp, USERPROFILE=tmp, DWS_CONFIG_DIR=str(home/".dws"), DWS_NO_UPDATE_CHECK="1")
        def run(*args):
            return subprocess.check_output([binary, *args], cwd=tmp, env=env, text=True, timeout=60)
        if "dws version v1.0.70 " not in run("--version"):
            raise SystemExit("Use the pinned DWS release")
        args = ["skill", "setup", "--mode", "multi", "--target", "codex"]
        if str(home/".agents"/"skills") not in run(*args, "--dry-run"):
            raise SystemExit("DWS did not select the isolated home")
        run(*args, "--yes")
        src = home / ".agents" / "skills"
        if {p.name.removeprefix("dingtalk-") for p in src.iterdir()} != EXPECTED:
            raise SystemExit("Review upstream skill inventory before importing")
        for file in sorted(src.rglob("*")):
            rel = file.relative_to(src)
            if file.is_symlink() or any(part.startswith(".") for part in rel.parts):
                raise SystemExit("Unexpected upstream symlink or hidden path")
            if not file.is_file():
                continue
            if file.suffix not in {".py", ".json", ".md"} and file.name not in {"LICENSE", "NOTICE"}:
                raise SystemExit("Review new upstream file types")
            dst = ROOT / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            if file.name == "SKILL.md":
                dst.write_text(adapt(file.read_text(encoding="utf-8"), file.parent.name.removeprefix("dingtalk-")), encoding="utf-8")
            elif rel.as_posix() == "dingtalk-shared/references/url-patterns.md":
                text = file.read_text(encoding="utf-8").replace("加载 `dingtalk-misc` 的 `references/sheet.md` 操作", "加载 `dingtalk-sheets`，用表格 MCP 工具")
                text = text.replace('dws sheet list --node "https://alidocs.dingtalk.com/i/nodes/abc123" --format json', '# 使用 get_dingtalk_workbook，参数为原链接和选定的 profile')
                dst.write_text(text, encoding="utf-8")
            else:
                dst.write_bytes(file.read_bytes())

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("binary", type=Path, help="Verified DWS v1.0.70 executable")
    sync(parser.parse_args().binary.resolve(strict=True))
