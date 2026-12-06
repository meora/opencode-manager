import { usePlugin } from "@opencode/plugin/gui"
import { createEffect, createSignal, For, on, Show } from "solid-js"
import type { definition, TaskPriority, TaskStatus } from "../definition.js"
import type { Manager } from "../panel.js"
import { priorityLabel, taskStatusLabel } from "../status.js"
import { SessionCard } from "./SessionCard.js"
import { Empty, Select, SubagentBadge, SubagentTitles } from "./ui.js"

export function TaskView(props: { m: Manager }) {
  const ctx = usePlugin<typeof definition>()
  const m = props.m
  const task = () => m.selectedTask()
  const [title, setTitle] = createSignal("")

  createEffect(
    on(
      () => task()?.title,
      (value) => setTitle(value ?? ""),
    ),
  )

  const saveTitle = (): void => {
    const current = task()
    if (!current) return
    const next = title().trim()
    if (next && next !== current.title) m.updateTask(current.id, { title: next })
    else setTitle(current.title)
  }

  return (
    <Show when={task()} fallback={<Empty text={ctx.t("task.notFound")} />}>
      {(current) => (
        <div class="om-view">
          <div class="om-view-bar">
            <button class="om-btn om-btn-ghost om-btn-xs" onClick={m.back}>
              <ctx.ui.Icon name="arrow-left" size="small" />
              <span>{ctx.t("action.back")}</span>
            </button>
            <span class="om-bar-meta">
              <SubagentBadge
                count={m.taskRows(current()).reduce((total, row) => total + row.runningSubagents, 0)}
                names={m.taskRows(current()).flatMap((row) => row.runningAgents.map((agent) => agent.title))}
              />
              <span class="om-key">{current().key}</span>
            </span>
          </div>

          <input
            class="om-input om-title-input"
            value={title()}
            placeholder={ctx.t("task.titlePlaceholder")}
            aria-label={ctx.t("task.titlePlaceholder")}
            onInput={(event) => setTitle(event.currentTarget.value)}
            onBlur={saveTitle}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault()
                saveTitle()
                event.currentTarget.blur()
              }
            }}
          />

          <div class="om-fields">
            <div class="om-field">
              <span>{ctx.t("task.status")}</span>
              <Select
                label={ctx.t("task.status")}
                options={m.TASK_STATUSES.map((status) => ({
                  value: status,
                  label: taskStatusLabel(ctx.t, status),
                }))}
                value={current().status}
                onChange={(status) => m.updateTask(current().id, { status: status as TaskStatus }, false)}
              />
            </div>
            <div class="om-field">
              <span>{ctx.t("task.priority")}</span>
              <Select
                label={ctx.t("task.priority")}
                options={m.TASK_PRIORITIES.map((priority) => ({
                  value: priority,
                  label: priorityLabel(ctx.t, priority),
                }))}
                value={current().priority}
                onChange={(priority) =>
                  m.updateTask(current().id, { priority: priority as TaskPriority }, false)
                }
              />
            </div>
          </div>

          <div class="om-actions-row">
            <button class="om-btn om-btn-primary om-btn-sm" onClick={() => void m.quickNewSession(current().id)}>
              <ctx.ui.Icon name="new-session" size="small" />
              <span>{ctx.t("action.newSession")}</span>
            </button>
            <button class="om-btn om-btn-danger om-btn-sm" onClick={() => void m.deleteTask(current().id)}>
              <ctx.ui.Icon name="archive" size="small" />
              <span>{ctx.t("action.delete")}</span>
            </button>
          </div>

          <div class="om-hint">{ctx.t("task.newSessionHint", { key: current().key })}</div>

          <section class="om-section">
            <div class="om-section-head">
              <span>{ctx.t("task.sessions")}</span>
              <span class="om-count">{m.taskRows(current()).length}</span>
            </div>
            <Show when={m.taskRows(current()).length > 0} fallback={<div class="om-muted om-pad">{ctx.t("task.noSessions")}</div>}>
              <div class="om-list">
                <For each={m.taskRows(current())}>
                  {(row) => (
                    <SessionCard
                      m={m}
                      row={row}
                      from="task"
                      taskKey={current().key}
                      onDetach={() => m.detach(current().id, row.info.id)}
                    />
                  )}
                </For>
              </div>
            </Show>
          </section>

          <section class="om-section">
            <div class="om-section-head">
              <span>{ctx.t("task.unassigned")}</span>
              <span class="om-count">{m.unassignedRows().length}</span>
            </div>
            <Show
              when={m.unassignedRows().length > 0}
              fallback={<div class="om-muted om-pad">{ctx.t("task.unassignedEmpty")}</div>}
            >
              <div class="om-list">
                <For each={m.unassignedRows()}>
                  {(row) => (
                    <div class="om-row">
                      <SubagentBadge
                        count={row.runningSubagents}
                        names={row.runningAgents.map((agent) => agent.title)}
                      />
                      <button class="om-row-main" onClick={() => m.openSession(row.info.id, "task")}>
                        <span class="om-row-title">{row.info.title || row.info.id}</span>
                        <SubagentTitles agents={row.runningAgents} limit={1} class="om-row-agents" />
                        <span class="om-row-meta">{row.info.agent || "—"}</span>
                      </button>
                      <div class="om-row-actions">
                        <Show when={m.isHidden(row.info.id)}>
                          <button class="om-btn om-btn-xs" onClick={() => m.restoreHidden(row.info.id)}>
                            {ctx.t("action.restore")}
                          </button>
                        </Show>
                        <button class="om-btn om-btn-xs" onClick={() => m.attach(current().id, row.info.id)}>
                          {ctx.t("action.attach")}
                        </button>
                      </div>
                    </div>
                  )}
                </For>
              </div>
            </Show>
          </section>
        </div>
      )}
    </Show>
  )
}
