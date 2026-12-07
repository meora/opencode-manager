import type { FormInfo, ModelRef, PermissionRequest, SessionInfo } from "@opencode/client/promise"
import { usePlugin, type MountedSession } from "@opencode/plugin/gui"
import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js"
import type { definition, Task, TaskPriority, TaskStatus } from "./definition.js"
import { createManagerData } from "./data.js"
import { buildSubagentIndex, EMPTY_SUBAGENT_STATS, type RunningSubagent, type SubagentStats } from "./subagents.js"
import { createTaskStore, type TaskPatch } from "./store.js"
import { sumTokens, type TokenTotals } from "./tokens.js"
import {
  basename,
  deriveStatus,
  filterLabel,
  firstLine,
  humanError,
  money,
  projectName,
  sumCost,
  type Filter,
  type SessionRow,
  type UiStatus,
} from "./status.js"
import { Board } from "./components/Board.js"
import { Composer } from "./components/Composer.js"
import { FeedView } from "./components/FeedView.js"
import { FormSheet } from "./components/FormSheet.js"
import { ManagerSettings } from "./components/ManagerSettings.js"
import { ProjectMenu } from "./components/ProjectMenu.js"
import { SessionsView } from "./components/SessionsView.js"
import { SessionView } from "./components/SessionView.js"
import { TaskView } from "./components/TaskView.js"
import { WaitingQueue } from "./components/WaitingQueue.js"

export type PanelView = "feed" | "board" | "sessions" | "task" | "session"

export type ProjectRef = {
  readonly id: string
  readonly name: string
  readonly directory: string
}

export type WaitingItem = {
  readonly kind: "permission" | "form"
  readonly id: string
  readonly label: string
  readonly project: string
  readonly session: string
  readonly sessionID: string
  readonly permission?: PermissionRequest
  readonly form?: FormInfo
}

export type StartSessionInput = {
  readonly taskID: string | null
  readonly newTaskTitle?: string
  readonly prompt: string
  readonly agent?: string
  readonly model?: ModelRef
  readonly directory: string
  readonly delivery?: "steer" | "queue"
}

const FILTERS: readonly Filter[] = ["all", "favorites", "running", "waiting", "error", "idle", "hidden"]
const TASK_STATUSES: readonly TaskStatus[] = ["backlog", "progress", "review", "done"]
const TASK_PRIORITIES: readonly TaskPriority[] = ["high", "med", "low"]

