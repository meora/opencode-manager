import { usePlugin } from "@opencode/plugin/gui"
import { Show } from "solid-js"
import type { definition, Task } from "../definition.js"
import type { Manager } from "../panel.js"
import { money, compactNumber } from "../status.js"
import { PriorityFlag, SubagentBadge, SubagentTitles } from "./ui.js"

export function TaskCard(props: {
  m: Manager
  task: Task
  dragging?: boolean
  onDragStart?: () => void
  onDragEnd?: () => void
}) {
  const ctx = usePlugin<typeof definition>()
  const rows = () => props.m.taskRows(props.task)
  const cost = () => props.m.taskCost(props.task)
  const subagents = () => rows().reduce((total, row) => total + row.runningSubagents, 0)
  const runningAgents = () => rows().flatMap((row) => row.runningAgents)
  const running = () => rows().filter((row) => row.status === "running").length
  const waiting = () => rows().filter((row) => row.status === "waiting").length
  const comments = () => props.task.comments?.length ?? 0
  const tokens = () => props.m.taskTokens(props.task)
  const tokenTitle = (): string =>
    ctx.t("task.tokensBreakdown", {
      input: compactNumber(tokens().input),
      output: compactNumber(tokens().output),
      reasoning: compactNumber(tokens().reasoning),
      cacheRead: compactNumber(tokens().cacheRead),
      cacheWrite: compactNumber(tokens().cacheWrite),
    })

  return (
    <div class="om-card om-task-card" classList={{ "om-card-dragging": !!props.dragging }}>
      <button
        class="om-card-main"
        draggable={true}
        onDragStart={(event) => {
          event.dataTransfer?.setData("text/plain", props.task.id)
          if (event.dataTransfer) event.dataTransfer.effectAllowed = "move"
          props.onDragStart?.()
        }}
        onDragEnd={() => props.onDragEnd?.()}
        onClick={() => props.m.openTask(props.task.id)}
      >
        <div class="om-card-top">
          <PriorityFlag priority={props.task.priority} />
          <span class="om-key">{props.task.key}</span>
          <SubagentBadge count={subagents()} names={runningAgents().map((agent) => agent.title)} />
          <span class="om-card-cost">{money(cost())}</span>
        </div>
        <div class="om-card-title">{props.task.title}</div>
        <div class="om-card-foot om-task-stats">
          <span class="om-task-stat-label">{ctx.t("task.sessions")}:</span>
          <span class="om-stat-chip">{ctx.t("task.sessionsTotal", { count: rows().length })}</span>
          <Show when={running() > 0}>
            <span class="om-stat-chip om-stat-chip-running">
              {ctx.t("task.sessionsRunning", { count: running() })}
            </span>
          </Show>
          <Show when={waiting() > 0}>
            <span class="om-stat-chip om-stat-chip-waiting">
              {ctx.t("task.sessionsWaiting", { count: waiting() })}
            </span>
          </Show>
          <SubagentTitles agents={runningAgents()} limit={2} class="om-task-agents" />
          <div class="om-card-metrics">
            <Show when={tokens().total > 0}>
              <span class="om-card-tokens" title={tokenTitle()}>
                {ctx.t("task.tokens", { value: compactNumber(tokens().total) })}
              </span>
            </Show>
            <Show when={comments() > 0}>
              <span class="om-card-comments" title={ctx.t("task.comments")}>
                <ctx.ui.Icon name="comment" size="small" />
                <span>{comments()}</span>
              </span>
            </Show>
          </div>
        </div>
      </button>
    </div>
  )
}
