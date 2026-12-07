# Agent notes

Read [CONTRIBUTING.md](CONTRIBUTING.md) before changing the plugin.

## Commands

```sh
npm run dev        # rebuild the GUI bundle on change
npm run typecheck  # TypeScript only
npm run check      # typecheck + production build
```

## Invariants

- Tasks, descriptions, comments, and favorites are local `Store.global` data. Never send them to a model, the server API, or a session prompt.
- A session belongs to at most one task. Attaching it elsewhere detaches it first.
- Keep the panel usable at 560 px. Do not add horizontal scrolling.
- Add every user-facing string to both `en` and `ru` in `src/gui/i18n.ts`.
- Use `ctx.ui.Select` and the shared components instead of native selects.
- Do not commit `dist/` or `node_modules/`; they are generated and ignored.
- The GUI plugin API is experimental. Target OpenCode Desktop 2.3.x.
