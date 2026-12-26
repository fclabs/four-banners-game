# Review ledger: 08-montecarlo

Original size: 122 lines. Operator decisions before drafting: default if it beats heuristic-v1; 50 ms per decision, no average limit.

| ID | Pass | Sev | Location | Finding (one line) | Status | Resolution |
|----|------|-----|----------|--------------------|--------|------------|
| R-001 | 1 | MUST | NFR-804 | Existing sim tests cannot fit 300 s with a slow default | decided | Operator: fewer montecarlo test games |
| R-002 | 1 | MUST | VC-804 | "wins a pile" undefined from a view | fixed | Strictly dominant move |
| R-003 | 1 | SHOULD | BR-803 | Default rule not generic | fixed | Worded generically |
| R-004 | 1 | SHOULD | Data | simulate default and tests tied to default unstated | fixed | Stated |
| R-005 | 1 | SHOULD | VC-805, NFR-801..803 | Sampler invariants, run conditions, CI margin | fixed | Stated |
| R-006 | 1 | COULD | VC-808 | Weak second strength check | fixed | Deleted |
| R-007 | 1 | COULD | FR-802, Scope | Value measure, tie VC, synchronous blocking | fixed | Value measure stated; rest deferred |
| R-008 | 2 | SHOULD | Existing tests, VC-804 | Service sim tests and VC-804 position | fixed | Both stated |
