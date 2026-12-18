import { RuntimeError } from '../../errors'
import type { BuiltinSpec } from '../types'
import { emit } from '../utils'

/**
 * jq's whitespace set for `trim`/`ltrim`/`rtrim`: U+0009-000D, U+0020, U+0085, U+00A0, U+1680,
 * U+2000-200A, U+2028, U+2029, U+202F, U+205F, U+3000. JS `String.prototype.trim` differs
 * (it omits U+0085 and also strips U+FEFF), so trim by code unit against this set instead.
 */
const isJqSpace = (code: number): boolean =>
  (code >= 0x09 && code <= 0x0d) ||
  code === 0x20 ||
  code === 0x85 ||
  code === 0xa0 ||
  code === 0x1680 ||
  (code >= 0x2000 && code <= 0x200a) ||
  code === 0x2028 ||
  code === 0x2029 ||
  code === 0x202f ||
  code === 0x205f ||
  code === 0x3000

const trimStartJq = (str: string): string => {
  let i = 0
  while (i < str.length && isJqSpace(str.charCodeAt(i))) i++
  return str.slice(i)
}

const trimEndJq = (str: string): string => {
  let end = str.length
  while (end > 0 && isJqSpace(str.charCodeAt(end - 1))) end--
  return str.slice(0, end)
}

export const trimBuiltins: BuiltinSpec[] = [
  {
    name: 'trimstr',
    arity: 1,
    apply: function* (input, args, env, tracker, evaluate, span) {
      if (typeof input !== 'string') throw new RuntimeError('trimstr expects string', span)
      for (const trim of evaluate(args[0]!, input, env, tracker)) {
        if (typeof trim !== 'string')
          throw new RuntimeError('trimstr argument must be string', span)
        let result = input
        if (result.startsWith(trim)) result = result.slice(trim.length)
        if (result.endsWith(trim)) result = result.slice(0, result.length - trim.length)
        yield emit(result, span, tracker)
      }
    },
  },
  {
    name: 'trim',
    arity: 0,
    apply: function* (input, _args, _env, tracker, _eval, span) {
      if (typeof input !== 'string') throw new RuntimeError('trim expects string', span)
      yield emit(trimEndJq(trimStartJq(input)), span, tracker)
    },
  },
  {
    name: 'ltrim',
    arity: 0,
    apply: function* (input, _args, _env, tracker, _eval, span) {
      if (typeof input !== 'string') throw new RuntimeError('ltrim expects string', span)
      yield emit(trimStartJq(input), span, tracker)
    },
  },
  {
    name: 'rtrim',
    arity: 0,
    apply: function* (input, _args, _env, tracker, _eval, span) {
      if (typeof input !== 'string') throw new RuntimeError('rtrim expects string', span)
      yield emit(trimEndJq(input), span, tracker)
    },
  },
]
