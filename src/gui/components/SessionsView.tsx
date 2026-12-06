import { usePlugin } from "@opencode/plugin/gui"
import { For, Show } from "solid-js"
import type { definition } from "../definition.js"
import type { Manager } from "../panel.js"
import { SessionCard } from "./SessionCard.js"
import { Empty, SubagentBadge } from "./ui.js"

export function SessionsView(props: { m: Manager }) {
  const ctx = usePlugin<typeof definition>()
  const m = props.m
  return (
    <div class="om-view">
      <div class="om-section-head om-view-head">
        <span>{ctx.t("tabs.sessions")}</span>
        <SubagentBadge
          count={m.visibleRows().reduce((total, row) => total + row.runningSubagents, 0)}
          names={m.visibleRows().flatMap((row) => row.runningAgents.map((agent) => agent.title))}
        />
        <span class="om-count">{m.visibleRows().length}</span>
      </div>
      <Show
        when={m.visibleRows().length > 0}
        fallback={
          <Empty
            text={m.rows().length > 0 ? ctx.t("sessions.filteredEmpty") : ctx.t("sessions.empty")}
            icon="bubble-5"
          />
        }
      >
        <div class="om-list">
          <For each={m.visibleRows()}>
            {(row) => (
              <SessionCard
                m={m}
                row={row}
                from="sessions"
                taskKey={m.taskKeyForSession(row.info.id)}
                onRestore={m.isHidden(row.info.id) ? () => m.restoreHidden(row.info.id) : undefined}
              />
            )}
          </For>
        </div>
      </Show>
    </div>
  )
}