export function createManager(props: { session: () => MountedSession }) {
  const ctx = usePlugin<typeof definition>()
  const data = createManagerData(props.session, (cause) => {
    ctx.toast.show({
      title: ctx.t("error.action"),
      description: humanError(cause),
      variant: "error",
    })
  })
  const store = createTaskStore(ctx.stores.state)

  const [view, setView] = createSignal<PanelView>("feed")
  const [projectID, setProjectID] = createSignal<string | null>(props.session().project?.id ?? null)
  const [taskID, setTaskID] = createSignal<string | null>(null)
  const [sessionID, setSessionID] = createSignal<string | null>(null)
  const [backTo, setBackTo] = createSignal<PanelView>("board")
  const [query, setQuery] = createSignal("")
  const [filter, setFilter] = createSignal<Filter>("all")
  const [busy, setBusy] = createSignal(false)
  const [collapsed, setCollapsed] = createSignal<ReadonlySet<string>>(new Set())

  const toggleCollapsed = (key: string): void => {
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const isCollapsed = (key: string): boolean => collapsed().has(key)

  /** Switches the project and forgets any drill-down that belonged to the previous one. */
  const selectProject = (id: string | null): void => {
    setProjectID(id)
    setView("board")
    setTaskID(null)
    setSessionID(null)
    setBackTo("board")
  }

  createEffect(
    on(
      () => props.session().key,
      () => {
        const current = props.session()
        const id = current.project?.id
        if (!id) return
        const changedProject = projectID() !== id
        setProjectID(id)
        // A different routed session, even inside the same project, invalidates the drill-down.
        if (changedProject || sessionID() !== current.id) {
          setView("feed")
          setTaskID(null)
          setSessionID(null)
          setBackTo("feed")
        }
      },
    ),
  )

  const activeProject = createMemo<ProjectRef>(() => {
    const id = projectID()
    const found = data.projects().find((project) => project.id === id)
    if (found) return { id: found.id, name: projectName(found, ctx.t), directory: found.canonical }
    const session = props.session()
    return {
      id: id ?? session.project?.id ?? "unknown",
      name:
        (session.project?.name && projectName(session.project, ctx.t)) ||
        basename(session.directory) ||
        ctx.t("project.unknown"),
      directory: session.directory,
    }
  })

  const projectOptions = createMemo(() => {
    const active = activeProject()
    const options = data
      .projects()
      .filter((project) => project.canonical !== "/")
      .map((project) => ({
        id: project.id,
        name: projectName(project, ctx.t),
        active: project.time?.active ?? 0,
      }))
      .sort((left, right) => right.active - left.active)
    if (!options.some((option) => option.id === active.id)) {
      options.unshift({ id: active.id, name: active.name, active: 0 })
    }
    return options
  })

  const projectLabel = (id: string): string => {
    const found = data.projects().find((project) => project.id === id)
    return found ? projectName(found, ctx.t) : ctx.t("project.unknown")
  }

  const sessionIndex = createMemo(() => {
    const map = new Map<string, SessionInfo>()
    for (const info of data.sessions()) map.set(info.id, info)
    return map
  })

  const pendingBySession = createMemo(() => {
    const map = new Map<string, { permissions: PermissionRequest[]; forms: FormInfo[] }>()
    for (const request of data.permissions()) {
      const entry = map.get(request.sessionID) ?? { permissions: [], forms: [] }
      entry.permissions.push(request)
      map.set(request.sessionID, entry)
    }
    for (const form of data.forms()) {
      const entry = map.get(form.sessionID) ?? { permissions: [], forms: [] }
      entry.forms.push(form)
      map.set(form.sessionID, entry)
    }
    return map
  })

  /**
   * One tree walk per session-list/status change, shared by every card. `revision` covers
   * status-only events that leave the list untouched (session.status, session.execution.*).
   */
  const subagentIndex = createMemo<Map<string, SubagentStats>>(() => {
    data.revision()
    return buildSubagentIndex(data.sessions(), data.liveStatus)
  })

  /**
   * `background` is only populated for the routed session, so it is a near-real-time top-up for
   * that one session and never replaces the tree walk. `revision` re-reads it on status events.
   */
  const backgroundSubagents = createMemo(() => {
    data.revision()
    const current = props.session()
    return {
      id: current.id,
      subagents: (current.background ?? []).filter((task) => task.type === "subagent"),
    }
  })

  /** Builds one row from the shared trees; used by both the feed and the project views. */
  const makeRow = (info: SessionInfo): SessionRow => {
    const entry = pendingBySession().get(info.id)
    const waiting = !!entry && (entry.permissions.length > 0 || entry.forms.length > 0)
    const live = data.liveStatus(info.id)
    const subagents = subagentIndex().get(info.id) ?? EMPTY_SUBAGENT_STATS
    const runningAgents: RunningSubagent[] = [...subagents.running]
    // The routed session can learn about a very fresh subagent before its child session
    // lands in the list; merge it in without double counting the same agent twice.
    const background = backgroundSubagents()
    if (background.id === info.id) {
      for (const task of background.subagents) {
        const title = task.label?.trim() || task.agent || task.id
        if (
          runningAgents.some(
            (agent) => agent.id === task.id || (agent.title === title && agent.agent === task.agent),
          )
        )
          continue
        runningAgents.push({ id: task.id, title, agent: task.agent })
      }
    }
    const runningSubagents = runningAgents.length
    return {
      info,
      live,
      waiting,
      status: deriveStatus(info, live, waiting, runningSubagents),
      cost: data.cost(info),
      runningSubagents,
      totalSubagents: Math.max(subagents.totalSubagents, runningSubagents),
      runningAgents,
      tokens: subagents.tokens,
    }
  }

  /**
   * Every root session on the server, archived included, newest activity first. This is the
   * cross-project feed; the project views filter it down afterwards.
   */
  const feedRows = createMemo<SessionRow[]>(() => {
    data.revision()
    return data
      .sessions()
      .filter((info) => !info.parentID)
      .map(makeRow)
      .sort(
        (left, right) =>
          (right.info.time.updated ?? right.info.time.created ?? 0) -
          (left.info.time.updated ?? left.info.time.created ?? 0),
      )
  })

  const rows = createMemo<SessionRow[]>(() => {
    const project = activeProject()
    return feedRows().filter((row) => row.info.projectID === project.id && !row.info.time.archived)
  })

  const rowIndex = createMemo(() => {
    const map = new Map<string, SessionRow>()
    for (const row of rows()) map.set(row.info.id, row)
    return map
  })

  const feedRowIndex = createMemo(() => {
    const map = new Map<string, SessionRow>()
    for (const row of feedRows()) map.set(row.info.id, row)
    return map
  })

  const allTasks = (): readonly Task[] => store.all()
  const projectTasks = createMemo(() => store.forProject(activeProject().id))

  const taskRows = (task: Task): SessionRow[] =>
    task.sessionIDs.map((id) => rowIndex().get(id)).filter((row): row is SessionRow => !!row)

  const taskCost = (task: Task): number => sumCost(taskRows(task))
  const taskTokens = (task: Task): TokenTotals => sumTokens(taskRows(task).map((row) => row.tokens))

  const assignedIDs = createMemo(() => {
    const set = new Set<string>()
    for (const task of projectTasks()) for (const id of task.sessionIDs) set.add(id)
    return set
  })

  const unassignedRows = createMemo(() => rows().filter((row) => !assignedIDs().has(row.info.id)))

  /**
   * Auto-hidden: unassigned, idle, untouched for `autoHideDays`. The rule is derived, so a
   * session comes back by itself on any new activity or once it waits for an answer.
   */
  const hiddenIDs = createMemo(() => {
    const days = store.autoHideDays()
    const set = new Set<string>()
    if (!Number.isFinite(days) || days <= 0) return set
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000
    for (const row of feedRows()) {
      if (row.status !== "idle") continue
      if (store.forSession(row.info.id)) continue
      if (store.isFavorite(row.info.id)) continue
      if (store.isKept(row.info.id)) continue
      const updated = row.info.time.updated ?? row.info.time.created ?? 0
      if (updated > 0 && updated <= cutoff) set.add(row.info.id)
    }
    return set
  })

  const hiddenCount = createMemo(() => {
    const set = hiddenIDs()
    if (view() === "feed") return set.size
    return rows().reduce((total, row) => total + (set.has(row.info.id) ? 1 : 0), 0)
  })

  const isHidden = (id: string): boolean => hiddenIDs().has(id)

  const rowMatches = (row: SessionRow): boolean => {
    const taskKey = store.forSession(row.info.id)?.key ?? ""
    const text =
      `${row.info.title ?? ""} ${row.info.id} ${row.info.agent ?? ""} ${row.info.model?.id ?? ""} ` +
      `${projectLabel(row.info.projectID)} ${taskKey}`.toLowerCase()
    const needle = query().trim().toLowerCase()
    if (needle && !text.includes(needle)) return false
    const state = filter()
    const hidden = hiddenIDs().has(row.info.id)
    if (state === "favorites") return store.isFavorite(row.info.id)
    if (state === "hidden") return hidden
    if (hidden) return false
    return state === "all" || row.status === state
  }

  const visibleRows = createMemo(() => rows().filter(rowMatches))
  const visibleFeedRows = createMemo(() => feedRows().filter(rowMatches))
  const visibleUnassignedRows = createMemo(() => visibleRows().filter((row) => !assignedIDs().has(row.info.id)))

  const visibleTasks = createMemo(() => {
    const needle = query().trim().toLowerCase()
    const state = filter()
    return projectTasks().filter((task) => {
      const text =
        `${task.key} ${task.title} ${task.description ?? ""} ` +
        `${(task.comments ?? []).map((comment) => comment.body).join(" ")}`.toLowerCase()
      if (needle && !text.includes(needle)) return false
      if (state === "all") return true
      if (state === "favorites") return taskRows(task).some((row) => store.isFavorite(row.info.id))
      // Hidden sessions are unassigned by definition, so no task can match them.
      if (state === "hidden") return false
      return taskRows(task).some((row) => row.status === state)
    })
  })

  const tasksByStatus = (status: TaskStatus): readonly Task[] =>
    visibleTasks().filter((task) => task.status === status)

  const stats = createMemo(() => {
    const list = view() === "feed" ? feedRows() : rows()
    return {
      running: list.filter((row) => row.status === "running").length,
      waiting: list.filter((row) => row.status === "waiting").length,
      subagents: list.reduce((total, row) => total + row.runningSubagents, 0),
      cost: sumCost(list),
    }
  })

  const waiting = createMemo<WaitingItem[]>(() => {
    const index = sessionIndex()
    const projects = data.projects()
    const origin = (id: string) => {
      const info = index.get(id)
      const project = info ? projects.find((item) => item.id === info.projectID) : undefined
      return {
        project: project ? projectName(project, ctx.t) : activeProject().name,
        session: info?.title || info?.id || id,
      }
    }
    const items: WaitingItem[] = []
    for (const request of data.permissions()) {
      items.push({
        kind: "permission",
        id: request.id,
        label: request.resources.length > 0 ? `${request.action} · ${request.resources.slice(0, 2).join(", ")}` : request.action,
        permission: request,
        sessionID: request.sessionID,
        ...origin(request.sessionID),
      })
    }
    for (const form of data.forms()) {
      items.push({
        kind: "form",
        id: form.id,
        label: form.title,
        form,
        sessionID: form.sessionID,
        ...origin(form.sessionID),
      })
    }
    return items
  })

  const waitingFor = (id: string): WaitingItem[] => waiting().filter((item) => item.sessionID === id)

  /** One badge count per session, no matter how many questions it is waiting on. */
  const waitingSessionCount = createMemo(() => new Set(waiting().map((item) => item.sessionID)).size)

  const selectedTask = createMemo(() => projectTasks().find((task) => task.id === taskID()))
  const selectedRow = createMemo(() => {
    const id = sessionID()
    if (!id) return undefined
    // Archived sessions live in the feed but not in the project's active rows.
    return rowIndex().get(id) ?? feedRowIndex().get(id)
  })

  const fixedTaskID = createMemo(() => (view() === "task" ? taskID() : null))

  const taskForSession = (id: string): Task | undefined => store.forSession(id)
  const taskKeyForSession = (id: string): string | undefined => store.forSession(id)?.key

  createEffect(
    on(
      () => activeProject().directory,
      (directory) => {
        if (directory) void data.loadCatalog(directory)
      },
    ),
  )

  createEffect(() => {
    data.revision()
    if (data.loading()) return
    // Only a complete paged walk may decide that a session id is gone.
    if (!data.sessionsComplete()) return
    const list = data.sessions()
    if (list.length === 0) return
    const valid = new Set(list.filter((info) => !info.time.archived).map((info) => info.id))
    store.cleanup(valid)
  })

  createEffect(() => {
    if (view() === "task" && taskID() && !allTasks().some((task) => task.id === taskID())) {
      setView("board")
      setTaskID(null)
    }
    if (view() === "session" && sessionID() && !data.loading() && !feedRowIndex().has(sessionID()!)) {
      setView(backTo())
      setSessionID(null)
    }
  })

  const fail = (cause: unknown): void => {
    ctx.toast.show({
      title: ctx.t("toast.error"),
      description: humanError(cause),
      variant: "error",
    })
  }

  const done = (key: string): void => {
    ctx.toast.show({ title: ctx.t(key), variant: "success" })
  }

  /** Brings an auto-hidden session back and exempts it from auto-hide from now on. */
  const restoreHidden = (id: string): void => {
    store.restore(id)
    done("toast.restored")
  }

  const setAutoHideDays = (days: number): void => {
    store.setAutoHideDays(days)
    done("toast.settingsSaved")
  }

  const openSettings = (): void => {
    ctx.dialogs.open((dialog) => (
      <ManagerSettings
        days={store.autoHideDays()}
        onSave={(days) => {
          setAutoHideDays(days)
          dialog.close()
        }}
        onClose={dialog.close}
      />
    ))
  }

  const openTask = (id: string): void => {
    const task = allTasks().find((item) => item.id === id)
    if (task && task.projectID !== activeProject().id) selectProject(task.projectID)
    setTaskID(id)
    setSessionID(null)
    setView("task")
  }

  const openSession = (id: string, from: PanelView): void => {
    const info = sessionIndex().get(id)
    if (info && info.projectID !== activeProject().id) selectProject(info.projectID)
    setSessionID(id)
    setBackTo(from)
    setView("session")
  }

  const back = (): void => {
    if (view() === "session") {
      setView(backTo())
      setSessionID(null)
      return
    }
    if (view() === "task") {
      setView("board")
      setTaskID(null)
    }
  }

  const goFeed = (): void => {
    setView("feed")
    setTaskID(null)
    setSessionID(null)
  }

  const goBoard = (): void => {
    setView("board")
    setTaskID(null)
    setSessionID(null)
  }

  const goSessions = (): void => {
    setView("sessions")
    setTaskID(null)
    setSessionID(null)
  }

  /** Jump straight to the board of the project a feed row belongs to. */
  const openProjectBoard = (id: string): void => {
    selectProject(id)
    setSessionID(null)
    setTaskID(null)
    setView("board")
  }

  /** Which top-level tab owns the current drill-down. */
  const activeTab = createMemo<"feed" | "board" | "sessions">(() => {
    const current = view()
    if (current === "feed") return "feed"
    if (current === "sessions") return "sessions"
    if (current === "session") {
      const from = backTo()
      if (from === "feed") return "feed"
      if (from === "sessions") return "sessions"
    }
    return "board"
  })

  const createTask = (input: { title: string; status?: TaskStatus; priority?: TaskPriority }): Task => {
    const task = store.create({
      projectID: activeProject().id,
      title: input.title,
      status: input.status,
      priority: input.priority,
      prefix: activeProject().name,
    })
    done("toast.taskCreated")
    return task
  }

  const updateTask = (id: string, patch: TaskPatch, notify = true): void => {
    store.update(id, patch)
    if (notify) done("toast.taskUpdated")
  }

  const deleteTask = async (id: string): Promise<void> => {
    const confirmed = await ctx.dialogs.confirm({
      title: ctx.t("task.deleteTitle"),
      description: ctx.t("task.deleteDescription"),
      confirm: ctx.t("action.delete"),
      danger: true,
    })
    if (!confirmed) return
    store.remove(id)
    done("toast.taskDeleted")
    if (taskID() === id) goBoard()
  }

  const newTask = async (): Promise<void> => {
    const title = await ctx.dialogs.prompt({
      title: ctx.t("action.newTask"),
      placeholder: ctx.t("task.titlePlaceholder"),
      submit: ctx.t("action.save"),
    })
    if (!title) return
    const task = createTask({ title })
    goBoard()
    openTask(task.id)
  }

  const attach = (id: string, session: string): void => {
    store.assign(id, session)
    done("toast.taskUpdated")
  }

  const detach = (id: string, session: string): void => {
    store.detach(id, session)
    done("toast.taskUpdated")
  }

  const taskFromSession = (row: SessionRow): void => {
    const task = store.create({
      projectID: activeProject().id,
      title: row.info.title || ctx.t("unassigned.title"),
      status: "progress",
      priority: "med",
      sessionIDs: [row.info.id],
      prefix: activeProject().name,
    })
    done("toast.taskCreated")
    openTask(task.id)
  }

  const defaultAgent = (): string | undefined =>
    data
      .agents()
      .find((agent) => !agent.hidden && agent.mode !== "subagent")
      ?.id

  const defaultModel = (agentID?: string): ModelRef | undefined => {
    const agent = data.agents().find((item) => item.id === agentID)
    if (agent?.model) return agent.model
    const model = data.models().find((item) => item.enabled && (item.type === "chat" || !item.type))
    return model ? { id: model.id, providerID: model.providerID } : undefined
  }

  const startSession = async (
    input: StartSessionInput,
  ): Promise<{ task: Task; session: SessionInfo; promptSent: boolean } | undefined> => {
    const prompt = input.prompt.trim()
    if (!prompt) return undefined
    const client = data.server().client
    setBusy(true)
    let task: Task | undefined
    let createdTask = false
    let previousStatus: TaskStatus | undefined
    try {
      task = input.taskID ? allTasks().find((item) => item.id === input.taskID) : undefined
      if (input.taskID && !task) throw new Error(ctx.t("task.notFound"))
      // A fixed task always wins: never create a session for project B and attach it to a task
      // from project A.
      const found = task ? data.projects().find((item) => item.id === task!.projectID) : undefined
      const targetProjectID = task ? task.projectID : activeProject().id
      const targetProjectName = found ? projectName(found, ctx.t) : activeProject().name
      const directory = task
        ? found?.canonical || activeProject().directory
        : input.directory || activeProject().directory
      if (!directory) throw new Error(ctx.t("project.unknown"))
      const title = input.newTaskTitle?.trim() || task?.title || firstLine(prompt)
      if (!task) {
        task = store.create({
          projectID: targetProjectID,
          title,
          status: "progress",
          priority: "med",
          prefix: targetProjectName,
        })
        createdTask = true
      } else if (task.status === "backlog") {
        previousStatus = task.status
        store.update(task.id, { status: "progress" })
      }
      const info = await client.session.create({
        title,
        agent: input.agent,
        model: input.model,
        location: { directory },
      })
      data.addSession(info)
      store.assign(task.id, info.id)
      void data.load(false)
      try {
        await client.session.prompt({
          sessionID: info.id,
          text: prompt,
          delivery: input.delivery ?? "queue",
        })
      } catch (cause) {
        // The session exists, but the prompt never reached it. Report the failure and let
        // the composer keep the text instead of pretending the send succeeded.
        fail(cause)
        return { task, session: info, promptSent: false }
      }
      done("toast.sessionCreated")
      return { task, session: info, promptSent: true }
    } catch (cause) {
      if (task && createdTask && task.sessionIDs.length === 0) store.remove(task.id)
      else if (task && previousStatus) store.update(task.id, { status: previousStatus })
      fail(cause)
      return undefined
    } finally {
      setBusy(false)
    }
  }

  const quickNewSession = async (targetTaskID: string): Promise<void> => {
    const prompt = await ctx.dialogs.prompt({
      title: ctx.t("action.newSession"),
      placeholder: ctx.t("composer.prompt"),
      submit: ctx.t("action.start"),
    })
    if (!prompt) return
    const agent = defaultAgent()
    const result = await startSession({
      taskID: targetTaskID,
      prompt,
      agent,
      model: defaultModel(agent),
      directory: activeProject().directory,
    })
    if (result?.promptSent) openSession(result.session.id, "task")
  }

  const reply = async (id: string, text: string, delivery: "steer" | "queue"): Promise<boolean> => {
    if (!text.trim()) return false
    setBusy(true)
    try {
      await data.server().client.session.prompt({ sessionID: id, text, delivery })
      done("toast.replySent")
      void data.load(false)
      return true
    } catch (cause) {
      fail(cause)
      return false
    } finally {
      setBusy(false)
    }
  }

  const openTabByID = (id: string): void => {
    ctx.tabs.open({ server: data.server().id, id }, { focus: true })
  }

  const openTab = (row: SessionRow): void => {
    openTabByID(row.info.id)
  }

  const interrupt = async (row: SessionRow): Promise<void> => {
    setBusy(true)
    try {
      await data.server().client.session.interrupt({ sessionID: row.info.id })
      done("toast.stopped")
      void data.load(false)
    } catch (cause) {
      fail(cause)
    } finally {
      setBusy(false)
    }
  }

  const fork = async (row: SessionRow): Promise<void> => {
    setBusy(true)
    try {
      const info = await data.server().client.session.fork({ sessionID: row.info.id })
      data.addSession(info)
      const task = store.forSession(row.info.id)
      if (task) store.assign(task.id, info.id)
      done("toast.forked")
      void data.load(false)
    } catch (cause) {
      fail(cause)
    } finally {
      setBusy(false)
    }
  }

  const archive = async (row: SessionRow): Promise<void> => {
    const confirmed = await ctx.dialogs.confirm({
      title: ctx.t("session.archiveTitle"),
      description: ctx.t("session.archiveDescription"),
      confirm: ctx.t("action.archive"),
      danger: true,
    })
    if (!confirmed) return
    setBusy(true)
    try {
      await data.server().client.session.update({ sessionID: row.info.id, archived: true })
      done("toast.archived")
      if (sessionID() === row.info.id) back()
      void data.load(false)
    } catch (cause) {
      fail(cause)
    } finally {
      setBusy(false)
    }
  }

  const compact = async (row: SessionRow): Promise<void> => {
    setBusy(true)
    try {
      await data.server().client.session.compact({ sessionID: row.info.id })
      done("toast.compacted")
      void data.load(false)
    } catch (cause) {
      fail(cause)
    } finally {
      setBusy(false)
    }
  }

  const replyPermission = async (
    request: PermissionRequest,
    decision: "once" | "always" | "reject",
  ): Promise<void> => {
    setBusy(true)
    try {
      await data.server().client.permission.reply({
        sessionID: request.sessionID,
        requestID: request.id,
        decision,
      })
      done("toast.permission")
      void data.loadPending()
    } catch (cause) {
      fail(cause)
    } finally {
      setBusy(false)
    }
  }

  const cancelForm = async (form: FormInfo): Promise<void> => {
    setBusy(true)
    try {
      await data.server().client.session.form.cancel({ sessionID: form.sessionID, formID: form.id })
      done("toast.formCancelled")
      void data.loadPending()
    } catch (cause) {
      fail(cause)
    } finally {
      setBusy(false)
    }
  }

  const openForm = (form: FormInfo): void => {
    ctx.dialogs.open((dialog) => (
      <FormSheet
        form={form}
        onClose={dialog.close}
        onSubmit={async (answer) => {
          await data.server().client.session.form.reply({
            sessionID: form.sessionID,
            formID: form.id,
            answer,
          })
          done("toast.formSent")
          void data.loadPending()
          void data.load(false)
        }}
        onCancel={async () => {
          await data.server().client.session.form.cancel({ sessionID: form.sessionID, formID: form.id })
          done("toast.formCancelled")
          void data.loadPending()
        }}
      />
    ))
  }

  return {
    ctx,
    data,
    store,
    view,
    setView,
    projectID,
    selectProject,
    taskID,
    sessionID,
    backTo,
    query,
    setQuery,
    filter,
    setFilter,
    busy,
    isCollapsed,
    toggleCollapsed,
    activeProject,
    projectOptions,
    projectLabel,
    rows,
    feedRows,
    visibleRows,
    visibleFeedRows,
    visibleUnassignedRows,
    rowIndex,
    subagentIndex,
    backgroundSubagents,
    hiddenIDs,
    hiddenCount,
    isHidden,
    restoreHidden,
    autoHideDays: store.autoHideDays,
    setAutoHideDays,
    isFavorite: store.isFavorite,
    toggleFavorite: store.toggleFavorite,
    openSettings,
    projectTasks,
    allTasks,
    taskRows,
    taskCost,
    taskTokens,
    tasksByStatus,
    visibleTasks,
    unassignedRows,
    stats,
    waiting,
    waitingFor,
    waitingSessionCount,
    selectedTask,
    selectedRow,
    fixedTaskID,
    taskForSession,
    taskKeyForSession,
    openTask,
    openSession,
    back,
    goFeed,
    goBoard,
    goSessions,
    openProjectBoard,
    activeTab,
    createTask,
    updateTask,
    addComment: store.addComment,
    removeComment: store.removeComment,
    deleteTask,
    newTask,
    attach,
    detach,
    taskFromSession,
    defaultAgent,
    defaultModel,
    startSession,
    quickNewSession,
    reply,
    openTab,
    openTabByID,
    interrupt,
    fork,
    archive,
    compact,
    replyPermission,
    openForm,
    cancelForm,
    load: data.load,
    loadPending: data.loadPending,
    FILTERS,
    TASK_STATUSES,
    TASK_PRIORITIES,
  }
}

export type Manager = ReturnType<typeof createManager>

export function ManagerPanel(props: { session: MountedSession }) {
  const ctx = usePlugin<typeof definition>()
  const manager = createManager({ session: () => props.session })

  return (
    <div class="om-panel">
      <header class="om-head">
        <div class="om-head-row">
          <div class="om-brand">
            <ctx.ui.Icon name="task" size="small" />
            <span class="om-brand-title">{ctx.t("panel.title")}</span>
            <Show when={manager.data.loading() || manager.data.pendingLoading()}>
              <ctx.ui.Loader size="small" />
            </Show>
          </div>
          <div class="om-head-actions">
            <button
              class="om-btn om-btn-ghost om-btn-sm"
              title={ctx.t("action.settings")}
              aria-label={ctx.t("action.settings")}
              onClick={manager.openSettings}
            >
              <ctx.ui.Icon name="settings-gear" size="small" />
            </button>
            <button
              class="om-btn om-btn-ghost om-btn-sm"
              title={ctx.t("action.refresh")}
              aria-label={ctx.t("action.refresh")}
              onClick={() => {
                void manager.load(true)
              }}
            >
              <ctx.ui.Icon name="outline-rotate-clockwise" size="small" />
            </button>
            <button class="om-btn om-btn-primary om-btn-sm" onClick={() => void manager.newTask()}>
              <ctx.ui.Icon name="grid-plus" size="small" />
              <span>{ctx.t("action.newTask")}</span>
            </button>
          </div>
        </div>

        <div class="om-head-row om-head-meta">
          <ProjectMenu m={manager} />
          <div class="om-stats">
            <span class="om-stat">
              <span class="om-dot om-dot-running" />
              {ctx.t("stats.running")} {manager.stats().running}
            </span>
            <span class="om-stat">
              <span class="om-dot om-dot-waiting" />
              {ctx.t("stats.waiting")} {manager.stats().waiting}
            </span>
            <span class="om-stat om-muted" title={ctx.t("stats.cost")}>
              {money(manager.stats().cost)}
            </span>
            <Show when={manager.stats().subagents > 0}>
              <span
                class="om-stat om-subagents-stat"
                title={ctx.t("subagents.tooltip", { count: manager.stats().subagents })}
                aria-label={ctx.t("subagents.tooltip", { count: manager.stats().subagents })}
              >
                <span class="om-subagents-glyph" aria-hidden="true">⤷</span>
                {manager.stats().subagents}
              </span>
            </Show>
          </div>
        </div>

        <div class="om-seg" role="tablist">
          <button
            class="om-seg-item"
            classList={{ "om-seg-active": manager.activeTab() === "feed" }}
            role="tab"
            aria-selected={manager.activeTab() === "feed"}
            onClick={manager.goFeed}
          >
            <span>{ctx.t("tabs.feed")}</span>
            <Show when={manager.waitingSessionCount() > 0}>
              <span
                class="om-seg-badge"
                title={ctx.t("waiting.sessions", { count: manager.waitingSessionCount() })}
                aria-label={ctx.t("waiting.sessions", { count: manager.waitingSessionCount() })}
              >
                {manager.waitingSessionCount()}
              </span>
            </Show>
          </button>
          <button
            class="om-seg-item"
            classList={{ "om-seg-active": manager.activeTab() === "board" }}
            role="tab"
            aria-selected={manager.activeTab() === "board"}
            onClick={manager.goBoard}
          >
            {ctx.t("tabs.board")}
          </button>
          <button
            class="om-seg-item"
            classList={{ "om-seg-active": manager.activeTab() === "sessions" }}
            role="tab"
            aria-selected={manager.activeTab() === "sessions"}
            onClick={manager.goSessions}
          >
            {ctx.t("tabs.sessions")}
          </button>
        </div>

        <div class="om-toolbar">
          <div class="om-search-wrap">
            <ctx.ui.Icon name="magnifying-glass" size="small" />
            <input
              class="om-search"
              type="search"
              value={manager.query()}
              placeholder={ctx.t("search.placeholder")}
              aria-label={ctx.t("search.placeholder")}
              onInput={(event) => manager.setQuery(event.currentTarget.value)}
            />
          </div>
          <div class="om-chips">
            <For each={FILTERS}>
              {(item) => (
                <button
                  class="om-chip"
                  classList={{ "om-chip-active": manager.filter() === item }}
                  title={
                    item === "hidden"
                      ? ctx.t("filter.hiddenHint", { days: manager.autoHideDays() })
                      : undefined
                  }
                  onClick={() => manager.setFilter(item)}
                >
                  {filterLabel(ctx.t, item)}
                  <Show when={item === "hidden" && manager.hiddenCount() > 0}>
                    <span class="om-chip-count">{manager.hiddenCount()}</span>
                  </Show>
                </button>
              )}
            </For>
          </div>
        </div>
      </header>

      <Show when={manager.data.error()}>
        {(message) => (
          <div class="om-error">
            <span>{ctx.t("error.load")}</span>
            <span class="om-error-message">{message()}</span>
          </div>
        )}
      </Show>

      <div class="om-scroll">
        <Show
          when={!manager.data.loading() || manager.data.sessions().length > 0}
          fallback={
            <div class="om-empty">
              <ctx.ui.Loader size="small" />
              <span>{ctx.t("loading")}</span>
            </div>
          }
        >
          <Show when={manager.view() === "feed"}>
            <WaitingQueue m={manager} />
          </Show>
          <Show when={manager.view() === "feed"}>
            <FeedView m={manager} />
          </Show>
          <Show when={manager.view() === "board"}>
            <Board m={manager} />
          </Show>
          <Show when={manager.view() === "sessions"}>
            <SessionsView m={manager} />
          </Show>
          <Show when={manager.view() === "task"}>
            <TaskView m={manager} />
          </Show>
          <Show when={manager.view() === "session"}>
            <SessionView m={manager} />
          </Show>
        </Show>
      </div>

      <Show when={manager.view() !== "sessions" && manager.view() !== "feed"}>
        <Composer m={manager} />
      </Show>
    </div>
  )
}

export type { UiStatus }
