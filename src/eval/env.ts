import type { BindingPattern, ObjectPatternEntry } from '../ast'
import { RuntimeError } from '../errors'
import type { LimitTracker } from '../limits'
import type { Value } from '../value'
import { describeType, isPlainObject } from '../value'
import type { EnvStack, Evaluator } from './types'

/**
 * Retrieves a variable value from the environment stack.
 * Searches from the current (top) frame down to the global frame.
 */
export const getVar = (env: EnvStack, name: string): Value | undefined => {
  for (let i = env.length - 1; i >= 0; i--) {
    if (env[i]!.vars.has(name)) {
      return env[i]!.vars.get(name)
    }
  }
  return undefined
}

/**
 * Binds jq `as` destructuring patterns, yielding one variable map per combination of
 * computed-key values (`{("a","b"): $x}` binds twice). Keys are evaluated against the value
 * being destructured in the *outer* environment, so variables bound earlier in the same pattern
 * are not visible to them, as in jq.
 */
function* bindPattern(
  pattern: BindingPattern,
  value: Value,
  bindings: Map<string, Value>,
  ctx: BindContext
): Generator<Map<string, Value>> {
  switch (pattern.kind) {
    case 'VariablePattern': {
      const next = new Map(bindings)
      next.set(pattern.name, value)
      yield next
      return
    }
    case 'ArrayPattern': {
      if (!Array.isArray(value)) {
        throw new RuntimeError(`Cannot index ${describeType(value)} with number`, pattern.span)
      }
      yield* bindArrayItems(pattern.items, 0, value, bindings, ctx)
      return
    }
    case 'ObjectPattern': {
      if (!isPlainObject(value)) {
        throw new RuntimeError(`Cannot index ${describeType(value)} with string`, pattern.span)
      }
      yield* bindObjectEntries(pattern.entries, 0, value, bindings, ctx)
      return
    }
  }
}

function* bindArrayItems(
  items: BindingPattern[],
  index: number,
  value: Value[],
  bindings: Map<string, Value>,
  ctx: BindContext
): Generator<Map<string, Value>> {
  if (index >= items.length) {
    yield bindings
    return
  }
  const item = value[index]
  for (const next of bindPattern(items[index]!, item === undefined ? null : item, bindings, ctx)) {
    yield* bindArrayItems(items, index + 1, value, next, ctx)
  }
}

function* bindObjectEntries(
  entries: ObjectPatternEntry[],
  index: number,
  value: Record<string, Value>,
  bindings: Map<string, Value>,
  ctx: BindContext
): Generator<Map<string, Value>> {
  if (index >= entries.length) {
    yield bindings
    return
  }
  const entry = entries[index]!
  const keys: string[] = []
  if (entry.keyExpr) {
    for (const k of ctx.evaluate(entry.keyExpr, value, ctx.env, ctx.tracker)) {
      if (typeof k !== 'string') {
        throw new RuntimeError(`Cannot index object with ${describeType(k)}`, entry.span)
      }
      keys.push(k)
    }
  } else {
    keys.push(entry.key)
  }
  for (const key of keys) {
    const child = Object.prototype.hasOwnProperty.call(value, key) ? value[key]! : null
    let scoped = bindings
    if (entry.keyVar !== undefined) {
      scoped = new Map(bindings)
      scoped.set(entry.keyVar, child)
    }
    for (const next of bindPattern(entry.pattern, child, scoped, ctx)) {
      yield* bindObjectEntries(entries, index + 1, value, next, ctx)
    }
  }
}

/** Everything pattern binding needs to evaluate computed keys. */
interface BindContext {
  env: EnvStack
  tracker: LimitTracker
  evaluate: Evaluator
}

/**
 * Pushes a new scope onto the environment stack for each way `pattern` can bind `value`,
 * each in a fresh variable frame (with its own empty function map). Used by `as`, `reduce`
 * and `foreach` to scope their loop bindings.
 */
export function* bindFrames(
  pattern: BindingPattern,
  value: Value,
  env: EnvStack,
  tracker: LimitTracker,
  evaluate: Evaluator
): Generator<EnvStack> {
  for (const vars of bindPattern(pattern, value, new Map(), { env, tracker, evaluate })) {
    yield [...env, { vars, funcs: new Map() }]
  }
}
