import { Plugin } from "@opencode/plugin"

// The server half is intentionally empty. It gives the package a stable plugin
// id and a place for future task/worktree integration.
export default Plugin.define({
  id: "opencode-manager",
  setup() {},
})
