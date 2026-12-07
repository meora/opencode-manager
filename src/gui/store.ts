import type { Mutable, Persisted } from "@opencode/plugin/gui"
import type { ManagerState, Task } from "./definition.js"

export type { Task, TaskPriority, TaskStatus } from "./definition.js"

export type CreateTaskInput = {
  readonly projectID: string
  readonly title: string
  readonly status?: Task["status"]
  readonly priority?: Task["priority"]
  readonly sessionIDs?: readonly string[]
  /** Project name used to build the key prefix. */
  readonly prefix?: string
}

export type TaskPatch = Partial<Pick<Task, "title" | "status" | "priority" | "description">>

let sequence = 0

function newID(): string {
  sequence = (sequence + 1) % 1_000_000
  return `tsk_${Date.now().toString(36)}_${sequence.toString(36)}`
}

function newCommentID(): string {
  sequence = (sequence + 1) % 1_000_000
  return `cmt_${Date.now().toString(36)}_${sequence.toString(36)}`
}

/** A short uppercase prefix for generated task keys. */
export function projectPrefix(name: string): string {
  const words = name
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return "TSK"
  const prefix = words[0]!.slice(0, 3).toUpperCase()
  return /^[A-Z0-9]+$/.test(prefix) ? prefix : "TSK"
}

export function nextKey(tasks: readonly Task[], projectID: string, prefix: string): string {
  let max = 0
  for (const task of tasks) {
    if (task.projectID !== projectID) continue
    const match = /(\d+)$/.exec(task.key)
    if (match) max = Math.max(max, Number(match[1]))
  }
  return `${prefix}-${max + 1}`
}

function insert(draft: Mutable<ManagerState>, input: CreateTaskInput): Mutable<Task> {
  const now = Date.now()
  const key = nextKey(
    draft.tasks as readonly Task[],
    input.projectID,
    projectPrefix(input.prefix ?? ""),
  )
  const task: Mutable<Task> = {
    id: newID(),
    projectID: input.projectID,
    key,
    title: input.title.trim() || key,
    status: input.status ?? "backlog",
    priority: input.priority ?? "med",
    sessionIDs: [...(input.sessionIDs ?? [])],
    comments: [],
    createdAt: now,
    updatedAt: now,
  }
  draft.tasks.push(task)
  return task
}

export function createTaskStore(store: Persisted<ManagerState, ManagerState>) {
  const all = (): readonly Task[] => store.value.tasks

  const create = (input: CreateTaskInput): Task => {
    let created: Task | undefined
    store.update((draft) => {
      created = insert(draft, input)
    })
    return created!
  }

  const update = (id: string, patch: TaskPatch): void => {
    store.update((draft) => {
      const task = draft.tasks.find((item) => item.id === id)
      if (!task) return
      if (patch.title !== undefined) task.title = patch.title.trim() || task.title
      if (patch.status !== undefined) task.status = patch.status
      if (patch.priority !== undefined) task.priority = patch.priority
      if (patch.description !== undefined) task.description = patch.description.trim() || undefined
      task.updatedAt = Date.now()
    })
  }

  const addComment = (taskID: string, body: string): void => {
    const text = body.trim()
    if (!text) return
    store.update((draft) => {
      const task = draft.tasks.find((item) => item.id === taskID)
      if (!task) return
      const now = Date.now()
      task.comments = [...(task.comments ?? []), { id: newCommentID(), body: text, createdAt: now }]
      task.updatedAt = now
    })
  }

  const removeComment = (taskID: string, commentID: string): void => {
    store.update((draft) => {
      const task = draft.tasks.find((item) => item.id === taskID)
      if (!task) return
      const next = (task.comments ?? []).filter((comment) => comment.id !== commentID)
      if (next.length === (task.comments ?? []).length) return
      task.comments = next
      task.updatedAt = Date.now()
    })
  }

  const remove = (id: string): void => {
    store.update((draft) => {
      draft.tasks = draft.tasks.filter((task) => task.id !== id)
      draft.pinned = draft.pinned.filter((pinned) => pinned !== id)
    })
  }

  /** Attaches a session to a task, detaching it from every other task first. */
  const assign = (taskID: string, sessionID: string): void => {
    store.update((draft) => {
      for (const task of draft.tasks) {
        const index = task.sessionIDs.indexOf(sessionID)
        if (index >= 0) task.sessionIDs.splice(index, 1)
      }
      const target = draft.tasks.find((task) => task.id === taskID)
      if (!target) return
      if (!target.sessionIDs.includes(sessionID)) target.sessionIDs.push(sessionID)
      target.updatedAt = Date.now()
    })
  }

  const detach = (taskID: string, sessionID: string): void => {
    store.update((draft) => {
      const task = draft.tasks.find((item) => item.id === taskID)
      if (!task) return
      task.sessionIDs = task.sessionIDs.filter((id) => id !== sessionID)
      task.updatedAt = Date.now()
    })
  }

  /** Drops references to sessions that no longer exist or are archived. */
  const cleanup = (valid: ReadonlySet<string>): void => {
    const needs = store.value.tasks.some((task) => task.sessionIDs.some((id) => !valid.has(id)))
    const staleKept = store.value.kept.some((id) => !valid.has(id))
    const staleFavorites = store.value.favorites.some((id) => !valid.has(id))
    if (!needs && !staleKept && !staleFavorites) return
    store.update((draft) => {
      for (const task of draft.tasks) {
        const next = task.sessionIDs.filter((id) => valid.has(id))
        if (next.length !== task.sessionIDs.length) task.sessionIDs = next
      }
      draft.kept = draft.kept.filter((id) => valid.has(id))
      draft.favorites = draft.favorites.filter((id) => valid.has(id))
    })
  }

  const kept = (): readonly string[] => store.value.kept
  const isKept = (id: string): boolean => store.value.kept.includes(id)

  /** Brings an auto-hidden session back and exempts it from auto-hide from now on. */
  const restore = (id: string): void => {
    if (store.value.kept.includes(id)) return
    store.update((draft) => {
      draft.kept.push(id)
    })
  }

  const autoHideDays = (): number => store.value.autoHideDays
  const setAutoHideDays = (days: number): void => {
    store.update((draft) => {
      draft.autoHideDays = Math.max(0, Math.round(days))
    })
  }

  const favorites = (): readonly string[] => store.value.favorites
  const isFavorite = (id: string): boolean => store.value.favorites.includes(id)

  const toggleFavorite = (id: string): void => {
    store.update((draft) => {
      draft.favorites = draft.favorites.includes(id)
        ? draft.favorites.filter((item) => item !== id)
        : [...draft.favorites, id]
    })
  }

  const forProject = (projectID: string): readonly Task[] =>
    store.value.tasks.filter((task) => task.projectID === projectID)

  const forSession = (sessionID: string): Task | undefined =>
    store.value.tasks.find((task) => task.sessionIDs.includes(sessionID))

  const pinned = (): readonly string[] => store.value.pinned

  const togglePin = (id: string): void => {
    store.update((draft) => {
      draft.pinned = draft.pinned.includes(id)
        ? draft.pinned.filter((item) => item !== id)
        : [...draft.pinned, id]
    })
  }

  return {
    all,
    create,
    update,
    remove,
    addComment,
    removeComment,
    assign,
    detach,
    cleanup,
    forProject,
    forSession,
    pinned,
    togglePin,
    kept,
    isKept,
    restore,
    autoHideDays,
    setAutoHideDays,
    favorites,
    isFavorite,
    toggleFavorite,
  }
}

export type TaskStore = ReturnType<typeof createTaskStore>
