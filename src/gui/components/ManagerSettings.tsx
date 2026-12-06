import { usePlugin } from "@opencode/plugin/gui"
import { createSignal } from "solid-js"
import type { definition } from "../definition.js"
import { Select } from "./ui.js"

export function ManagerSettings(props: {
  days: number
  onSave: (days: number) => void
  onClose: () => void
}) {
  const ctx = usePlugin<typeof definition>()
  const [days, setDays] = createSignal(String(props.days))

  const options = (): { value: string; label: string }[] => {
    const presets = [0, 7, 14, 30, 60, 90]
    const values = presets.includes(props.days) ? presets : [...presets, props.days].sort((a, b) => a - b)
    return values.map((value) => ({
      value: String(value),
      label: value === 0 ? ctx.t("settings.off") : ctx.t("settings.days", { days: value }),
    }))
  }

  return (
    <ctx.ui.Dialog
      title={ctx.t("settings.title")}
      footer={
        <>
          <ctx.ui.Button variant="ghost" onClick={props.onClose}>
            {ctx.t("action.cancel")}
          </ctx.ui.Button>
          <ctx.ui.Button variant="contrast" onClick={() => props.onSave(Number(days()))}>
            {ctx.t("action.save")}
          </ctx.ui.Button>
        </>
      }
    >
      <div class="om-form">
        <div class="om-form-field">
          <span>{ctx.t("settings.autoHide")}</span>
          <div class="om-form-desc">{ctx.t("settings.autoHideDescription")}</div>
          <Select
            label={ctx.t("settings.autoHide")}
            options={options()}
            value={days()}
            onChange={setDays}
          />
        </div>
      </div>
    </ctx.ui.Dialog>
  )
}
