# Upstream provenance

- Official project: https://github.com/DingTalk-Real-AI/dingtalk-workspace-cli
- Fixed release: https://github.com/DingTalk-Real-AI/dingtalk-workspace-cli/releases/tag/v1.0.74
- Release commit: `c1fff15d3114b636da0752369a4511bcd58b6512`
- Release publication: 2026-12-23.
- Checksums: https://github.com/DingTalk-Real-AI/dingtalk-workspace-cli/releases/download/v1.0.74/checksums.txt
- License: Apache-2.0; LICENSE and NOTICE retained in `THIRD_PARTY_LICENSES/` and copied alongside the downloaded executable.

The MCP implementation and two focused Skills are independently authored under MIT. The plugin bundles the 16 multi-mode Skills embedded in the pinned DWS release. Run `python3 scripts/sync-skills.py /absolute/path/to/verified/dws` to reproduce them. The importer runs the official `skill setup` in a disposable home, checks the version, target and inventory, then copies the public reference trees into this plugin. No global Skills or CLI binaries are installed by the importer.

The plugin adapts Skill headers, Node requirements, routing, native Sheet guidance, calendar coverage, retry guidance and one URL reference. The original example scripts are provided for reference. The DWS license and notices are retained in THIRD_PARTY_LICENSES, including the additional notices in the AI Card tree. The published CLI binary is not bundled. The installer fetches a fixed official release archive and verifies SHA-256 against constants in setup.mjs.

The plugin ships reduced runtime Schema and Help-derived metadata under the upstream Apache-2.0 terms. The CLI lists 1,707 Schema commands across 40 products and 37 additional utility leaves. The root Schema catalog hash is `sha256:0e96ad56b3fcd606192987e88d3e38bd9ca4fa73324ddb8a37d5846e56204aa3`. Static macOS ARM64 Help was collected for all Schema paths. Two dev mcp tool paths used the native -h fallback. The CLI returned its account-visibility message for 75 paths, which are marked account_gated. All 6,073 available parameters matched actual native flags. Collection and compilation do not invoke business handlers.

The 99-operation Sheet catalogue is regenerated from the pinned runtime. Two stale chart/pivot example shapes were corrected against fixed-version official references and marked in that catalogue. The broader catalogue preserves native parameter types, output-mode collisions, Usage, effect, availability and integration decisions. These metadata are a versioned call contract, not proof of real-account permission or every API's successful execution.

Authentication/configuration/credential and persistent Agent lifecycle operations remain documented local workflows. Officially unavailable capabilities remain unavailable. Published MCP invocation preserves native fresh Schema validation, Raw API requires separate custom-app authentication, and the event adapter uses native ownership and graceful shutdown. No arbitrary shell, credential or endpoint override is exposed through the ordinary business router.

Reproduction and exact coverage: package-level CLI-COVERAGE.md and VALIDATION.md. Sources:

- https://github.com/DingTalk-Real-AI/dingtalk-workspace-cli/blob/v1.0.74/README_zh.md
- https://github.com/DingTalk-Real-AI/dingtalk-workspace-cli/blob/v1.0.74/skills/multi/dingtalk-misc/references/sheet.md
- https://github.com/DingTalk-Real-AI/dingtalk-workspace-cli/blob/v1.0.74/skills/multi/dingtalk-shared/references/url-patterns.md

Codex packaging follows https://developers.openai.com/plugins/build/plugins and the locally available codex plugin CLI. Historical validation documents describe their own versions. See `.codex-plugin/plugin.json` for the current plugin version.

## Brand asset

The plugin logo and composer icon use the unmodified 444 × 444 PNG favicon linked by [DingTalk's official website](https://www.dingtalk.com/), retrieved on 2026-11-10:

- Asset: https://gw.alicdn.com/imgextra/i3/O1CN014ZbI6ZTEhdC0ttN2_!!6000000003783-2-tps-444-444.png
- Local file: `assets/dingtalk.png`
- SHA-256: `b3fb0715857df5d23213b5265166fabcb7f7b4b290890d7b5682a027cf39c85d`

The logo is a DingTalk brand asset used to identify this integration. It is not covered by this project's MIT license. The release builder permits only these exact public image bytes; all other binary content remains rejected.
