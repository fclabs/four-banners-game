# Review ledger: 01-scaffold (original: 111 lines)

| ID | Pass | Sev | Location | Finding | Status | Resolution |
|----|------|-----|----------|---------|--------|------------|
| R-001 | 1 | SHOULD | FR-011/VC-011 | Gate behaviour not verified | fixed | VC-012 |
| R-002 | 1 | SHOULD | BR-001/002 | Reference rule misses UI fs and unlayered imports | fixed | BRs, extension note, VC-008/009 |
| R-003 | 1 | SHOULD | VC-008..010 | Tests could bypass project config; missing cases | fixed | Tests use eslint.config.mjs; cases added |
| R-004 | 1 | SHOULD | FR-003 | Rule sets and configs not named | fixed | Follow la-podrida-game (delegated) |
| R-005 | 1 | SHOULD | FR-010 | CI setup steps not required | fixed | FR-010 |
| R-006 | 1 | SHOULD | Scope | dev, format, .gitignore, README uncovered | fixed | FR-012..014, VC-013/014 |
| R-007 | 1 | SHOULD | VC-001 | Fresh clone needs a commit | fixed | Defined in VC preamble |
| R-008 | 1 | SHOULD | VC-011 | Kind of check left open | fixed | One-off inspection |
| R-009 | 1 | COULD | NFR-002 | Speed budget unneeded | fixed | Removed |
| R-010 | 1 | COULD | VC-001 | Weak pin check | fixed | X.Y.Z |
| R-011 | 1 | COULD | BR-003, D-1 | Type-only forms; Node 24 command | fixed | Specified |
| R-012 | 1 | COULD | FR-011, FR-005 | Defer gate / sim job | wontfix | Delegated decision: keep, matches plan §7 |
| R-013 | 2 | SHOULD | BR-002/VC-009 | No test for files directly in src/ | deferred | Delta pass; not a blocker |
| R-014 | 2 | SHOULD | VC-012 | One-off vs committed test unstated | deferred | Delta pass |
| R-015 | 2 | SHOULD | VC-014 | Needs docs/ and specs/ committed | deferred | Delta pass |
| R-016 | 3 | MUST | VC preamble/VC-014 | Commit contents undecided | fixed | D-7: docs/ and specs/ committed on a local branch (delegated) |
