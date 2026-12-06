import type { SessionInfo } from "@opencode/client/promise"

/** Everything a session (or a task's whole session family) has processed. */
export type TokenTotals = {
  readonly input: number
  readonly output: number
  readonly reasoning: number
  readonly cacheRead: number
  readonly cacheWrite: number
  readonly total: number
}

export const EMPTY_TOKEN_TOTALS: TokenTotals = {
  input: 0,
  output: 0,
  reasoning: 0,
  cacheRead: 0,
  cacheWrite: 0,
  total: 0,
}

const count = (value: number | undefined): number =>
  typeof value === "number" && Number.isFinite(value) ? value : 0

/** Tokens burned by one session, without its descendants. */
export function sessionTokens(info: SessionInfo): TokenTotals {
  const tokens = info.tokens
  const input = count(tokens?.input)
  const output = count(tokens?.output)
  const reasoning = count(tokens?.reasoning)
  const cacheRead = count(tokens?.cache?.read)
  const cacheWrite = count(tokens?.cache?.write)
  return {
    input,
    output,
    reasoning,
    cacheRead,
    cacheWrite,
    total: input + output + reasoning + cacheRead + cacheWrite,
  }
}

export function addTokens(left: TokenTotals, right: TokenTotals): TokenTotals {
  return {
    input: left.input + right.input,
    output: left.output + right.output,
    reasoning: left.reasoning + right.reasoning,
    cacheRead: left.cacheRead + right.cacheRead,
    cacheWrite: left.cacheWrite + right.cacheWrite,
    total: left.total + right.total,
  }
}

export function sumTokens(list: readonly TokenTotals[]): TokenTotals {
  return list.reduce(addTokens, EMPTY_TOKEN_TOTALS)
}
