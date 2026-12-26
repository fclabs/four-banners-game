# Review ledger: 07-image-delivery

Original size: 117 lines. Operator decisions before drafting: base path `/four-banners`, amd64 only.

| ID | Pass | Sev | Location | Finding (one line) | Status | Resolution |
|----|------|-----|----------|--------------------|--------|------------|
| R-001 | 1 | SHOULD | FR-706 | Ported tag rules would move `latest` on version tags | fixed | `flavor: latest=false` |
| R-002 | 1 | SHOULD | BR-701 | `.env*` could be baked in | fixed | Excluded and checked |
| R-003 | 1 | SHOULD | FR-707 | 15 s, size, static assets, write unchecked in CI | fixed | Job steps listed |
| R-004 | 1 | SHOULD | Scope | Documentation content undefined | fixed | Listed |
| R-005 | 1 | COULD | Data, Actors | standalone rationale, workflow_dispatch | fixed | Stated |
| R-006 | 1 | COULD | VC-702 | Root build check needs a second build | deferred | |
| R-007 | 2 | SHOULD | Actors, VCs | Manual trigger and docs list have no VC | deferred | Both implemented anyway |
