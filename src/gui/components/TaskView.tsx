import { usePlugin } from "@opencode/plugin/gui"
import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js"
import type { definition, TaskPriority, TaskStatus } from "../definition.js"
import type { Manager } from "../panel.js"
import { priorityLabel, shortTime, taskStatusLabel } from "../status.js"
import { SessionCard } from "./SessionCard.js"
import { Empty, Select, SubagentBadge, SubagentTitles } from "./ui.js"

export function TaskView(props: { m: Manager }) {
  const ctx = usePlugin<typeof definition>()
  const m = props.m
  const task = () => m.selectedTask()
  const comments = createMemo(() => task()?.comments ?? [])
  const [title, setTitle] = createSignal("")
  const [description, setDescription] = createSignal("")
  const [comment, setComment] = createSignal("")

  createEffect(
    on(
      () => task()?.title,
      (value) => setTitle(value ?? ""),
    ),
  )

  createEffect(
    on(
      () => task()?.id,
      () => {
        setDescription(task()?.description ?? "")
        setComment("")
      },
    ),
  )

  const saveTitle = (): void => {
    const current = task()
    if (!current) return
    const next = title().trim()
    if (next && next !== current.title) m.updateTask(current.id, { title: next })
    else setTitle(current.title)
  }

  const saveDescription = (): void => {
    const current = task()
    if (!current) return
    const next = description().trim()
    if (next === (current.description ?? "")) return
    setDescription(next)
    m.updateTask(current.id, { description: next }, false)
  }

  const addComment = (): void => {
    const current = task()
    const text = comment().trim()
    if (!current || !text) return
    m.addComment(current.id, text)
    setComment("")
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
            <div class="om-field om-field-wide">
              <span>{ctx.t("task.description")}</span>
              <textarea
                class="om-textarea om-task-description"
                rows={3}
                value={description()}
                placeholder={ctx.t("task.descriptionPlaceholder")}
                aria-label={ctx.t("task.description")}
                onInput={(event) => setDescription(event.currentTarget.value)}
                onBlur={saveDescription}
                onKeyDown={(event) => {
                  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                    event.preventDefault()
                    saveDescription()
                    event.currentTarget.blur()
                  }
                }}
              />
            </div>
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

          <section class="om-section">
            <div class="om-section-head">
              <span>{ctx.t("task.comments")}</span>
              <span class="om-count">{comments().length}</span>
            </div>
            <Show
              when={comments().length > 0}
              fallback={<div class="om-muted om-pad">{ctx.t("task.commentsEmpty")}</div>}
            >
              <div class="om-comment-list">
                <For each={comments()}>
                  {(item) => (
                    <div class="om-comment">
                      <div class="om-comment-head">
                        <span class="om-comment-time">{shortTime(item.createdAt)}</span>
                        <button
                          class="om-btn om-btn-ghost om-btn-xs om-comment-delete"
                          title={ctx.t("task.commentDelete")}
                          aria-label={ctx.t("task.commentDelete")}
                          onClick={() => m.removeComment(current().id, item.id)}
                        >
                          <ctx.ui.Icon name="trash" size="small" />
                        </button>
                      </div>
                      <div class="om-comment-body">{item.body}</div>
                    </div>
                  )}
                </For>
              </div>
            </Show>
            <div class="om-comment-form">
              <textarea
                class="om-textarea"
                rows={2}
                value={comment()}
                placeholder={ctx.t("task.commentPlaceholder")}
                aria-label={ctx.t("task.commentPlaceholder")}
                onInput={(event) => setComment(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                    event.preventDefault()
                    addComment()
                  }
                }}
              />
              <button
                class="om-btn om-btn-primary om-btn-sm"
                disabled={!comment().trim()}
                onClick={addComment}
              >
                <ctx.ui.Icon name="plus" size="small" />
                <span>{ctx.t("task.addComment")}</span>
              </button>
            </div>
          </section>
        </div>
      )}
    </Show>
  )
}
