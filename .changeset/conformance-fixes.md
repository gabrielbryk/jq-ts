---
'@gabrielbryk/jq-ts': minor
---

Fix eight jq 1.8 conformance gaps found by running jq's own `jq.test`/`man.test`:

- Destructuring accepts keyword keys, `(expr)` keys (including multi-valued ones) and `$name: pattern`.
- `def f($a; $b)` value parameters; `def` is accepted after `,` and in the body of `as`.
- `reduce`/`foreach` init, update and extract accept full pipes (`reduce .[] as $x (4 as $e | $e; …)`).
- Leading-dot numbers (`.5`, `.00005`).
- `[a, b | c]` is `[(a, b) | c]`; keywords work as object keys (`{if: 1}`).
- For `A op B` with generators, the right operand is now the outer loop, as in jq.
- `label`/`break` now stops generators inside array literals.
- `recurse(f; cond)` applies `cond` before emitting; `trim`/`ltrim`/`rtrim` use jq's Unicode whitespace set; `null | length` is `0`.

`[1,2 | .+1]` now returns `[2,3]` (previously `[1,3]`), and the order of results from
`(1,2) + (10,20)` changes to `[11,12,21,22]`, matching jq.
