import type { AgentInfo, ModelInfo, ModelRef } from "@opencode/client/promise"
import { usePlugin } from "@opencode/plugin/gui"
import { createEffect, createMemo, createSignal, on, Show } from "solid-js"
import type { definition } from "../definition.js"
import type { Manager } from "../panel.js"
import { firstLine } from "../status.js"
import { Select } from "./ui.js"

function keyOf(info: ModelInfo): string {
  return `${info.providerID}/${info.id}`
}

function refKey(ref: ModelRef): string {
  return `${ref.providerID}/${ref.id}`
}

function agentOptions(agents: readonly AgentInfo[]): AgentInfo[] {
  const primary = agents.filter((agent) => !agent.hidden && agent.mode !== "subagent")
  return primary.length > 0 ? primary : agents.filter((agent) => !agent.hidden)
}

function CreateComposer(props: { m: Manager }) {
  const ctx = usePlugin<typeof definition>()
  const m = props.m
  const [taskChoice, setTaskChoice] = createSignal<string>("__new")
  const [newTitle, setNewTitle] = createSignal("")
  const [agentID, setAgentID] = createSignal("")
  const [modelKey, setModelKey] = createSignal("")
  const [variant, setVariant] = createSignal("")
  const [prompt, setPrompt] = createSignal("")

  const fixed = () => m.fixedTaskID()
  const fixedTask = () => {
    const id = fixed()
    return id ? m.projectTasks().find((task) => task.id === id) : undefined
  }

  const agents = createMemo(() => agentOptions(m.data.agents()))
  const models = createMemo(() =>
    m.data.models().filter((model) => model.enabled && (model.type === "chat" || !model.type)),
  )
  const selectedModel = createMemo(() => models().find((model) => keyOf(model) === modelKey()))

  createEffect(() => {
    const list = agents()
    if (list.some((agent) => agent.id === agentID())) return
    setAgentID(list[0]?.id ?? "")
  })

  createEffect(() => {
    const options = models()
    if (options.some((model) => keyOf(model) === modelKey())) return
    const agent = m.data.agents().find((item) => item.id === agentID())
    const preferred = agent?.model ? options.find((model) => keyOf(model) === refKey(agent.model!)) : undefined
    const next = preferred ?? options[0]
    setModelKey(next ? keyOf(next) : "")
  })

  createEffect(() => {
    const current = fixed()
    if (current) {
      if (taskChoice() !== current) setTaskChoice(current)
      return
    }
    const choice = taskChoice()
    if (choice !== "__new" && !m.projectTasks().some((task) => task.id === choice)) setTaskChoice("__new")
  })

  createEffect(() => {
    const info = selectedModel()
    if (!info || !info.variants.some((item) => item.id === variant())) setVariant("")
  })

  const chosenModel = (): ModelRef | undefined => {
    const info = selectedModel()
    if (!info) return undefined
    return { id: info.id, providerID: info.providerID, variant: variant() || undefined }
  }

  const taskOptions = createMemo(() => [
    { value: "__new", label: ctx.t("composer.newTask") },
    ...m.projectTasks().map((task) => ({ value: task.id, label: `${task.key} · ${task.title}` })),
  ])

  const start = async (): Promise<void> => {
    const text = prompt().trim()
    if (!text || m.busy()) return
    const target = fixed() ?? taskChoice()
    const isNew = target === "__new"
    const title = isNew ? newTitle().trim() || firstLine(text) : undefined
    const result = await m.startSession({
      taskID: isNew ? null : target,
      newTaskTitle: title,
      prompt: text,
      agent: agentID() || undefined,
      model: chosenModel(),
      directory: m.activeProject().directory,
      delivery: "queue",
    })
    if (!result) return
    // Keep the text unless the prompt actually reached the server.
    if (!result.promptSent) {
      if (isNew) {
        setTaskChoice(result.task.id)
        setNewTitle("")
      }
      return
    }
    setPrompt("")
    setNewTitle("")
    if (isNew) setTaskChoice(result.task.id)
  }

  return (
    <div class="om-composer">
      <div class="om-composer-fields">
        <Show
          when={!fixed()}
          fallback={
            <div class="om-field om-field-wide">
              <span>{ctx.t("composer.task")}</span>
              <div class="om-static-field">
                <Show when={fixedTask()} fallback={<span class="om-muted">—</span>}>
                  {(task) => (
                    <>
                      <span class="om-key">{task().key}</span>
                      <span class="om-ellipsis">{task().title}</span>
                    </>
                  )}
                </Show>
              </div>
            </div>
          }
        >
          <div class="om-field">
            <span>{ctx.t("composer.task")}</span>
            <Select
              label={ctx.t("composer.task")}
              options={taskOptions()}
              value={taskChoice()}
              onChange={setTaskChoice}
            />
          </div>
        </Show>

        <Show when={!fixed() && taskChoice() === "__new"}>
          <label class="om-field">
            <span>{ctx.t("composer.taskTitle")}</span>
            <input
              class="om-input"
              value={newTitle()}
              placeholder={ctx.t("composer.taskTitle")}
              aria-label={ctx.t("composer.taskTitle")}
              onInput={(event) => setNewTitle(event.currentTarget.value)}
            />
          </label>
        </Show>

        <div class="om-field">
          <span>{ctx.t("composer.agent")}</span>
          <Select
            label={ctx.t("composer.agent")}
            options={agents().map((agent) => ({ value: agent.id, label: agent.name }))}
            value={agentID() || undefined}
            placeholder={ctx.t("composer.noAgents")}
            disabled={agents().length === 0}
            onChange={setAgentID}
          />
        </div>

        <div class="om-field">
          <span>{ctx.t("composer.model")}</span>
          <Select
            label={ctx.t("composer.model")}
            options={models().map((model) => ({
              value: keyOf(model),
              label: `${model.name} · ${model.providerID}`,
            }))}
            value={modelKey() || undefined}
            placeholder={ctx.t("composer.noModels")}
            disabled={models().length === 0}
            onChange={setModelKey}
          />
        </div>

        <Show when={selectedModel() && selectedModel()!.variants.length > 0}>
          <div class="om-field">
            <span>{ctx.t("composer.variant")}</span>
            <Select
              label={ctx.t("composer.variant")}
              options={[
                { value: "", label: ctx.t("composer.defaultModel") },
                ...selectedModel()!.variants.map((item) => ({ value: item.id, label: item.id })),
              ]}
              value={variant()}
              onChange={setVariant}
            />
          </div>
        </Show>
      </div>

      <div class="om-composer-prompt">
        <textarea
          class="om-textarea"
          rows={2}
          value={prompt()}
          placeholder={ctx.t("composer.prompt")}
          aria-label={ctx.t("composer.prompt")}
          onInput={(event) => setPrompt(event.currentTarget.value)}
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
              event.preventDefault()
              void start()
            }
          }}
        />
        <button
          class="om-btn om-btn-primary om-btn-sm"
          disabled={m.busy() || !prompt().trim()}
          onClick={() => void start()}
        >
          <ctx.ui.Icon name="arrow-right" size="small" />
          <span>{ctx.t("action.start")}</span>
        </button>
      </div>
    </div>
  )
}

