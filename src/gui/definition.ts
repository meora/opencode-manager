import { Plugin, Store } from "@opencode/plugin/gui"
import { Schema } from "effect"
import { i18n } from "./i18n.js"

export const TaskStatusSchema = Schema.Literals(["backlog", "progress", "review", "done"] as const)
export const TaskPrioritySchema = Schema.Literals(["high", "med", "low"] as const)

export const TaskCommentSchema = Schema.Struct({
  id: Schema.String,
  body: Schema.String,
  createdAt: Schema.Number,
})

export type TaskComment = typeof TaskCommentSchema.Type

export const TaskSchema = Schema.Struct({
  id: Schema.String,
  projectID: Schema.String,
  key: Schema.String,
  title: Schema.String,
  status: TaskStatusSchema,
  priority: TaskPrioritySchema,
  sessionIDs: Schema.Array(Schema.String),
  description: Schema.optional(Schema.String),
  comments: Schema.optional(Schema.Array(TaskCommentSchema)),
  createdAt: Schema.Number,
  updatedAt: Schema.Number,
})

export type Task = typeof TaskSchema.Type
export type TaskStatus = Task["status"]
export type TaskPriority = Task["priority"]

export const ManagerStateSchema = Schema.Struct({
  version: Schema.Literal(1),
  tasks: Schema.Array(TaskSchema),
  pinned: Schema.Array(Schema.String),
  /** Session ids manually brought back from auto-hide. */
  kept: Schema.Array(Schema.String),
  /** Favorite session ids; never auto-hidden. */
  favorites: Schema.Array(Schema.String),
  /** Auto-hide unassigned idle sessions older than this many days; 0 disables it. */
  autoHideDays: Schema.Number,
})

export type ManagerState = typeof ManagerStateSchema.Type

const initial: ManagerState = {
  version: 1,
  tasks: [],
  pinned: [],
  kept: [],
  favorites: [],
  autoHideDays: 30,
}

export const definition = Plugin.define({
  i18n,
  stores: {
    state: Store.global(ManagerStateSchema, initial),
  },
})
