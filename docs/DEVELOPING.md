# Developing and releasing the Moose Tracker plugin repository

Notes for maintainers. The plugin itself is `plugin/moose-tracker/`.

| Folder | What it is | Used by |
| --- | --- | --- |
| `plugin/moose-tracker/` | The plugin: `.claude-plugin/plugin.json`, `.grok-plugin/plugin.json`, `.mcp.json` (the hosted URL, nothing local), the `moose-tracker` skill, the icon and the plugin README | The Claude directory (plugin path `plugin/moose-tracker`), the Grok plugin marketplace, Claude Code and Grok Build installs |
| `packages/moosetracker-mcp/` | `moosetracker-mcp`, a small stdio-to-remote bridge for command-based MCP clients | npm (published by the GitHub release workflow in `.github/workflows/npm-publish.yml`), Cline |
| `llms-install.md` | Install steps for assistants that install MCP servers themselves | Cline and similar clients |

Checks: `node scripts/check-plugin-folder.mjs`, and `npm test` in `packages/moosetracker-mcp`.
