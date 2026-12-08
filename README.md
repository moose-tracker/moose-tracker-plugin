# Moose Tracker plugin and MCP bridge

Moose Tracker MCP lets your assistant make sound effects and songs: your assistant writes the notes, and Moose Tracker's own synthesizer and sampler play them. Moose Tracker is a synthesizer, sampler and music tracker with a library of sampled instruments, not an AI music model. The hosted server is `https://mcp.moosetracker.app/mcp` (Streamable HTTP, no sign-in, no API key). Setup for every client: https://moosetracker.app/ai

## What is in this repository

| Folder | What it is | Used by |
| --- | --- | --- |
| [`plugin/moose-tracker/`](plugin/moose-tracker/) | The plugin: `.claude-plugin/plugin.json`, `.grok-plugin/plugin.json`, `.mcp.json` (the hosted URL, nothing local), the `moose-tracker` skill, logos and the plugin README | The Claude directory (plugin path `plugin/moose-tracker`), the Grok plugin marketplace, Claude Code and Grok Build installs |
| [`packages/moosetracker-mcp/`](packages/moosetracker-mcp/) | `moosetracker-mcp`, a small stdio-to-remote bridge for command-based MCP clients | npm (published by the GitHub release workflow in `.github/workflows/npm-publish.yml`), Cline |
| [`llms-install.md`](llms-install.md) | Install steps for assistants that install MCP servers themselves | Cline and similar clients |

Plugin documentation (tools, privacy, outputs): [`plugin/moose-tracker/README.md`](plugin/moose-tracker/README.md). The skill: [`plugin/moose-tracker/skills/moose-tracker/SKILL.md`](plugin/moose-tracker/skills/moose-tracker/SKILL.md).

Contact: moose@moosetracker.app. © 2026 Kurtis Alexander. Terms: https://moosetracker.app/terms.html · Privacy: https://moosetracker.app/privacy.html · API & MCP terms: https://moosetracker.app/acceptable-use.html

## License

The files in this repository (the plugin, the docs and the `moosetracker-mcp` stdio bridge) are MIT-licensed: see `LICENSE`. The Moose Tracker service, web app and engine are proprietary and are not covered by the MIT license, and neither are the Moose Tracker name and logo: see `NOTICE`.
