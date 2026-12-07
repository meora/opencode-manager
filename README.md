<p align="center">
  <img src="docs/banner.svg" alt="OpenCode Manager — tasks, sessions, and open questions in one side panel" width="100%">
</p>

<h1 align="center">OpenCode Manager</h1>

<p align="center">
  <strong>Tasks, sessions, and open questions — in one side panel.</strong><br>
  A local-first task board and session cockpit for <a href="https://opencode.ai">OpenCode Desktop</a>.
</p>

<p align="center">
  <a href="https://github.com/meora/opencode-manager/actions/workflows/ci.yml">
    <img alt="CI" src="https://github.com/meora/opencode-manager/actions/workflows/ci.yml/badge.svg?style=flat-square">
  </a>
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-f5b942?style=flat-square">
  <img alt="OpenCode Desktop 2.3.x" src="https://img.shields.io/badge/OpenCode%20Desktop-2.3.x-67d8c5?style=flat-square">
  <img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-f5b942?style=flat-square">
</p>

> [!WARNING]
> The desktop GUI plugin API is experimental. This plugin targets **OpenCode Desktop 2.3.x** and may need updates when the host API changes.

**Status:** public preview (`0.1.0`). The core workflow is usable; the host API is still experimental.

## Why

OpenCode is great at running sessions. Once you have several projects, tabs, subagents, and permission prompts, it becomes hard to answer three simple questions:

- What am I working on?
- What is running right now?
- What is waiting for me?

OpenCode Manager adds a 560 px side panel that answers those questions without leaving the session you are in. Tasks are local, the data comes from your own OpenCode server, and nothing is sent anywhere else.

## Features

| Area | What you get |
| --- | --- |
| **Feed** | Every root session across all projects, including archived ones, newest activity first and grouped by day. Project and status chips, cost, time, subagent activity, favorites, and a shortcut to the project board. |
| **Board** | A local Kanban board with `Backlog`, `In progress`, `Review`, and `Done`. Drag tasks between columns, collapse any column, and see counters in `(parentheses)`. |
| **Sessions** | A project-scoped session list with search and filters. Inspect a session, attach or detach it, open its tab, fork, compact, archive, or stop it. |
| **Task cards** | Priority flag, task key, session counters (`total / running / waiting`), and a token total for the task and its whole subagent family. |
| **Task detail** | A description and local comments on every task, plus a direct `Open tab` action on each linked session. A comment count appears on the board card. |
| **Unassigned** | Sessions that do not belong to a task yet, with attach and "task from session" actions. The tray collapses like a column. |
| **Waiting queue** | Permissions and forms in one place, with `Allow`, `Always`, `Reject`, `Open form`, and `Open tab`. The Feed tab shows a badge with the number of sessions waiting. |
| **Compose** | Start a new session into a task with an agent, model, variant, and prompt. Queue a prompt or steer a running session. `Ctrl+Enter` sends. |
| **Favorites** | Star a session from the Feed and filter by it. Favorites are never auto-hidden. |
| **Auto-hide** | Old unassigned idle sessions disappear after a configurable threshold, stay available under `Hidden`, and come back on new activity or manual restore. |
| **Search & filters** | Search across task keys, titles, descriptions, comments, sessions, projects, agents, and models. Filter by `All`, `Favorites`, `Running`, `Waiting`, `Error`, `Idle`, or `Hidden`. |
| **Bilingual** | English and Russian through the host's `ctx.t`, so the panel follows the app language. |

## Install

### Requirements

- **OpenCode Desktop 2.3.x** with GUI plugin support.
- **Node.js 20.19+** and npm only if you build from source.

### From npm

```sh
opencode plugin add opencode-manager-gui
```

That adds the plugin to your global OpenCode config. If the package is not published yet, use the source install below.

You can also configure it by hand in `~/.config/opencode/opencode.jsonc`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["opencode-manager-gui"]
}
```

Then reload OpenCode or reopen the Manager panel. Open a session first: the panel is session-scoped.

You can also enable or disable the plugin under **Settings → Extensions → Plugins**.

### From source

```sh
git clone https://github.com/meora/opencode-manager.git
cd opencode-manager
npm install
npm run check
```

`npm install` runs the production build through the `prepare` script. Add the absolute path to your global config:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["C:/path/to/opencode-manager"]
}
```

Forward slashes work on Windows. After changing the plugin, reload OpenCode or use `/reload`.

## Open the panel

- Press **`Ctrl+Q`** (`Cmd+Q` on macOS) to toggle the panel.
- Or run **Manager: toggle panel** from the command palette.
- Or use **Session → Manager** in the session menu.

The panel contains three tabs: **Feed · Board · Sessions**.

## A quick tour

1. **Open a session** and press `Ctrl+Q`.
2. **Feed** shows root sessions from every project, newest first. Archived sessions are included here because the Feed is a history, not just a to-do list. Click a row to inspect it, or use the arrow to jump to its project board.
3. **Board** is the planning surface. Create a task, open it to add a description or a comment, drag it between columns, and attach sessions from the Unassigned tray.
4. **Compose** starts a new session directly into a task. You can choose the agent, model, and variant, then send with `Ctrl+Enter`.
5. **Waiting** plates appear at the top of the Feed when a session needs a permission or a form. Answer without leaving the panel, or use `Open tab` to jump to the session.
6. **Star** sessions you care about. Use the gear button to configure auto-hide.

## Concepts

