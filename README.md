# Moose Tracker plugin and MCP bridge

Moose Tracker MCP lets your assistant make sound effects and songs: your assistant writes the notes, and Moose Tracker's own synthesizer and sampler play them. Moose Tracker is a synthesizer, sampler and music tracker with a library of sampled instruments, not an AI music model. The hosted server is `https://mcp.moosetracker.app/mcp` (Streamable HTTP, no sign-in, no API key). Setup for every client: https://moosetracker.app/ai

The plugin is in [`plugin/moose-tracker/`](plugin/moose-tracker/). Plugin documentation (tools, privacy, outputs): [`plugin/moose-tracker/README.md`](plugin/moose-tracker/README.md). The skill: [`plugin/moose-tracker/skills/moose-tracker/SKILL.md`](plugin/moose-tracker/skills/moose-tracker/SKILL.md). Notes for maintainers: [`docs/DEVELOPING.md`](docs/DEVELOPING.md).

Contact: moose@moosetracker.app. © 2026 Kurtis Alexander. Terms: https://moosetracker.app/terms.html · Privacy: https://moosetracker.app/privacy.html · API & MCP terms: https://moosetracker.app/acceptable-use.html

## License

The files in this repository (the plugin, the docs and the `moosetracker-mcp` bridge) are MIT-licensed: see `LICENSE`. The Moose Tracker service, web app and engine are proprietary and are not covered by the MIT license, and neither are the Moose Tracker name and logo: see `NOTICE`.
