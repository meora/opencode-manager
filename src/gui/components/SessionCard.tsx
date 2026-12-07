import { usePlugin } from "@opencode/plugin/gui"
import { Show } from "solid-js"
import type { definition } from "../definition.js"
import type { Manager, PanelView } from "../panel.js"
import { agentName, modelName, money, sessionActivity, shortTime, statusLabel, type SessionRow } from "../status.js"
import { StatusDot, SubagentBadge, SubagentTitles } from "./ui.js"

export function SessionCard(props: {
  m: Manager
  row: SessionRow
  from: PanelView
  taskKey?: string
  onDetach?: () => void
  onRestore?: () => void
}) {
  const ctx = usePlugin<typeof definition>()
  const info = () => props.row.info

  return (
    <div class="om-card om-session-card">
      <button class="om-card-main" onClick={() => props.m.openSession(info().id, props.from)}>
        <div class="om-card-top">
          <StatusDot status={props.row.status} />
          <Show when={props.taskKey}>{(key) => <span class="om-key">{key()}</span>}</Show>
          <SubagentBadge count={props.row.runningSubagents} />
          <span class="om-card-cost">{money(props.row.cost)}</span>
        </div>
        <div class="om-card-title">{info().title || info().id}</div>
        <div class="om-card-foot om-session-meta">
          <span class="om-ellipsis">{agentName(info())}</span>
          <span class="om-ellipsis">{modelName(info().model)}</span>
          <span class="om-nowrap">{shortTime(sessionActivity(props.row))}</span>
        </div>
      </button>
      <div class="om-card-foot om-session-sub">
        <span class="om-session-state">
          <span class="om-muted">{statusLabel(ctx.t, props.row.status)}</span>
          <SubagentTitles agents={props.row.runningAgents} limit={1} class="om-session-agents" />
        </span>
        <span class="om-session-actions">
          <button
            class="om-btn om-btn-xs om-session-open"
            title={ctx.t("action.openTab")}
            aria-label={ctx.t("action.openTab")}
            onClick={(event) => {
              event.stopPropagation()
              props.m.openTabByID(info().id)
            }}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <ctx.ui.Icon name="arrow-up-right" size="small" />
            <span>{ctx.t("action.openTab")}</span>
          </button>
          <Show when={props.onRestore}>
            <button
              class="om-link"
              onClick={(event) => {
                event.stopPropagation()
                props.onRestore?.()
              }}
              onKeyDown={(event) => event.stopPropagation()}
            >
              {ctx.t("action.restore")}
            </button>
          </Show>
          <Show when={props.onDetach}>
            <button
              class="om-link"
              onClick={(event) => {
                event.stopPropagation()
                props.onDetach?.()
              }}
              onKeyDown={(event) => event.stopPropagation()}
            >
              {ctx.t("action.detach")}
            </button>
          </Show>
        </span>
      </div>
    </div>
  )
}
