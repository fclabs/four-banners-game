# Review ledger — spec 09

One discovery pass (three reviewers), 2026-12-27. No delta or readiness pass was run.

| ID | Pass | Sev | Location | Finding | Status | Resolution |
|----|------|-----|----------|---------|--------|------------|
| R-001 | 1 | MUST | FR-908 | Scoring chance undefined for positions a rival may reach | fixed | FR-908 counts only contested outcomes |
| R-002 | 1 | SHOULD | BR-903 | No fallback if a gate fails | fixed | Stop and ask the owner |
| R-003 | 1 | SHOULD | Scope | `arrange()` trump grouping undefined | fixed | Step removed |
| R-004 | 1 | SHOULD | Scope | Physical-table trump draw and docs files unnamed | fixed | Scope bullet |
| R-005 | 1 | SHOULD | VC-909, VC-904 | Fixture underdetermined; no VC for RangeError | fixed | VCs tightened |
| R-006 | 1 | SHOULD | NFR-902 | Restart test and time limit unchecked | fixed | NFR-902, VC-911 |
| R-007 | 1 | SHOULD | FR-908 | Penalty for feeding a lone rival unspecified | wontfix | Implementer's choice within BR-903 |
| R-008 | 1 | SHOULD | BR-903 | Drop heuristic-v1 vs random-v1 gate | rejected | `tests/sim/strength.test.ts` already enforces it |
| R-009 | 1 | COULD | Purpose, Context | Reason for one trump; spec 08 naming rule; v2 deals differ | deferred | |
