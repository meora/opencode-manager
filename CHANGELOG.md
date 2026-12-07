# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-07

### Added

- A session-scoped Manager side panel for OpenCode Desktop with `Feed`, `Board`, and `Inbox` tabs.
- A cross-project Feed of root sessions, newest activity first, grouped by day, including archived sessions.
- A local Kanban board with `Backlog`, `In progress`, `Review`, and `Done` columns, drag and drop, collapsible columns, and counters in headers.
- Local tasks with generated per-project keys, priorities, descriptions, comments, session links, and family-wide token totals.
- An Unassigned tray with attach and "task from session" actions.
- Session subagent rollups at any nesting depth, including running counts and token usage.
- A global Inbox that collects every waiting permission and form across projects, with `Allow`, `Always`, `Reject`, `Open form`, and `Open tab`.
- An Inbox tab badge for sessions waiting on an answer.
- A direct `Open tab` action on session cards in task detail.
- Compose and reply flows with agent, model, variant, queue/steer delivery, and `Ctrl+Enter`.
- Favorite sessions, a `Favorites` filter, and exemption from auto-hide.
- Auto-hide for old unassigned idle sessions, configurable from 7 to 90 days or disabled entirely.
- A `Hidden` filter with manual restore and automatic return on new activity.
- English and Russian UI copy through the host translation catalog.
- A `Ctrl+Q` shortcut, a command palette entry, and a session menu item.
- Local task, favorite, restore, and settings persistence through `Store.global`.

### Fixed

- Feed sorting, day groups, session timestamps, and auto-hide now use real activity instead of `time.updated`, so opening a session no longer moves it to the top.

### Changed

- Replaced the project-scoped Sessions tab with a global Inbox; every permission and form now lives there.

[Unreleased]: https://github.com/meora/opencode-manager/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/meora/opencode-manager/releases/tag/v0.1.0
