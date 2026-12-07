import { usePlugin } from "@opencode/plugin/gui"
import { Show } from "solid-js"
import type { definition } from "../definition.js"
import type { Manager } from "../panel.js"
import { Empty } from "./ui.js"
import { WaitingQueue } from "./WaitingQueue.js"

/** One place for every permission and form that is waiting for an answer. */
export function InboxView(props: { m: Manager }) {
  const ctx = usePlugin<typeof definition>()
  const waiting = () => props.m.waiting().length

  return (
    <div class="om-view">
      <Show
        when={waiting() > 0}
        fallback={<Empty text={ctx.t("inbox.empty")} icon="circle-check" />}
      >
        <WaitingQueue m={props.m} />
      </Show>
    </div>
  )
}
