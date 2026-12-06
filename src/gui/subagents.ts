import type { SessionInfo } from "@opencode/client/promise"
import {
  addTokens,
  EMPTY_TOKEN_TOTALS,
  sessionTokens,
  type TokenTotals,
} from "./tokens.js"

/** A live descendant session, named the way the host labels its subagent bubbles. */
export type RunningSubagent = {
  readonly id: string
  readonly title: string
  readonly agent?: string
}

export type SubagentStats = {
  /** Descendants (any depth) that are live `running` right now. */
  readonly runningSubagents: number
  /** Known, non-archived descendants of any depth. */
  readonly totalSubagents: number
  readonly descendantRunning: boolean
  /** Titles of the live descendants, for the compact "running" labels in the panel. */
  readonly running: readonly RunningSubagent[]
  /** Tokens burned by this root and every descendant, archived included. */
  readonly tokens: TokenTotals
}

export const EMPTY_SUBAGENT_STATS: SubagentStats = {
  runningSubagents: 0,
  totalSubagents: 0,
  descendantRunning: false,
  running: [],
  tokens: EMPTY_TOKEN_TOTALS,
}

type LiveStatus = (id: string) => "idle" | "running" | undefined

/**
 * A descendant runs when the host data store reports it live-running. `time.busy > time.idle`
 * only fills the gap when the store has no status at all, so a stale timestamp can never
 * override an explicit `idle`.
 */
function isRunning(info: SessionInfo, liveStatus: LiveStatus): boolean {
  const live = liveStatus(info.id)
  if (live === "running") return true
  if (live === "idle") return false
  return (info.time.busy ?? 0) > (info.time.idle ?? 0)
}

/**
 * Builds running/total descendant counts for every root session in one O(n) pass.
 *
 * Children are linked by `parentID` from the full session list, so nesting of any depth works.
 * Orphans (a `parentID` that is not in the loaded list) are left out of every root's counts, and
 * archive descendants are skipped. A per-root `visited` set guards against a corrupt parent cycle.
 */
export function buildSubagentIndex(
  sessions: readonly SessionInfo[],
  liveStatus: LiveStatus,
): Map<string, SubagentStats> {
  const known = new Map<string, SessionInfo>()
  const children = new Map<string, string[]>()

  for (const info of sessions) known.set(info.id, info)
  for (const info of sessions) {
    const parentID = info.parentID
    if (!parentID || !known.has(parentID)) continue
    const list = children.get(parentID)
    if (list) list.push(info.id)
    else children.set(parentID, [info.id])
  }

  const index = new Map<string, SubagentStats>()
  for (const root of sessions) {
    // Only roots that the panel renders; a child with an unknown parent stays unattached.
    if (root.parentID) continue

    let running = 0
    let total = 0
    let tokens = sessionTokens(root)
    const runningAgents: RunningSubagent[] = []
    const visited = new Set<string>()
    const stack = [...(children.get(root.id) ?? [])]

    while (stack.length > 0) {
      const id = stack.pop()
      if (!id || visited.has(id)) continue
      visited.add(id)

      const info = known.get(id)
      if (!info) continue

      // Archived descendants still burned tokens, so they count towards the usage total.
      tokens = addTokens(tokens, sessionTokens(info))

      // Walk through archived nodes too: an active grandchild under an archived child still
      // belongs to this root's subtree.
      const kids = children.get(id)
      if (kids) for (const kid of kids) if (!visited.has(kid)) stack.push(kid)

      if (info.time.archived) continue
      total += 1
      if (isRunning(info, liveStatus)) {
        running += 1
        runningAgents.push({
          id: info.id,
          title: info.title?.trim() || info.agent || info.id,
          agent: info.agent,
        })
      }
    }

    index.set(root.id, {
      runningSubagents: running,
      totalSubagents: total,
      descendantRunning: running > 0,
      running: runningAgents,
      tokens,
    })
  }

  return index
}
