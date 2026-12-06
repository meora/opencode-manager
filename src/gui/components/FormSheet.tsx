import type { FormAnswer, FormField, FormInfo, FormValue } from "@opencode/client/promise"
import { usePlugin } from "@opencode/plugin/gui"
import { createMemo, createSignal, For, Show } from "solid-js"
import type { definition } from "../definition.js"
import { humanError } from "../status.js"
import { Select } from "./ui.js"

type LocalValue = string | boolean | string[]

function initialValues(form: FormInfo): Record<string, LocalValue> {
  const values: Record<string, LocalValue> = {}
  for (const field of form.fields) {
    if (field.type === "external") continue
    if (field.type === "boolean") {
      values[field.key] = field.default ?? false
    } else if (field.type === "multiselect") {
      values[field.key] = [...(field.default ?? [])]
    } else if (field.type === "number" || field.type === "integer") {
      values[field.key] = typeof field.default === "number" ? String(field.default) : ""
    } else {
      values[field.key] = field.default ?? ""
    }
  }
  return values
}

export function FormSheet(props: {
  form: FormInfo
  onSubmit: (answer: FormAnswer) => Promise<void>
  onCancel: () => Promise<void>
  onClose: () => void
}) {
  const ctx = usePlugin<typeof definition>()
  const [values, setValues] = createSignal<Record<string, LocalValue>>(initialValues(props.form))
  const [invalid, setInvalid] = createSignal(false)
  const [busy, setBusy] = createSignal(false)

  const visible = createMemo(() => {
    const current = values()
    return props.form.fields.filter((field) => {
      if (field.type === "external") return true
      if (field.hidden) return false
      if (!field.when || field.when.length === 0) return true
      return field.when.every((condition) => {
        const value = current[condition.key]
        if (Array.isArray(value)) {
          const has = value.includes(String(condition.value))
          return condition.op === "eq" ? has : !has
        }
        if (typeof value === "boolean") {
          return condition.op === "eq" ? value === Boolean(condition.value) : value !== Boolean(condition.value)
        }
        return condition.op === "eq"
          ? String(value ?? "") === String(condition.value)
          : String(value ?? "") !== String(condition.value)
      })
    })
  })

  const setValue = (key: string, value: LocalValue): void => {
    setValues((current) => ({ ...current, [key]: value }))
    setInvalid(false)
  }

  const submit = async (): Promise<void> => {
    const answer: FormAnswer = {}
    for (const field of visible()) {
      if (field.type === "external") continue
      const raw = values()[field.key]
      if (field.type === "boolean") {
        answer[field.key] = Boolean(raw)
        continue
      }
      if (field.type === "number" || field.type === "integer") {
        const text = typeof raw === "string" ? raw.trim() : ""
        if (!text) {
          if (field.required) {
            setInvalid(true)
            return
          }
          continue
        }
        const value = Number(text)
        if (!Number.isFinite(value)) {
          if (field.required) {
            setInvalid(true)
            return
          }
          continue
        }
        answer[field.key] = value
        continue
      }
      if (field.type === "multiselect") {
        const list = Array.isArray(raw) ? raw : []
        if (field.required && list.length === 0) {
          setInvalid(true)
          return
        }
        answer[field.key] = list
        continue
      }
      const text = typeof raw === "string" ? raw : ""
      if (field.required && !text.trim()) {
        setInvalid(true)
        return
      }
      if (!text.trim()) continue
      answer[field.key] = text
    }

    setBusy(true)
    try {
      await props.onSubmit(answer)
      props.onClose()
    } catch (cause) {
      ctx.toast.show({
        title: ctx.t("error.action"),
        description: humanError(cause),
        variant: "error",
      })
      setBusy(false)
    }
  }

  const cancel = async (): Promise<void> => {
    setBusy(true)
    try {
      await props.onCancel()
      props.onClose()
    } catch (cause) {
      ctx.toast.show({
        title: ctx.t("error.action"),
        description: humanError(cause),
        variant: "error",
      })
      setBusy(false)
    }
  }

  return (
    <ctx.ui.Dialog
      title={props.form.title}
      footer={
        <>
          <ctx.ui.Button variant="ghost" disabled={busy()} onClick={() => void cancel()}>
            {ctx.t("action.cancel")}
          </ctx.ui.Button>
          <ctx.ui.Button variant="contrast" busy={busy()} onClick={() => void submit()}>
            {ctx.t("form.submit")}
          </ctx.ui.Button>
        </>
      }
    >
      <div class="om-form">
        <Show when={invalid()}>
          <div class="om-form-error">{ctx.t("form.invalid")}</div>
        </Show>
        <For each={visible()}>
          {(field: FormField) => (
            <div class="om-form-field">
              <Show when={field.type !== "external" && field.type !== "boolean" && field.title !== undefined}>
                {field.title}
              </Show>
              <Show when={field.type !== "external" && field.type !== "boolean" && field.title === undefined}>
                <span class="om-form-key">{field.key}</span>
              </Show>
              <Show when={field.type !== "external" && field.description}>
                <div class="om-form-desc">{field.description}</div>
              </Show>
              <Show when={field.type !== "external" && field.required}>
                <div class="om-form-required">{ctx.t("form.required")}</div>
              </Show>

              <Show when={field.type === "external" && field.title}>
                <span>{field.type === "external" ? field.title : ""}</span>
              </Show>
              <Show when={field.type === "external" && field.title === undefined}>
                <span class="om-form-key">{field.key}</span>
              </Show>
              <Show when={field.type === "external" && field.description}>
                <div class="om-form-desc">{field.type === "external" ? field.description : ""}</div>
              </Show>

              <Show when={field.type === "external"}>
                <button class="om-btn om-btn-sm" onClick={() => ctx.system.openExternal(field.type === "external" ? field.url : "")}>
                  {ctx.t("form.external")}
                </button>
              </Show>

              <Show when={field.type === "boolean"}>
                <label class="om-check">
                  <input
                    type="checkbox"
                    checked={Boolean(values()[field.key])}
                    onChange={(event) => setValue(field.key, event.currentTarget.checked)}
                  />
                  <span>{field.title ?? field.key}</span>
                </label>
              </Show>

              <Show when={field.type === "number" || field.type === "integer"}>
                <input
                  class="om-input"
                  type="number"
                  value={typeof values()[field.key] === "string" ? (values()[field.key] as string) : ""}
                  aria-label={field.title ?? field.key}
                  min={field.type === "number" || field.type === "integer" ? (typeof field.minimum === "number" ? field.minimum : undefined) : undefined}
                  max={field.type === "number" || field.type === "integer" ? (typeof field.maximum === "number" ? field.maximum : undefined) : undefined}
                  onInput={(event) => setValue(field.key, event.currentTarget.value)}
                />
              </Show>

              <Show when={field.type === "string" && (field.type === "string" ? field.options && field.options.length > 0 : false)}>
                <Select
                  label={field.type === "string" ? field.title ?? field.key : field.key}
                  placeholder={ctx.t("form.choose")}
                  options={
                    field.type === "string" && field.options
                      ? field.options.map((option) => ({ value: option.value, label: option.label }))
                      : []
                  }
                  value={typeof values()[field.key] === "string" ? (values()[field.key] as string) : undefined}
                  onChange={(value) => setValue(field.key, value)}
                />
              </Show>

              <Show when={field.type === "string" && (field.type === "string" ? !field.options || field.options.length === 0 : false)}>
                <input
                  class="om-input"
                  type={
                    field.type === "string" && field.format === "email"
                      ? "email"
                      : field.type === "string" && field.format === "uri"
                        ? "url"
                        : field.type === "string" && field.format === "date"
                          ? "date"
                          : field.type === "string" && field.format === "date-time"
                            ? "datetime-local"
                            : "text"
                  }
                  value={typeof values()[field.key] === "string" ? (values()[field.key] as string) : ""}
                  placeholder={field.type === "string" ? field.placeholder : undefined}
                  aria-label={field.type === "string" ? field.title ?? field.key : field.key}
                  onInput={(event) => setValue(field.key, event.currentTarget.value)}
                />
              </Show>

              <Show when={field.type === "multiselect"}>
                <div class="om-form-options">
                  <For each={field.type === "multiselect" ? field.options : []}>
                    {(option) => {
                      const current = () => {
                        const value = values()[field.key]
                        return Array.isArray(value) ? value : []
                      }
                      return (
                        <label class="om-check">
                          <input
                            type="checkbox"
                            checked={current().includes(option.value)}
                            onChange={(event) => {
                              const next = event.currentTarget.checked
                                ? [...current(), option.value]
                                : current().filter((item) => item !== option.value)
                              setValue(field.key, next)
                            }}
                          />
                          <span>
                            {option.label}
                            <Show when={option.description}>
                              <span class="om-form-desc"> {option.description}</span>
                            </Show>
                          </span>
                        </label>
                      )
                    }}
                  </For>
                </div>
              </Show>
            </div>
          )}
        </For>
      </div>
    </ctx.ui.Dialog>
  )
}
