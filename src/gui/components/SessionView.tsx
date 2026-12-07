import { usePlugin } from "@opencode/plugin/gui"
import { Show } from "solid-js"
import type { definition } from "../definition.js"
import type { Manager } from "../panel.js"
import { agentName, modelName, money, sessionActivity, shortTime, statusLabel } from "../status.js"
import { WaitingQueue } from "./WaitingQueue.js"
import { Empty, StatusDot, SubagentBadge, SubagentTitles } from "./ui.js"

export function SessionView(props: { m: Manager }) {
  const ctx = usePlugin<typeof definition>()
  const m = props.m
  const row = () => m.selectedRow()

  return (
    <Show when={row()} fallback={<Empty text={ctx.t("session.notFound")} icon="bubble-5" />}>
      {(current) => {
        const info = () => current().info
        const task = () => m.taskForSession(info().id)
        const runningAgents = () => current().runningAgents
        const subagentCount = () => current().runningSubagents
        return (
          <div class="om-view">
            <div class="om-view-bar">
              <button class="om-btn om-btn-ghost om-btn-xs" onClick={m.back}>
                <ctx.ui.Icon name="arrow-left" size="small" />
                <span>{ctx.t("action.back")}</span>
              </button>
              <span class="om-bar-meta">
                <SubagentBadge count={subagentCount()} names={runningAgents().map((agent) => agent.title)} />
                <span class="om-status-label">
                  <StatusDot status={current().status} />
                  {statusLabel(ctx.t, current().status)}
                </span>
              </span>
            </div>

            <h2 class="om-detail-title">{info().title || info().id}</h2>

            <div class="om-kv">
              <span>{ctx.t("session.agent")}</span>
              <b>{agentName(info())}</b>
            </div>
            <div class="om-kv">
              <span>{ctx.t("session.model")}</span>
              <b>{modelName(info().model)}</b>
            </div>
            <div class="om-kv">
              <span>{ctx.t("session.cost")}</span>
              <b>{money(current().cost)}</b>
            </div>
            <Show when={subagentCount() > 0}>
              <div class="om-kv">
                <span>{ctx.t("session.subagents")}</span>
                <b class="om-kv-agents">
                  <SubagentTitles agents={runningAgents()} limit={6} showAgent />
                </b>
              </div>
            </Show>
            <div class="om-kv">
              <span>{ctx.t("session.updated")}</span>
              <b>{shortTime(sessionActivity(current()))}</b>
            </div>
            <div class="om-kv">
              <span>{ctx.t("session.directory")}</span>
              <b class="om-kv-path" title={info().location?.directory ?? ""}>
                {info().location?.directory ?? "—"}
              </b>
            </div>
            <div class="om-kv">
              <span>{ctx.t("session.task")}</span>
              <b>
                <Show when={task()} fallback={<span class="om-muted">{ctx.t("session.noTask")}</span>}>
                  {(value) => (
                    <button class="om-link" onClick={() => m.openTask(value().id)}>
                      {value().key} · {value().title}
                    </button>
                  )}
                </Show>
              </b>
            </div>

            <div class="om-actions-row om-wrap">
              <button class="om-btn om-btn-primary om-btn-sm" onClick={() => m.openTab(current())}>
                <ctx.ui.Icon name="arrow-up-right" size="small" />
                <span>{ctx.t("action.openTab")}</span>
              </button>
              <Show when={m.isHidden(info().id)}>
                <button class="om-btn om-btn-sm" onClick={() => m.restoreHidden(info().id)}>
                  <ctx.ui.Icon name="arrow-undo-down" size="small" />
                  <span>{ctx.t("action.restore")}</span>
                </button>
              </Show>
              <button
                class="om-btn om-btn-sm"
                disabled={m.busy() || (current().status !== "running" && current().status !== "waiting")}
                onClick={() => void m.interrupt(current())}
              >
                <ctx.ui.Icon name="stop" size="small" />
                <span>{ctx.t("action.stop")}</span>
              </button>
              <button class="om-btn om-btn-sm" disabled={m.busy()} onClick={() => void m.fork(current())}>
                <ctx.ui.Icon name="fork" size="small" />
                <span>{ctx.t("action.fork")}</span>
              </button>
              <button class="om-btn om-btn-sm" disabled={m.busy()} onClick={() => void m.compact(current())}>
                <ctx.ui.Icon name="collapse" size="small" />
                <span>{ctx.t("action.compact")}</span>
              </button>
              <button
                class="om-btn om-btn-danger om-btn-sm"
                disabled={m.busy()}
                onClick={() => void m.archive(current())}
              >
                <ctx.ui.Icon name="archive" size="small" />
                <span>{ctx.t("action.archive")}</span>
              </button>
            </div>

            <Show when={m.waitingFor(info().id).length > 0}>
              <WaitingQueue m={m} onlySession={info().id} />
            </Show>
          </div>
        )
      }}
    </Show>
  )
}
