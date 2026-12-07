import { usePlugin } from "@opencode/plugin/gui"
import { createSignal, For, Show } from "solid-js"
import type { definition, TaskStatus } from "../definition.js"
import type { Manager } from "../panel.js"
import { agentName, modelName, sessionActivity, shortTime, taskStatusLabel, type SessionRow } from "../status.js"
import { TaskCard } from "./TaskCard.js"
import { Empty, Select, StatusDot, SubagentBadge, SubagentTitles } from "./ui.js"

function UnassignedRow(props: { m: Manager; row: SessionRow }) {
  const ctx = usePlugin<typeof definition>()
  const tasks = () => props.m.projectTasks()
  return (
    <div class="om-row">
      <StatusDot status={props.row.status} />
      <SubagentBadge
        count={props.row.runningSubagents}
        names={props.row.runningAgents.map((agent) => agent.title)}
      />
      <button class="om-row-main" onClick={() => props.m.openSession(props.row.info.id, "board")}>
        <span class="om-row-title">{props.row.info.title || props.row.info.id}</span>
        <SubagentTitles agents={props.row.runningAgents} limit={1} class="om-row-agents" />
        <span class="om-row-meta">
          {agentName(props.row.info)} · {modelName(props.row.info.model)} · {shortTime(sessionActivity(props.row))}
        </span>
      </button>
      <div class="om-row-actions">
        <Show when={props.m.isHidden(props.row.info.id)}>
          <button class="om-btn om-btn-xs" onClick={() => props.m.restoreHidden(props.row.info.id)}>
            {ctx.t("action.restore")}
          </button>
        </Show>
        <Show when={tasks().length > 0}>
          <Select
            class="om-mini-select"
            label={ctx.t("action.attachTo")}
            placeholder={ctx.t("action.attachTo")}
            options={tasks().map((task) => ({
              value: task.id,
              label: `${task.key} · ${task.title}`,
            }))}
            value={undefined}
            onChange={(taskID) => {
              if (taskID) props.m.attach(taskID, props.row.info.id)
            }}
          />
        </Show>
        <button class="om-btn om-btn-xs" onClick={() => props.m.taskFromSession(props.row)}>
          {ctx.t("unassigned.fromSession")}
        </button>
      </div>
    </div>
  )
}

export function Board(props: { m: Manager }) {
  const ctx = usePlugin<typeof definition>()
  const m = props.m
  const hasAnything = () => m.visibleTasks().length > 0 || m.visibleUnassignedRows().length > 0
  const [dragging, setDragging] = createSignal<string | null>(null)
  const [overStatus, setOverStatus] = createSignal<TaskStatus | null>(null)

  const drop = (status: TaskStatus, event: DragEvent): void => {
    event.preventDefault()
    const id = event.dataTransfer?.getData("text/plain") || dragging()
    setOverStatus(null)
    setDragging(null)
    if (!id) return
    const task = m.projectTasks().find((item) => item.id === id)
    // Dropping back into the same column is a no-op, so it never churns the store.
    if (!task || task.status === status) return
    m.updateTask(id, { status }, false)
  }

  return (
    <div class="om-board">
      <Show when={m.visibleUnassignedRows().length > 0}>
        <section class="om-section">
          <button
            class="om-section-head om-column-toggle"
            aria-expanded={!m.isCollapsed("unassigned")}
            onClick={() => m.toggleCollapsed("unassigned")}
          >
            <span>
              {ctx.t("unassigned.title")}{" "}
              <span class="om-column-count">({m.visibleUnassignedRows().length})</span>
            </span>
            <ctx.ui.Icon
              class="om-toggle-chevron"
              name={m.isCollapsed("unassigned") ? "chevron-right" : "chevron-down"}
              size="small"
            />
          </button>
          <Show when={!m.isCollapsed("unassigned")}>
            <div class="om-list">
              <For each={m.visibleUnassignedRows()}>{(row) => <UnassignedRow m={m} row={row} />}</For>
            </div>
          </Show>
        </section>
      </Show>

      <Show when={hasAnything()} fallback={<Empty text={m.projectTasks().length > 0 ? ctx.t("board.statusEmpty") : ctx.t("board.empty")} />}>
        <div class="om-columns">
          <For each={m.TASK_STATUSES}>
            {(status: TaskStatus) => (
              <section
                class="om-column"
                classList={{ "om-column-over": !!dragging() && overStatus() === status }}
                onDragOver={(event) => {
                  if (!dragging()) return
                  event.preventDefault()
                  if (event.dataTransfer) event.dataTransfer.dropEffect = "move"
                  if (overStatus() !== status) setOverStatus(status)
                }}
                onDragLeave={(event) => {
                  const related = event.relatedTarget as Node | null
                  if (related && event.currentTarget.contains(related)) return
                  if (overStatus() === status) setOverStatus(null)
                }}
                onDrop={(event) => drop(status, event)}
              >
                <button
                  class="om-column-head om-column-toggle"
                  aria-expanded={!m.isCollapsed(status)}
                  onClick={() => m.toggleCollapsed(status)}
                >
                  <span class={`om-dot om-dot-${status === "progress" ? "running" : status === "review" ? "waiting" : status === "done" ? "done" : "idle"}`} />
                  <span>
                    {taskStatusLabel(ctx.t, status)}{" "}
                    <span class="om-column-count">({m.tasksByStatus(status).length})</span>
                  </span>
                  <ctx.ui.Icon
                    class="om-toggle-chevron"
                    name={m.isCollapsed(status) ? "chevron-right" : "chevron-down"}
                    size="small"
                  />
                </button>
                <Show when={!m.isCollapsed(status)}>
                  <div class="om-column-body">
                    <Show
                      when={m.tasksByStatus(status).length > 0}
                      fallback={<div class="om-column-empty">{ctx.t("board.statusEmpty")}</div>}
                    >
                      <For each={m.tasksByStatus(status)}>
                        {(task) => (
                          <TaskCard
                            m={m}
                            task={task}
                            dragging={dragging() === task.id}
                            onDragStart={() => {
                              setDragging(task.id)
                              setOverStatus(null)
                            }}
                            onDragEnd={() => {
                              setDragging(null)
                              setOverStatus(null)
                            }}
                          />
                        )}
                      </For>
                    </Show>
                  </div>
                </Show>
              </section>
            )}
          </For>
        </div>
      </Show>
    </div>
  )
}
