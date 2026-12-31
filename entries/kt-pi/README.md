# kt-pi

Runs **your local Pi Coding Agent CLI (`pi`)** as a KohakuTerrarium external
creature. `PiCreature` lets Pi own its agent loop, built-in tools, extensions,
and JSONL sessions over `pi --mode rpc`, while KohakuTerrarium hosts it with
normal channels, tools, approvals, and session controls.

## No login, by design

This package has no login or credential store of its own. It never reads,
copies, or modifies your Pi credentials or provider keys. Configure providers
and sign-ins in Pi directly (`pi auth login` or `~/.pi/agent/models.json`).

## Install

Requires KohakuTerrarium `>=3.0.0,<4.0.0` and a Pi CLI supporting `--mode rpc`,
`agent_settled`, and `get_entries` (`@earendil-works/pi-coding-agent >= 1.10.0`
or compatible `@mariozechner/pi-coding-agent` builds), with zero third-party
Python dependencies and no external MCP server required.

```bash
kt install @kt-pi
kt doctor
```

## Use

Start a conversation with `@kt-pi/creatures/pi`, or assign any `pi/*` model to
a creature configuration (`pi/default`, or any discovered `pi/<provider>/<id>`
preset). Selecting a `pi` model builds a `PiCreature`.

- KohakuTerrarium tools (`kt_tool_*`) and sub-agents (`kt_agent_*`) are bridged
  into Pi through a bundled Node.js loopback extension; KohakuTerrarium policy
  plugins (`SandboxPlugin`, `PermGatePlugin`) also gate Pi's own built-in tools
  (`bash`, `powershell`, `read`, `write`, `edit`, `grep`, `find`, `ls`).
- Pi `confirm` and `select` dialogs surface as KohakuTerrarium approval cards.
- Model discovery lists all models and thinking levels (`off` through `max`)
  configured in your local Pi.
- Streaming thoughts, images (including persisted session artifacts), mid-turn
  steering, interrupt, session resume, `/fork`, and `/bud` git-worktree
  branching all work out of the box, storing runtime state under
  `<KT_CONFIG_DIR>/kt-pi/`.

See the [repository README](https://github.com/1756141021/kt-pi) for all
`extra_body` options and architecture details.
