import type {
  AgentInfo,
  FormInfo,
  ModelInfo,
  PermissionRequest,
  Project,
  SessionInfo,
} from "@opencode/client/promise"
import { createKeyed, type MountedSession, type ServerRef } from "@opencode/plugin/gui"
import { createSignal, onCleanup } from "solid-js"

const EVENTS = [
  "session.created",
  "session.renamed",
  "session.archived",
  "session.deleted",
  "session.status",
  "session.execution.started",
  "session.execution.succeeded",
  "session.execution.failed",
  "session.execution.interrupted",
  "session.idle",
  "permission.asked",
  "permission.replied",
  "form.created",
  "form.replied",
  "form.cancelled",
  "project.updated",
] as const

function human(cause: unknown): string {
  if (cause instanceof Error) return cause.message
  if (typeof cause === "string") return cause
  return String(cause)
}

function uniqueDirectories(sessions: readonly SessionInfo[], extra: readonly string[]): string[] {
  const dirs = new Set<string>()
  for (const value of extra) if (value) dirs.add(value)
  for (const info of sessions) {
    const directory = info.location?.directory
    if (directory) dirs.add(directory)
  }
  return [...dirs].slice(0, 40)
}

function dedupe<T extends { readonly id: string }>(groups: readonly (readonly T[])[]): T[] {
  const map = new Map<string, T>()
  for (const group of groups) for (const item of group) map.set(item.id, item)
  return [...map.values()]
}

