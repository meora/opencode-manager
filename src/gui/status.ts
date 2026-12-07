import type { ModelRef, SessionInfo } from "@opencode/client/promise"
import type { TaskPriority, TaskStatus } from "./definition.js"
import type { RunningSubagent } from "./subagents.js"
import type { TokenTotals } from "./tokens.js"

export type UiStatus = "running" | "waiting" | "error" | "idle" | "done"
export type Filter = "all" | "favorites" | "running" | "waiting" | "error" | "idle" | "hidden"
export type LiveStatus = "idle" | "running" | undefined

export type SessionRow = {
  readonly info: SessionInfo
  readonly live: LiveStatus
  readonly status: UiStatus
  readonly cost: number
  readonly waiting: boolean
  /** Live descendants of any depth, subagents included. */
  readonly runningSubagents: number
  /** Known, non-archived descendants of any depth. */
  readonly totalSubagents: number
  /** Titles of the live descendants, shown next to the running state. */
  readonly runningAgents: readonly RunningSubagent[]
  /** Tokens burned by the session and its whole subagent family. */
  readonly tokens: TokenTotals
}

/**
 * When the session actually did something, not when it was merely opened.
 * `time.updated` can be bumped by viewing, while `idle`/`busy` track execution.
 */
export function sessionActivity(row: SessionRow): number {
  const time = row.info.time
  if (row.status === "running") return time.updated ?? time.busy ?? time.created
  if (row.status === "waiting" || row.status === "error") {
    return time.updated ?? time.idle ?? time.busy ?? time.created
  }
  if (row.status === "done") {
    return time.archived ?? time.idle ?? time.updated ?? time.created
  }
  return time.idle ?? time.updated ?? time.created
}

export type Translator = (key: string, params?: Record<string, string | number | boolean>) => string

export function deriveStatus(
  info: SessionInfo,
  live: LiveStatus,
  waiting: boolean,
  runningSubagents = 0,
): UiStatus {
  if (waiting) return "waiting"
  if (info.outcome === "failed") return "error"
  if (live === "running" || runningSubagents > 0) return "running"
  if ((info.time.busy ?? 0) > (info.time.idle ?? 0)) return "running"
  if (info.time.archived) return "done"
  return "idle"
}

export function money(value: number | undefined | null): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—"
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
  } catch {
    return `$${value.toFixed(2)}`
  }
}

/** Compact token counts: 1.2M, 345K, 12. */
export function compactNumber(value: number | undefined | null): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—"
  const abs = Math.abs(value)
  const scale = (divisor: number, suffix: string): string => {
    const scaled = value / divisor
    const rounded = scaled >= 100 ? Math.round(scaled) : Number(scaled.toFixed(1))
    return `${rounded}${suffix}`
  }
  if (abs >= 1_000_000_000) return scale(1_000_000_000, "B")
  if (abs >= 1_000_000) return scale(1_000_000, "M")
  if (abs >= 1_000) return scale(1_000, "K")
  return `${Math.round(value)}`
}

export function modelName(model: ModelRef | undefined): string {
  if (!model) return "—"
  const base = model.id || model.providerID
  return model.variant ? `${base} · ${model.variant}` : base
}

export function agentName(info: SessionInfo): string {
  return info.agent || "—"
}

export function shortTime(value: number | undefined): string {
  if (!value) return "—"
  const date = new Date(value)
  const now = new Date()
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  }
  return date.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
}

export function basename(path: string | undefined): string {
  if (!path) return ""
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path
}

export function projectName(
  project: { name?: string; canonical?: string; id?: string },
  t?: Translator,
): string {
  if (project.name) return project.name
  const base = basename(project.canonical)
  if (base) return base
  if (project.canonical === "/") return t ? t("project.global") : "Global"
  return project.id ?? (t ? t("project.unknown") : "project")
}

export function firstLine(text: string): string {
  return text.split(/\r?\n/).find((line) => line.trim().length > 0)?.trim().slice(0, 80) || text.slice(0, 80)
}

export function statusLabel(t: Translator, status: UiStatus): string {
  return t(`live.${status}`)
}

export function taskStatusLabel(t: Translator, status: TaskStatus): string {
  return t(`status.${status}`)
}

export function priorityLabel(t: Translator, priority: TaskPriority): string {
  return t(`priority.${priority}`)
}

export function filterLabel(t: Translator, filter: Filter): string {
  return t(`filter.${filter}`)
}

export function humanError(cause: unknown): string {
  if (cause instanceof Error) return cause.message
  if (typeof cause === "string") return cause
  return String(cause)
}

export function sumCost(rows: readonly SessionRow[]): number {
  return rows.reduce((total, row) => total + (Number.isFinite(row.cost) ? row.cost : 0), 0)
}
