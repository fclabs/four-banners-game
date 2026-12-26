# Review ledger: 06-visual-design

Original size: 208 lines.

| ID | Pass | Sev | Location | Finding (one line) | Status | Resolution |
|----|------|-----|----------|--------------------|--------|------------|
| R-001 | 1 | MUST | NFR-601 | Reference tokens fail disabled text and leader borders | fixed | Disabled exempt; `--leader-edge` outline (as the reference's test) |
| R-002 | 1 | MUST | NFR-601 | Pawn initials fail 4.5:1 with token inks | fixed | Black or white per pawn |
| R-003 | 1 | MUST | NFR-601 | Colour pairs undefined | fixed | Table |
| R-004 | 1 | MUST | FR-611 | Rival placements have no per-card element | fixed | The back slides again |
| R-005 | 1 | MUST | FR-612 | Which cards flip | fixed | Rivals' only |
| R-006 | 1 | SHOULD | FR-615 | Worst cases incomplete, fixture reach | fixed | 5 seats, transient states, fixture option |
| R-007 | 1 | SHOULD | FR-604/607/612 | Choice after failed write; card buttons; pawn timing | fixed | Stated |
| R-008 | 1 | SHOULD | Data | Reference unpinned | fixed | Commit `c1da1fd` |
| R-009 | 1 | COULD | FR-608 | Lone Should | fixed | Must |
| R-010 | 1 | COULD | NFR-602/603, VC-618, VC-602 | Redundant budgets and checks | deferred | |
| R-011 | 2 | MUST | VC-612 | Contradicted FR-612 on which cards flip | fixed | Rivals' cards only |
| R-012 | 2 | SHOULD | FR-615, VC-604 | What a notice may cover; pressed state unchecked | deferred | |