export function createManagerData(getSession: () => MountedSession, onError: (cause: unknown) => void) {
  const [projects, setProjects] = createSignal<readonly Project[]>([])
  const [sessions, setSessions] = createSignal<readonly SessionInfo[]>([])
  const [permissions, setPermissions] = createSignal<readonly PermissionRequest[]>([])
  const [forms, setForms] = createSignal<readonly FormInfo[]>([])
  const [agents, setAgents] = createSignal<readonly AgentInfo[]>([])
  const [models, setModels] = createSignal<readonly ModelInfo[]>([])
  const [catalogDirectory, setCatalogDirectory] = createSignal<string | null>(null)
  const [loading, setLoading] = createSignal(false)
  const [pendingLoading, setPendingLoading] = createSignal(false)
  const [sessionsComplete, setSessionsComplete] = createSignal(false)
  const [error, setError] = createSignal<string | null>(null)
  const [revision, setRevision] = createSignal(0)

  const server = (): ServerRef => getSession().server

  let loadGeneration = 0
  let pendingGeneration = 0

  /** A server ref stays current while it is the same connection, not merely the same id. */
  const isCurrent = (ref: ServerRef): boolean => {
    const now = server()
    return now.id === ref.id && now.data === ref.data
  }

  const PAGE_SIZE = 200
  const MAX_PAGES = 50

  /**
   * Walks every page of sessions. Cleanup may only trust the result when `complete` is true, so
   * a session older than the first page never loses its task link.
   */
  const listAllSessions = async (
    current: ServerRef,
  ): Promise<{ items: SessionInfo[]; complete: boolean }> => {
    const items: SessionInfo[] = []
    const seen = new Set<string>()
    let cursor: string | undefined
    let complete = false
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const response = await current.client.session.list({
        limit: PAGE_SIZE,
        order: "desc",
        cursor,
      })
      if (!isCurrent(current)) return { items, complete: false }
      const list = response.data ?? []
      for (const info of list) {
        if (seen.has(info.id)) continue
        seen.add(info.id)
        items.push(info)
      }
      const next = response.cursor?.next ?? undefined
      if (!next || next === cursor || list.length === 0) {
        complete = true
        break
      }
      cursor = next
    }
    return { items, complete }
  }

  const loadPending = async (): Promise<void> => {
    const current = server()
    const generation = ++pendingGeneration
    setPendingLoading(true)
    // Always build the full pending set: the global list plus every directory we know about.
    const dirs = uniqueDirectories(sessions(), [getSession().directory])
    try {
      const permissionCalls = [
        current.client.permission.request.list(),
        ...dirs.map((directory) => current.client.permission.request.list({ location: { directory } })),
      ]
      const formCalls = [
        current.client.form.list(),
        ...dirs.map((directory) => current.client.form.list({ location: { directory } })),
      ]
      const settled = await Promise.allSettled([...permissionCalls, ...formCalls])
      if (generation !== pendingGeneration || !isCurrent(current)) return
      const permissionGroups: (readonly PermissionRequest[])[] = []
      const formGroups: (readonly FormInfo[])[] = []
      const globalPermission = settled[0]
      const globalForm = settled[permissionCalls.length]
      let permissionBlocked = false
      let formBlocked = false

      if (globalPermission?.status === "fulfilled") {
        const value = globalPermission.value as { data?: readonly PermissionRequest[] }
        permissionGroups.push(value.data ?? [])
        settled.slice(1, permissionCalls.length).forEach((result) => {
          if (result.status !== "fulfilled") return
          const value = result.value as { data?: readonly PermissionRequest[] }
          permissionGroups.push(value.data ?? [])
        })
        setPermissions(dedupe(permissionGroups))
      } else {
        // Keep the previous queue rather than replacing it with an empty one.
        permissionBlocked = true
        onError(globalPermission?.reason)
      }

      if (globalForm?.status === "fulfilled") {
        const value = globalForm.value as { data?: readonly FormInfo[] }
        formGroups.push(value.data ?? [])
        settled.slice(permissionCalls.length + 1).forEach((result) => {
          if (result.status !== "fulfilled") return
          const value = result.value as { data?: readonly FormInfo[] }
          formGroups.push(value.data ?? [])
        })
        setForms(dedupe(formGroups))
      } else {
        formBlocked = true
        onError(globalForm?.reason)
      }

      if (!permissionBlocked && !formBlocked) setRevision((value) => value + 1)
    } catch (cause) {
      if (generation === pendingGeneration && isCurrent(current)) onError(cause)
    } finally {
      if (generation === pendingGeneration && isCurrent(current)) setPendingLoading(false)
    }
  }

  const load = async (full = false): Promise<void> => {
    const current = server()
    const generation = ++loadGeneration
    setLoading(true)
    try {
      const [projectList, result] = await Promise.all([
        current.client.project.list(),
        listAllSessions(current),
      ])
      if (generation !== loadGeneration || !isCurrent(current)) return
      setProjects(projectList ?? [])
      if (result.items.length > 0 || result.complete) {
        setSessions(result.items)
        for (const info of result.items) current.data.session.remember(info)
      }
      setSessionsComplete(result.complete)
      setError(null)
      setRevision((value) => value + 1)
      if (full) void loadPending()
    } catch (cause) {
      if (generation !== loadGeneration || !isCurrent(current)) return
      setSessionsComplete(false)
      setError(human(cause))
    } finally {
      if (generation === loadGeneration && isCurrent(current)) setLoading(false)
    }
  }

  const loadCatalog = async (directory: string): Promise<void> => {
    if (!directory) return
    const current = server()
    try {
      await Promise.all([
        current.data.location.agent.sync({ directory }),
        current.data.location.model.sync({ directory }),
      ])
      if (!isCurrent(current)) return
      setAgents(current.data.location.agent.list({ directory }) ?? current.data.location.agent.list() ?? [])
      setModels(current.data.location.model.list({ directory }) ?? current.data.location.model.list() ?? [])
      setCatalogDirectory(directory)
    } catch (cause) {
      onError(cause)
    }
  }

  const liveStatus = (id: string): "idle" | "running" | undefined => {
    try {
      return server().data.session.status(id)
    } catch {
      return undefined
    }
  }

  const cost = (info: SessionInfo): number => {
    try {
      const value = server().data.session.cost(info.id)
      if (typeof value === "number" && Number.isFinite(value)) return value
    } catch {
      // fall through to the session's own cost
    }
    return typeof info.cost === "number" && Number.isFinite(info.cost) ? info.cost : 0
  }

  const remember = (info: SessionInfo): void => {
    try {
      server().data.session.remember(info)
    } catch {
      // remember is best-effort; the next refresh recovers it
    }
  }

  const addSession = (info: SessionInfo): void => {
    remember(info)
    setSessions((current) =>
      current.some((item) => item.id === info.id)
        ? current.map((item) => (item.id === info.id ? info : item))
        : [info, ...current],
    )
    setRevision((value) => value + 1)
  }

  createKeyed(
    // Key on the whole connection: a reauthorized server keeps its id but gets a new `data`,
    // and the old event subscriptions must be replaced.
    server,
    (current) => {
      let refreshTimer: number | undefined
      let pendingTimer: number | undefined
      let disposed = false

      const schedule = (withPending: boolean) => {
        if (refreshTimer) clearTimeout(refreshTimer)
        refreshTimer = window.setTimeout(() => {
          if (!disposed) void load(false)
        }, 220)
        if (!withPending) return
        if (pendingTimer) clearTimeout(pendingTimer)
        pendingTimer = window.setTimeout(() => {
          if (!disposed) void loadPending()
        }, 280)
      }

      const offs = EVENTS.map((type) =>
        current.data.on(type, () =>
          schedule(type.startsWith("permission") || type.startsWith("form")),
        ),
      )
      const interval = window.setInterval(() => {
        if (disposed) return
        void load(false)
      }, 25_000)

      onCleanup(() => {
        disposed = true
        if (refreshTimer) clearTimeout(refreshTimer)
        if (pendingTimer) clearTimeout(pendingTimer)
        clearInterval(interval)
        for (const off of offs) off()
      })

      void load(true)
    },
  )

  return {
    projects,
    sessions,
    permissions,
    forms,
    agents,
    models,
    catalogDirectory,
    loading,
    pendingLoading,
    sessionsComplete,
    error,
    revision,
    server,
    load,
    loadPending,
    loadCatalog,
    liveStatus,
    cost,
    remember,
    addSession,
  }
}

export type ManagerData = ReturnType<typeof createManagerData>
