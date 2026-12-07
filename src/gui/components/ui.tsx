import { usePlugin } from "@opencode/plugin/gui"
import { For, Show } from "solid-js"
import type { definition } from "../definition.js"
import type { TaskPriority } from "../definition.js"
import type { RunningSubagent } from "../subagents.js"
import type { UiStatus } from "../status.js"

export function StatusDot(props: { status: UiStatus; label?: string }) {
  const ctx = usePlugin<typeof definition>()
  return <span class={`om-dot om-dot-${props.status}`} title={props.label ?? ctx.t(`live.${props.status}`)} />
}

export function PriorityFlag(props: { priority: TaskPriority }) {
  const ctx = usePlugin<typeof definition>()
  return (
    <svg
      class={`om-prio-flag om-prio-${props.priority}`}
      viewBox="0 0 16 16"
      width="12"
      height="12"
      role="img"
      aria-label={ctx.t(`priority.${props.priority}`)}
    >
      <path
        d="M3.5 2.25v11.5"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
      />
      <path d="M5 2.5h8l-2.2 3L13 8.5H5z" fill="currentColor" />
      <title>{ctx.t(`priority.${props.priority}`)}</title>
    </svg>
  )
}

/** A star toggle for session favorites; filled and amber when active. */
export function FavoriteStar(props: { active: boolean; onToggle: () => void }) {
  const ctx = usePlugin<typeof definition>()
  const label = (): string => ctx.t(props.active ? "action.favoriteRemove" : "action.favoriteAdd")
  return (
    <button
      class="om-btn om-btn-xs om-favorite"
      classList={{ "om-favorite-active": props.active }}
      title={label()}
      aria-label={label()}
      aria-pressed={props.active}
      onClick={props.onToggle}
    >
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path
          d="M8 1.6l1.9 3.85 4.25.62-3.08 3 .73 4.23L8 11.3l-3.8 2 .73-4.23-3.08-3 4.25-.62z"
          fill={props.active ? "currentColor" : "none"}
          stroke="currentColor"
          stroke-width="1.2"
          stroke-linejoin="round"
        />
      </svg>
    </button>
  )
}

/**
 * Compact "running subagents" pill. Hidden at zero, with the count also in the accessible name
 * so the glyph is not the only cue.
 */
export function SubagentBadge(props: { count: number; names?: readonly string[]; class?: string }) {
  const ctx = usePlugin<typeof definition>()
  const label = (): string => {
    const names = (props.names ?? []).filter((name) => name.length > 0).slice(0, 4)
    return names.length > 0
      ? ctx.t("subagents.tooltipNamed", { count: props.count, names: names.join(", ") })
      : ctx.t("subagents.tooltip", { count: props.count })
  }
  return (
    <Show when={props.count > 0}>
      <span
        class={props.class ? `om-subagents ${props.class}` : "om-subagents"}
        title={label()}
        aria-label={label()}
        role="img"
      >
        <span class="om-subagents-glyph" aria-hidden="true">⤷</span>
        <span class="om-subagents-count">{props.count}</span>
      </span>
    </Show>
  )
}

/**
 * The agent and title of every live subagent, in the same "Agent · title" shape the host uses
 * for its own subagent bubbles. Only the first `limit` pills render; the full list stays in the
 * tooltip. Hidden when nothing runs.
 */
export function SubagentTitles(props: {
  agents: readonly RunningSubagent[]
  limit?: number
  showAgent?: boolean
  class?: string
}) {
  const ctx = usePlugin<typeof definition>()
  const limit = (): number => Math.max(1, props.limit ?? 2)
  const visible = (): readonly RunningSubagent[] => props.agents.slice(0, limit())
  const rest = (): number => Math.max(0, props.agents.length - limit())
  const full = (): string =>
    props.agents
      .map((agent) => (agent.agent ? `${agent.agent} · ${agent.title}` : agent.title))
      .join(", ")
  return (
    <Show when={props.agents.length > 0}>
      <span
        class={props.class ? `om-agent-pills ${props.class}` : "om-agent-pills"}
        title={ctx.t("subagents.tooltipNamed", { count: props.agents.length, names: full() })}
      >
        <For each={visible()}>
          {(agent) => (
            <span class="om-agent-pill">
              <Show when={props.showAgent !== false && agent.agent}>
                <b class="om-agent-pill-agent">{agent.agent}</b>
              </Show>
              <span class="om-agent-pill-title">{agent.title}</span>
            </span>
          )}
        </For>
        <Show when={rest() > 0}>
          <span class="om-agent-pill om-agent-pill-more">+{rest()}</span>
        </Show>
      </span>
    </Show>
  )
}

export function Empty(props: { text: string; icon?: "task" | "bubble-5" | "magnifying-glass" | "circle-check" }) {
  const ctx = usePlugin<typeof definition>()
  return (
    <div class="om-empty">
      <ctx.ui.Icon name={props.icon ?? "task"} size="large" />
      <span>{props.text}</span>
    </div>
  )
}

export function Key(props: { value: string }) {
  return <span class="om-key">{props.value}</span>
}

export type SelectOption<T extends string = string> = {
  readonly value: T
  readonly label: string
}

/**
 * The app's own themed select, wrapped so every dropdown in the panel shares one
 * implementation. It renders its list in a host popover, so the panel's `overflow`
 * never clips it and native white-on-white `<option>` styling cannot leak through.
 */
export function Select<T extends string>(props: {
  options: readonly SelectOption<T>[]
  value: T | undefined
  onChange: (value: T) => void
  label: string
  placeholder?: string
  disabled?: boolean
  class?: string
}) {
  const ctx = usePlugin<typeof definition>()
  return (
    <ctx.ui.Select
      options={props.options}
      value={props.value}
      onChange={props.onChange}
      label={props.label}
      placeholder={props.placeholder}
      disabled={props.disabled}
      class={props.class}
    />
  )
}
