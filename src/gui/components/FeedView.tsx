import { usePlugin } from "@opencode/plugin/gui"
import { createMemo, For, Show } from "solid-js"
import type { definition } from "../definition.js"
import type { Manager } from "../panel.js"
import { agentName, money, shortTime, statusLabel, type SessionRow } from "../status.js"
import { Empty, FavoriteStar, StatusDot, SubagentTitles } from "./ui.js"

type FeedGroup = {
  readonly key: string
  readonly label: string
  readonly stamp: number
  readonly rows: readonly SessionRow[]
}

const dayKey = (value: Date): string =>
  `${value.getFullYear()}-${value.getMonth()}-${value.getDate()}`

const sameDay = (left: Date, right: Date): boolean =>
  left.getFullYear() === right.getFullYear() &&
  left.getMonth() === right.getMonth() &&
  left.getDate() === right.getDate()

function FeedRow(props: { m: Manager; row: SessionRow }) {
  const ctx = usePlugin<typeof definition>()
  const info = () => props.row.info
  const project = () => props.m.projectLabel(info().projectID)
  const taskKey = () => props.m.taskKeyForSession(info().id)
  const open = (): void => props.m.openSession(info().id, "feed")

  return (
    <div class="om-row om-feed-row">
      <StatusDot status={props.row.status} label={statusLabel(ctx.t, props.row.status)} />
      <button class="om-row-main" onClick={open}>
        <span class="om-row-title">{info().title || info().id}</span>
        <span class="om-row-meta om-feed-meta">
          <span class="om-feed-project" title={`${ctx.t("project.label")}: ${project()}`}>
            <ctx.ui.Icon name="folder" size="small" />
            <span class="om-feed-project-name">{project()}</span>
          </span>
          <span class={`om-feed-state om-feed-state-${props.row.status}`}>
            {statusLabel(ctx.t, props.row.status)}
          </span>
          <Show when={taskKey()}>{(key) => <span class="om-key">{key()}</span>}</Show>
          <span class="om-ellipsis om-feed-agent">{agentName(info())}</span>
        </span>
        <SubagentTitles agents={props.row.runningAgents} limit={1} class="om-row-agents" />
      </button>
      <div class="om-row-actions om-feed-actions">
        <span class="om-feed-time">{shortTime(info().time.updated)}</span>
        <span class="om-feed-cost" title={ctx.t("session.cost")}>
          {money(props.row.cost)}
        </span>
        <Show when={props.m.isHidden(info().id)}>
          <button
            class="om-btn om-btn-xs om-feed-board"
            title={ctx.t("action.restore")}
            aria-label={ctx.t("action.restore")}
            onClick={() => props.m.restoreHidden(info().id)}
          >
            <ctx.ui.Icon name="arrow-undo-down" size="small" />
          </button>
        </Show>
        <FavoriteStar
          active={props.m.isFavorite(info().id)}
          onToggle={() => props.m.toggleFavorite(info().id)}
        />
        <button
          class="om-btn om-btn-xs om-feed-board"
          title={ctx.t("feed.openBoard", { project: project() })}
          aria-label={ctx.t("feed.openBoard", { project: project() })}
          onClick={() => props.m.openProjectBoard(info().projectID)}
        >
          <ctx.ui.Icon name="arrow-right" size="normal" />
        </button>
      </div>
    </div>
  )
}

export function FeedView(props: { m: Manager }) {
  const ctx = usePlugin<typeof definition>()
  const m = props.m

  const groups = createMemo<FeedGroup[]>(() => {
    const map = new Map<string, SessionRow[]>()
    for (const row of m.visibleFeedRows()) {
      const stamp = row.info.time.updated ?? row.info.time.created ?? 0
      const key = dayKey(new Date(stamp))
      const list = map.get(key)
      if (list) list.push(row)
      else map.set(key, [row])
    }

    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(today.getDate() - 1)

    return [...map.entries()]
      .map(([key, rows]) => {
        const stamp = rows[0]?.info.time.updated ?? rows[0]?.info.time.created ?? 0
        const date = new Date(stamp)
        const label = sameDay(date, today)
          ? ctx.t("feed.today")
          : sameDay(date, yesterday)
            ? ctx.t("feed.yesterday")
            : date.toLocaleDateString(undefined, {
                day: "numeric",
                month: "short",
                year: date.getFullYear() === today.getFullYear() ? undefined : "numeric",
              })
        return { key, label, stamp, rows }
      })
      .sort((left, right) => right.stamp - left.stamp)
  })

  return (
    <div class="om-view om-feed">
      <div class="om-section-head om-view-head">
        <span>{ctx.t("feed.allProjects")}</span>
        <span class="om-count">{ctx.plural("sessions", m.visibleFeedRows().length)}</span>
      </div>
      <Show
        when={m.visibleFeedRows().length > 0}
        fallback={
          <Empty
            text={m.feedRows().length > 0 ? ctx.t("feed.filteredEmpty") : ctx.t("feed.empty")}
            icon="bubble-5"
          />
        }
      >
        <For each={groups()}>
          {(group) => (
            <section class="om-feed-group">
              <div class="om-feed-day">{group.label}</div>
              <div class="om-list">
                <For each={group.rows}>{(row) => <FeedRow m={m} row={row} />}</For>
              </div>
            </section>
          )}
        </For>
      </Show>
    </div>
  )
}
