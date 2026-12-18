import { describe, expect, it } from 'vitest'

import { run } from '../src'

describe('jq conformance fixes (#103-#110)', () => {
  describe('object destructuring', () => {
    it('rejects a non-string computed key', () => {
      expect(() => run('. as {(1): $v} | $v', { a: 1 })).toThrow('Cannot index object with number')
    })

    it('binds $name and destructures the same value', () => {
      expect(run('. as {$a: [$x]} | [$a, $x]', { a: [1] })).toEqual([[[1], 1]])
    })

    it('does not leak earlier pattern variables into later computed keys', () => {
      expect(() => run('. as {k: $k, ($k): $v} | $v', { k: 'z', z: 9 })).toThrow()
    })
  })

  describe('lexer', () => {
    it('keeps `.5` a number and `.[0]` / `.a5` / `..` as access', () => {
      expect(run('.5', null)).toEqual([0.5])
      expect(run('.[0]', [7])).toEqual([7])
      expect(run('.a5', { a5: 1 })).toEqual([1])
      expect(run('..', [1])).toEqual([[1], 1])
    })
  })

  describe('trim', () => {
    it('trims U+0085 (NEL) but not U+FEFF, as jq does', () => {
      expect(run('trim', '\u0085 a \u0085')).toEqual(['a'])
      expect(run('trim', '\ufeffa\ufeff')).toEqual(['\ufeffa\ufeff'])
    })

    it('still rejects non-strings', () => {
      expect(() => run('trim', 1)).toThrow('trim expects string')
    })
  })

  describe('binary operator evaluation order', () => {
    it('evaluates the right operand before the left', () => {
      expect(() => run('error("a") + error("b")', null)).toThrow('b')
    })
  })
})
