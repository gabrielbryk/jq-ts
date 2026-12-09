---
"@gabrielbryk/jq-ts": patch
---

Remove `typescript` from `peerDependencies` so npm consumers (such as CLIs and plain-JS projects) do not automatically install the TypeScript compiler at runtime.