| Concept | Meaning |
| --- | --- |
| **Task** | A local card with a generated key such as `PRJ-1`, a status, a priority, a description, comments, and zero or more sessions. Tasks are not visible to agents. |
| **Session** | An OpenCode root session. A session can be attached to one task at a time. |
| **Subagent** | A nested session. Running subagents and token usage roll up into the parent session and task. |
| **Waiting item** | A pending permission or form request from a session. Waiting plates live in the Feed. |
| **Favorite** | A local star on a session. Favorites are exempt from auto-hide. |
| **Hidden** | A local view of old unassigned idle sessions. Hidden is not the same as OpenCode's archive. |

## Favorites and auto-hide

**Favorites**

- The star sits immediately left of the arrow in a Feed row and turns amber when active.
- The `Favorites` filter sits between `All` and `Running`.
- Favorited sessions are never auto-hidden.

**Auto-hide**

- By default, unassigned root sessions that are idle and untouched for **30 days** leave the normal lists.
- Open the gear button in the panel header to choose `Do not hide`, `7`, `14`, `30`, `60`, or `90` days.
- Hidden sessions remain under the `Hidden` filter. Press `Restore` to bring one back permanently.
- New activity, a waiting prompt, or a manual restore makes a hidden session visible again.
- This is a local view rule, not OpenCode archive. The session and its data stay untouched.

## Keyboard

| Shortcut | Where | Action |
| --- | --- | --- |
| `Ctrl+Q` / `Cmd+Q` | anywhere | Toggle the Manager panel |
| `Ctrl+Enter` / `Cmd+Enter` | composer, description, comment | Start a session, send a reply, save a description, or add a comment |
| `Enter` | task title | Save the title |

> [!NOTE]
> macOS reserves `Cmd+Q` for quitting the application. Use the command palette instead, or change `bind: "mod+q"` in `src/gui.tsx` and rebuild.

## Privacy and local data

OpenCode Manager is local-first by design:

- It reads sessions, projects, permissions, and forms through your local OpenCode client.
- It writes tasks, favorites, restore exceptions, and the auto-hide threshold to OpenCode's `Store.global`.
- It makes no external network requests, has no telemetry, and does not send task data to a model.
- The plugin can answer permission and form requests. Only install plugins you trust.

Task titles, descriptions, comments, keys, favorites, and hidden-session state stay on this machine and are not synced between devices.

## Compatibility and limitations

- Built for **OpenCode Desktop 2.3.x**. The GUI plugin API may change between releases.
- The Manager is a **side panel**; OpenCode does not expose a separate-window or fullscreen surface for it yet.
- The panel is designed for a **560 px** width. It avoids horizontal overflow at that size.
- The Feed contains **root sessions**; subagents are rolled up into their parents and shown as badges.
- `Sessions` excludes archived sessions. `Feed` includes them.
- Auto-hide only applies to **unassigned, idle root sessions**. Assigned, running, and waiting sessions are never hidden.
- Worktrees, PR/CI status, diff review, and context/todo browsers are intentionally out of scope for now.
- There is no automated test suite yet. CI runs `typecheck` and the production build.

## How it works

```mermaid
flowchart LR
  Host["OpenCode Desktop"] --> GUI["gui.tsx<br/>panel · command · menu"]
  GUI --> Panel["panel.tsx<br/>state and routing"]
  Panel --> Data["data.ts<br/>sessions · permissions · forms"]
  Panel --> Store["store.ts<br/>tasks · favorites · settings"]
  Data --> Server["Local OpenCode server"]
  Store --> Global[("Store.global")]
```

- `src/index.ts` is the server half. It is intentionally empty and exists to keep a stable plugin id, `opencode-manager`, plus a place for future integrations.
- `src/gui.tsx` registers the side panel, the toggle command, and the session menu item.
- Session data is paginated and refreshed by host events, with a low-frequency polling fallback.
- Derived state is kept in Solid memos, so the Feed, Board, and Sessions views share one tree walk and one source of truth.
- The GUI bundle is written to `dist/gui-experimental.cjs` by Vite and is the file the desktop app loads.

## Troubleshooting

- **The panel is not listed.** Run `opencode plugin list`, check that the plugin is enabled under **Settings → Extensions → Plugins**, and confirm OpenCode Desktop 2.3.x is running.
- **The shortcut does nothing.** Open a session first; the panel is session-scoped. On macOS, `Cmd+Q` is reserved by the OS, so use the command palette or a different binding.
- **A local build did not show up.** Run `/reload` or close and reopen the Manager panel. Local files are not watched by every OpenCode build.
- **The Feed looks empty.** The panel reads the server the desktop app is connected to. Check that the server is running and that the current project has at least one session.

## Development

```sh
npm install
npm run dev      # rebuild on change
npm run check    # typecheck + production build
```

Project layout:

| Path | Purpose |
| --- | --- |
| `src/gui.tsx` | Panel, command, and menu registration |
| `src/gui/panel.tsx` | Manager state, navigation, filters, and actions |
| `src/gui/data.ts` | Paginated loading and live event subscriptions |
| `src/gui/store.ts` | Task, favorite, restore, and auto-hide store |
| `src/gui/components/` | Feed, board, task, session, composer, and form UI |
| `src/gui/i18n.ts` | English and Russian copy |
| `src/gui/styles.css` | Panel styling and compact layout |
| `src/index.ts` | Empty server half with the stable plugin id |
| `dist/gui-experimental.cjs` | Build output, generated and ignored by git |

Release steps live in [RELEASING.md](RELEASING.md).

## Contributing

Bug reports, feature ideas, and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before starting, and use the issue templates for bugs and feature requests.

Please report security issues privately through [SECURITY.md](SECURITY.md) instead of a public issue.

## License

[MIT](LICENSE) © 2026 meora.

OpenCode is a project of Anomaly Innovations. This plugin is not affiliated with or endorsed by the OpenCode team.
