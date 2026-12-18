import type { FilterNode } from '../ast'
import type { Span } from '../span'
import { parseBinding } from './precedence'
import type { ParserState } from './state'
import { spanBetween } from './state'

export function parseFilter(p: ParserState): FilterNode {
  const expr = parseDef(p)
  p.consume('EOF', 'Expected end of expression')
  return expr
}

export function parseDef(p: ParserState, allowComma = true): FilterNode {
  if (p.match('Def')) {
    const startSpan = p.previous().span
    const nameToken = p.consume('Identifier', 'Expected function name')
    const name = String(nameToken.value)

    const args: string[] = []
    // `$name` params: `def f($a; $b): body` is sugar for `def f(a; b): a as $a | b as $b | body`.
    const valueParams: { name: string; span: Span }[] = []
    if (p.match('LParen')) {
      if (!p.check('RParen')) {
        do {
          if (p.match('Variable')) {
            const token = p.previous()
            args.push(String(token.value))
            valueParams.push({ name: String(token.value), span: token.span })
          } else {
            const argToken = p.consume('Identifier', 'Expected argument name')
            args.push(String(argToken.value))
          }
        } while (p.match('Semicolon'))
      }
      p.consume('RParen', 'Expected ")" after arguments')
    }

    p.consume('Colon', 'Expected ":" after function signature')
    // Function body always permits comma; the trailing expression inherits
    // the caller's allowComma so comma stays restricted in contexts like
    // object values and array elements.
    let body = parseDef(p, true)
    for (let i = valueParams.length - 1; i >= 0; i--) {
      const param = valueParams[i]!
      body = {
        kind: 'As',
        bind: { kind: 'Call', name: param.name, args: [], span: param.span },
        pattern: { kind: 'VariablePattern', name: param.name, span: param.span },
        body,
        span: spanBetween(param.span, body.span),
      }
    }

    p.consume('Semicolon', 'Expected ";" after function body')
    const next = parseDef(p, allowComma)

    return {
      kind: 'Def',
      name,
      args,
      body,
      next,
      span: spanBetween(startSpan, next.span),
    }
  }
  return parseBinding(p, allowComma)
}
