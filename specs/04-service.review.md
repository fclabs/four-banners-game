# Review ledger: 04-service

Original size: 397 lines.

| ID | Pass | Sev | Location | Finding (one line) | Status | Resolution |
|----|------|-----|----------|--------------------|--------|------------|
| R-001 | 1 | MUST | FR-423 | No place for the field name in a fixed-message error | fixed | `invalid_request` message is `Invalid request: <field>` |
| R-002 | 1 | SHOULD | FR-430 | 500-game cap has no reason in-process | decided | Operator: no cap |
| R-003 | 1 | SHOULD | FR-428 | Replay not needed for the goal | decided | Operator: dropped; `moves` still stored |
| R-004 | 1 | SHOULD | Intro | Unclear what is inherited from the reference | fixed | Unstated reference behaviour not required, except store contract |
| R-005 | 1 | SHOULD | FR-434 | Restart test had no script or CI placement | fixed | `pnpm test:restart`, after build, under `CI gate` |
| R-006 | 1 | SHOULD | FR-431 | Server off at 03:00 never cleans up | decided | Operator: run at startup and daily |
| R-007 | 1 | SHOULD | FR-431 | Start mechanism unnamed, wiring unverified | fixed | `instrumentation.ts` `register()`, "scheduled" line, VC-430 |
| R-008 | 1 | SHOULD | NFR-401 | Latency check could pass while out of bounds | fixed | `aiCount: 5`, test fails on breach |
| R-009 | 1 | SHOULD | NFR-403 | Test-time budget not verified | fixed | NFR-403 deleted |
| R-010 | 1 | SHOULD | FR-401 | `events` of the create response unstated | fixed | All events of version 0 |
| R-011 | 1 | SHOULD | BR-406 | VC could not fail | fixed | VC-402 plays a saved `random-v1` game |
| R-012 | 1 | SHOULD | FR-433 | Log fields undefined | fixed | Each field defined |
| R-013 | 1 | SHOULD | FR-425 | Created but unmoved games not covered | fixed | Create or move |
| R-014 | 1 | SHOULD | FR-429 | "All keys" contradicted the cap | fixed | Cap removed (R-002) |
| R-015 | 1 | COULD | Stored documents | `head.json` and probing unneeded at this scale | deferred | |
| R-016 | 1 | COULD | Environment | `LOG_LEVEL` has four values, two behaviours | deferred | |
| R-017 | 1 | COULD | Stored documents | No rationale for `history` in every commit | deferred | |
| R-018 | 1 | COULD | NFR-404 | `zod` version only indirect (4.6.7) and no VC | deferred | |
| R-019 | 1 | COULD | FR-424 | "Any API response" includes Next's default 405 | deferred | |
| R-020 | 1 | COULD | VC-430 | "24 h later" disagrees across DST | fixed | Reworded with R-007 |
| R-021 | 2 | COULD | FR-423 | Which field is named when several fail | deferred | |
| R-022 | 2 | COULD | FR-431 | Startup run should not delay `register()` | deferred | |
| R-023 | 2 | COULD | FR-433 | Value of `route` unstated | deferred | |
| R-024 | 2 | COULD | VC-402 | Strategy check could pass by coincidence | deferred | |
