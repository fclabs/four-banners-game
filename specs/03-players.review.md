# Review ledger: 03-players (original: 149 lines)

| ID | Pass | Sev | Location | Finding | Status | Resolution |
|----|------|-----|----------|---------|--------|------------|
| R-001 | 1 | MUST | Data, VC-214 | Script functions undefined | fixed | Signatures added |
| R-002 | 1 | MUST | VC-204 | Fixtures not given | fixed | VC removed; FR-202 bounded by NFR-201/202 |
| R-003 | 1 | SHOULD | BR-206 | "Beats" undefined | fixed | NFR-202 criterion (default chosen by the implementer) |
| R-004 | 1 | SHOULD | FR-207 | Round source undefined | fixed | round-completed |
| R-005 | 1 | SHOULD | FR-208/209 | Seed per game undefined | fixed | seed:i, game-i |
| R-006 | 1 | SHOULD | NFR-201/203 | Budgets inconsistent | fixed | Average under 1 ms; VC-213 counts |
| R-007 | 1 | SHOULD | VC-215 | Float residue, one deal, zero-only check | fixed | Integer sums; VC-221 |
| R-008 | 1 | SHOULD | FR-210 | Missing error cases | fixed | Listed |
| R-009 | 1 | SHOULD | VC-218 | Only 4 players | fixed | 2 to 6 |
| R-010 | 1 | SHOULD | FR-207 | History has no reader | wontfix | Plan section 4 requires it; runner maintains it |
| R-011 | 1 | SHOULD | FR-206 | Human player unused | wontfix | Plan places Player here; milestone 3 seats humans |
| R-012 | 1 | COULD | various | tsx rationale; timing in two tools | fixed/deferred | Rationale added; timing kept in both |
