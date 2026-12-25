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

## D-004: No retried-write detection in the state manager (Iteration 2)

- Context: the reference accepts a create-only conflict as success when the stored bytes equal the
  ones being written, to absorb retries inside the Vercel Blob SDK.
- Decision: any existing commit is `CommitConflictError`; an existing `meta.json` or commit 0 is
  `GameExistsError`. Only the empty index marker may already exist.
- Rejected: porting the byte comparison. There is no Blob driver, and two requests that compute the
  same commit (same `clientRequestId` and timestamp) would both "win".
- Consequences: the service handles a retried or concurrent move by catching the conflict and
  reading the stored commit.

## D-005: Fixed key order comes from the Zod parse (Iteration 2)

- Context: commits are serialised with a fixed key order.
- Decision: write the parsed document; Zod rebuilds every object, nested ones too, in schema order.
- Rejected: the reference's hand-written serialiser, which orders only the top-level keys.
- Consequences: reordering schema fields changes the stored bytes. A test pins the order.

## D-006: Simpler tip discovery (Iteration 2)

- Context: `head.json` may be missing, stale or ahead.
- Decision: start at the hint if that commit exists, else at the highest listed commit, then probe
  forward with `exists` and read that one commit.
- Rejected: the reference's probing from each listed version and its parallel read-ahead, which
  serve Blob latency and gaps from partial deletes.
- Consequences: a gap made by hand below the hint goes unnoticed.