function ReplyComposer(props: { m: Manager }) {
  const ctx = usePlugin<typeof definition>()
  const m = props.m
  const [text, setText] = createSignal("")
  const [delivery, setDelivery] = createSignal<"steer" | "queue">("queue")
  const row = () => m.selectedRow()

  createEffect(
    on(
      () => row()?.info.id,
      () => {
        setText("")
        setDelivery(row()?.status === "running" ? "steer" : "queue")
      },
    ),
  )

  const send = async (): Promise<void> => {
    const current = row()
    if (!current || !text().trim() || m.busy()) return
    const ok = await m.reply(current.info.id, text(), delivery())
    if (ok) setText("")
  }

  return (
    <Show when={row()}>
      {(current) => (
        <div class="om-composer">
          <div class="om-composer-prompt">
            <textarea
              class="om-textarea"
              rows={2}
              value={text()}
              placeholder={ctx.t("session.replyPlaceholder")}
              aria-label={ctx.t("session.replyPlaceholder")}
              onInput={(event) => setText(event.currentTarget.value)}
              onKeyDown={(event) => {
                if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                  event.preventDefault()
                  void send()
                }
              }}
            />
            <div class="om-composer-actions">
              <div class="om-field om-field-inline">
                <span>{ctx.t("composer.delivery")}</span>
                <Select
                  class="om-delivery-select"
                  label={ctx.t("composer.delivery")}
                  options={[
                    { value: "queue", label: ctx.t("composer.queue") },
                    { value: "steer", label: ctx.t("composer.steer") },
                  ]}
                  value={delivery()}
                  onChange={(value) => setDelivery(value as "steer" | "queue")}
                />
              </div>
              <button
                class="om-btn om-btn-primary om-btn-sm"
                disabled={m.busy() || !text().trim()}
                onClick={() => void send()}
              >
                <ctx.ui.Icon name="arrow-right" size="small" />
                <span>{ctx.t("action.send")}</span>
              </button>
            </div>
          </div>
          <div class="om-hint om-ellipsis">{current().info.title || current().info.id}</div>
        </div>
      )}
    </Show>
  )
}

export function Composer(props: { m: Manager }) {
  return (
    <Show when={props.m.view() === "session"} fallback={<CreateComposer m={props.m} />}>
      <ReplyComposer m={props.m} />
    </Show>
  )
}
