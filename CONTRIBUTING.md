# Contributing

Thanks for taking a look at OpenCode Manager. This is a small, opinionated GUI plugin, and focused contributions are very welcome.

## Before you start

- Open an issue for a new feature or a larger refactor so the direction is clear before you spend time on it.
- Small fixes, typo corrections, and documentation improvements can go straight to a pull request.
- Be kind and assume good faith. This project follows the spirit of the [Contributor Covenant](https://www.contributor-covenant.org/version/2/1/code_of_conduct/).

## Setup

Requirements:

- Node.js 20.19+ (`.nvmrc` pins the expected major version).
- npm 10+.
- OpenCode Desktop 2.3.x for manual testing.

```sh
git clone https://github.com/meora/opencode-manager.git
cd opencode-manager
npm install
npm run check
```

`npm install` builds the GUI bundle through the `prepare` script. Use `npm run dev` while iterating; Vite rebuilds `dist/gui-experimental.cjs` on change.

To load a local checkout, add its absolute path to your global `~/.config/opencode/opencode.jsonc`:

```jsonc
{
  "plugins": ["/absolute/path/to/opencode-manager"]
}
```

Reload OpenCode or reopen the Manager panel after a rebuild. Opening a session first is required because the panel is session-scoped.

## Project invariants

Please keep these rules intact:

1. **Tasks are local.** Task titles, keys, statuses, priorities, and session links live in `Store.global`. They must never be sent to a model or exposed through the server API.
2. **Sessions belong to tasks, not the other way around.** A session can be attached to at most one task; attaching it elsewhere detaches it first.
3. **The panel is compact.** The supported surface is a 560 px side panel. Do not introduce horizontal scrolling at that width.
4. **Agents know nothing about tasks.** Do not add task context to prompts automatically or make task state part of a session.
5. **Both languages stay complete.** Every user-facing string goes through `ctx.t` with entries in English and Russian.
6. **Use host components where possible.** Native selects are intentionally avoided in favor of `ctx.ui.Select`; use the shared components in `src/gui/components/ui.tsx` for consistency.

## Development loop

```sh
npm run dev        # rebuild on change
npm run typecheck  # TypeScript only
npm run check      # typecheck + production build
```

The production bundle is `dist/gui-experimental.cjs`. It is generated and ignored by git; CI builds it from source.

### Style

- TypeScript is strict. Prefer explicit types at module boundaries and let inference do the rest.
- The codebase uses double quotes, two-space indentation, and no semicolons.
- Keep comments for *why*, not *what*. The existing files use short comments around non-obvious derived state and host behavior.
- Prefer small, focused components. `panel.tsx` owns cross-view state; view components own presentation.
- Avoid new dependencies unless they clearly pay for themselves.

## Manual QA checklist

There is no automated UI test suite yet. Before opening a pull request that touches the UI, check the relevant items:

- [ ] Open a session, press `Ctrl+Q`, and confirm the panel toggles.
- [ ] Switch between `Feed`, `Board`, and `Sessions`; no layout overflow at 560 px.
- [ ] Create a task, rename it, add a description, and drag it between all four columns.
- [ ] Add and delete a comment; the comment count appears on the board card.
- [ ] Collapse and expand every board column and the Unassigned tray; counters still match.
- [ ] Attach and detach a session; the Unassigned tray updates.
- [ ] Start a session from Compose with an agent/model/variant and confirm it lands in the task.
- [ ] Send a reply with `Ctrl+Enter`; try both `Queue` and `Steer`.
- [ ] Answer a permission and a form from the Feed; `Open tab` opens the right session.
- [ ] Favorite a session, check the `Favorites` filter, and confirm it is exempt from auto-hide.
- [ ] Set auto-hide to a short threshold, find a hidden session under `Hidden`, and restore it.
- [ ] Switch the app language and confirm both English and Russian copy is present.
- [ ] Run `npm run check` before pushing.

## Pull requests

A good pull request:

- explains the problem and the chosen approach;
- keeps the diff focused;
- includes before/after notes for UI changes;
- updates `README.md` or `CONTRIBUTING.md` when behavior or setup changes;
- passes `npm run check`.

Use [Conventional Commits](https://www.conventionalcommits.org/) for commit messages, for example:

```text
feat: add favorite sessions filter
fix: keep board columns within the panel width
docs: document the auto-hide threshold
```

## Reporting bugs

Use the GitHub issue templates. Include:

- OpenCode Desktop version and operating system;
- how the plugin was installed (npm or local path);
- steps to reproduce, expected behavior, and actual behavior;
- a screenshot or a short screen recording for visual issues;
- relevant logs from the OpenCode console, with secrets removed.

Please do not paste API keys, tokens, or private session content into an issue.
