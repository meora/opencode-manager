import { Command, MenuItem, Panel, Plugin, Style, type PanelTab } from "@opencode/plugin/gui"
import css from "./gui/styles.css?inline"
import { definition } from "./gui/definition.js"
import { ManagerPanel } from "./gui/panel.js"

export default Plugin.define({
  ...definition,
  setup(ctx) {
    ctx.add(Style, css)

    const tab: PanelTab = {
      id: "manager",
      get title() {
        return ctx.t("panel.title")
      },
      closable: "compact",
      fallback: true,
    }

    ctx.add(Panel, {
      id: "manager",
      region: "side",
      width: 560,
      mobile: {
        get title() {
          return ctx.t("panel.title")
        },
        order: 50,
        kind: "menu",
        icon: "task",
      },
      list: (input) => (input.open.includes("manager") ? [tab] : []),
      render: (props) => <ManagerPanel session={props.session} />,
    })

    ctx.add(
      Command,
      (): Command => ({
        id: "open",
        title: ctx.t("command.open"),
        description: ctx.t("command.description"),
        keywords: "manager sessions board tasks kanban",
        bind: "mod+q",
        enabled: !!ctx.sessions.current(),
        run: () => {
          const session = ctx.sessions.current()
          if (!session) {
            ctx.toast.show({ title: ctx.t("toast.noSession"), variant: "error" })
            return
          }
          ctx.layout.toggle(`${ctx.id}:manager`, session)
        },
      }),
    )

    ctx.add(
      MenuItem,
      (): MenuItem => {
        const session = ctx.sessions.current()
        return {
          menu: "session.panel",
          id: "open",
          title: ctx.t("menu.open"),
          icon: "task",
          keybind: `${ctx.id}.open`,
          opened: !!session && ctx.layout.state(`${ctx.id}:manager`, session) !== "closed",
          run: () => {
            if (session) ctx.layout.open(`${ctx.id}:manager`, session)
          },
        }
      },
    )
  },
})
