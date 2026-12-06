import { usePlugin } from "@opencode/plugin/gui"
import { createMemo } from "solid-js"
import type { definition } from "../definition.js"
import type { Manager } from "../panel.js"
import { Select } from "./ui.js"

export function ProjectMenu(props: { m: Manager }) {
  const ctx = usePlugin<typeof definition>()
  const options = createMemo(() =>
    props.m.projectOptions().map((project) => ({ value: project.id, label: project.name })),
  )
  return (
    <div class="om-project">
      <Select
        class="om-project-select"
        label={ctx.t("project.label")}
        options={options()}
        value={props.m.activeProject().id}
        onChange={(id) => props.m.selectProject(id)}
      />
    </div>
  )
}
