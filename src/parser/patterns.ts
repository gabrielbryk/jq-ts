import type { BindingPattern, FilterNode, ObjectPatternEntry } from '../ast'
import type { Span } from '../span'
import { keywordKinds } from '../tokens'
import type { ParserState } from './state'
import { spanBetween } from './state'

export function parseBindingPattern(p: ParserState): BindingPattern {
  if (p.match('Variable')) {
    const token = p.previous()
    return {
      kind: 'VariablePattern',
      name: String(token.value),
      span: token.span,
    }
  }

  if (p.match('LBracket')) {
    const start = p.previous()
    const items: BindingPattern[] = []
    if (!p.match('RBracket')) {
      do {
        items.push(parseBindingPattern(p))
      } while (p.match('Comma'))
      p.consume('RBracket', 'Expected "]" after array binding pattern')
    }
    return {
      kind: 'ArrayPattern',
      items,
      span: spanBetween(start.span, p.previous().span),
    }
  }

  if (p.match('LBrace')) {
    const start = p.previous()
    const entries: ObjectPatternEntry[] = []
    if (!p.match('RBrace')) {
      do {
        entries.push(parseObjectBindingPatternEntry(p))
      } while (p.match('Comma'))
      p.consume('RBrace', 'Expected "}" after object binding pattern')
    }
    return {
      kind: 'ObjectPattern',
      entries,
      span: spanBetween(start.span, p.previous().span),
    }
  }

  throw p.error(p.peek(), 'Expected variable or destructuring pattern after "as"')
}

const KEYWORD_KINDS = new Set<string>(Object.values(keywordKinds).filter(Boolean) as string[])

function parseObjectBindingPatternEntry(p: ParserState): ObjectPatternEntry {
  if (p.match('Variable')) {
    const token = p.previous()
    const name = String(token.value)
    const variable: BindingPattern = { kind: 'VariablePattern', name, span: token.span }
    // `$name: pattern` binds $name to the value at that key and also destructures it.
    if (p.match('Colon')) {
      const pattern = parseBindingPattern(p)
      return {
        key: name,
        keyVar: name,
        pattern,
        span: spanBetween(token.span, pattern.span),
      }
    }
    return { key: name, pattern: variable, span: token.span }
  }

  let key = ''
  let keyExpr: FilterNode | undefined
  let keySpan: Span
  const next = p.peek()
  if (p.match('Identifier') || p.match('String')) {
    const token = p.previous()
    key = String(token.value)
    keySpan = token.span
  } else if (KEYWORD_KINDS.has(next.kind)) {
    // jq allows keywords as object keys: `. as {as: $x, if: $y}`.
    p.advance()
    key = next.value === undefined ? next.kind.toLowerCase() : String(next.value)
    keySpan = next.span
  } else if (p.match('LParen')) {
    const open = p.previous()
    keyExpr = p.parseDef(p, true)
    const close = p.consume('RParen', 'Expected ")" after computed key expression')
    keySpan = spanBetween(open.span, close.span)
  } else {
    throw p.error(
      p.peek(),
      'Expected identifier, string, "(expr)", or variable shorthand in object binding pattern'
    )
  }

  p.consume('Colon', 'Expected ":" after object binding pattern key')
  const pattern = parseBindingPattern(p)
  return {
    key,
    ...(keyExpr ? { keyExpr } : {}),
    pattern,
    span: spanBetween(keySpan, pattern.span),
  }
}
