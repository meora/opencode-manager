import { usePlugin } from "@opencode/plugin/gui"
import { For, Show } from "solid-js"
import type { definition } from "../definition.js"
import type { Manager } from "../panel.js"

export function WaitingQueue(props: { m: Manager; onlySession?: string }) {
  const ctx = usePlugin<typeof definition>()
  const items = () => {
    const list = props.m.waiting()
    return props.onlySession ? list.filter((item) => item.sessionID === props.onlySession) : list
  }

  return (
    <Show when={items().length > 0}>
      <section class="om-wait">
        <div class="om-section-head om-wait-head">
          <span>
            <ctx.ui.Icon name="circle-exclamation" size="small" />
            <span>{ctx.t("waiting.title")}</span>
          </span>
          <span class="om-count">{items().length}</span>
        </div>
        <For each={items()}>
          {(item) => (
            <div class="om-wait-item">
              <div class="om-wait-main">
                <div class="om-wait-line">
                  <span class={`om-wait-kind om-wait-kind-${item.kind}`}>
                    {item.kind === "permission" ? ctx.t("waiting.permission") : ctx.t("waiting.form")}
                  </span>
                  <span class="om-wait-label om-ellipsis">{item.label}</span>
                </div>
                <div class="om-wait-origin om-ellipsis">
                  {ctx.t("waiting.origin", { project: item.project, session: item.session })}
                </div>
              </div>
              <div class="om-row-actions">
                <button
                  class="om-btn om-btn-xs"
                  title={ctx.t("action.openTab")}
                  onClick={() => props.m.openTabByID(item.sessionID)}
                >
                  <ctx.ui.Icon name="arrow-up-right" size="small" />
                  <span>{ctx.t("action.openTab")}</span>
                </button>
                <Show when={item.kind === "permission" && item.permission}>
                  {(request) => (
                    <>
                      <button
                        class="om-btn om-btn-primary om-btn-xs"
                        disabled={props.m.busy()}
                        onClick={() => void props.m.replyPermission(request(), "once")}
                      >
                        {ctx.t("action.allow")}
                      </button>
                      <button
                        class="om-btn om-btn-xs"
                        disabled={props.m.busy()}
                        onClick={() => void props.m.replyPermission(request(), "always")}
                      >
                        {ctx.t("action.always")}
                      </button>
                      <button
                        class="om-btn om-btn-danger om-btn-xs"
                        disabled={props.m.busy()}
                        onClick={() => void props.m.replyPermission(request(), "reject")}
                      >
                        {ctx.t("action.reject")}
                      </button>
                    </>
                  )}
                </Show>
                <Show when={item.kind === "form" && item.form}>
                  {(form) => (
                    <>
                      <button class="om-btn om-btn-primary om-btn-xs" onClick={() => props.m.openForm(form())}>
                        {ctx.t("action.openForm")}
                      </button>
                      <button
                        class="om-btn om-btn-xs"
                        disabled={props.m.busy()}
                        onClick={() => void props.m.cancelForm(form())}
                      >
                        {ctx.t("action.cancel")}
                      </button>
                    </>
                  )}
                </Show>
              </div>
            </div>
          )}
        </For>
      </section>
    </Show>
  )
}
