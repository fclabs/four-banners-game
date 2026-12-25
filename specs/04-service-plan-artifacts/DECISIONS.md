# Decisions

## D-001: Key rule rejects `..` as a segment, not as a substring (Iteration 1)

- Context: VC-426 asks for rejection of "keys containing `..`"; FR-427 requires the key validation of
  the reference's frozen spec 05.
- Decision: the reference rule. A segment may not be `.`, `..` or start with a dot; `a..b` is valid.
- Rejected: rejecting any key with the substring `..`, which would differ from the reference
  contract without closing any path traversal.
- Consequences: traversal (`../x`, `a/..`, `a/../b`) is rejected before any I/O.

## D-002: Port the store contract whole, including the shared memory store (Iteration 1)

- Context: the plan says to port where it fits, and only the store contract beyond the spec.
- Decision: keep the reference's paging limits, cursor rules, `putJson`/`getJson` behaviour, and a
  single shared `MemoryObjectStore` from `createObjectStore`.
- Rejected: a new memory store per factory call, which would lose games between calls.
- Consequences: "shared" means per module instance. If Next.js loads `src/storage` more than once
  (routes, instrumentation), memory data is not shared between those copies; not verified.

## D-003: Contract suite lives under `tests/unit/storage/` (Iteration 1)

- Context: the reference uses `tests/contract/`; the plan puts tests under `tests/unit/<area>/`.
- Decision: `object-store.contract.ts` there, called from each driver's test file.
- Rejected: a separate folder that would need a Vitest config change.
- Consequences: `pnpm test` runs both drivers.
