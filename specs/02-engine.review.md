# Review ledger: 02-engine (original: 185 lines)

| ID | Pass | Sev | Location | Finding | Status | Resolution |
|----|------|-----|----------|---------|--------|------------|
| R-101 | 1 | MUST | VC-114 | One pile has no next leader | fixed | Second pile in fixture; VC-116 too |
| R-102 | 1 | SHOULD | Data | GameState/BattleResult must live in domain | fixed | All types in src/domain |
| R-103 | 1 | SHOULD | VC | Event payloads unverified | fixed | VC-123, VC-112 extended |
| R-104 | 1 | SHOULD | VC-111 | Ranking tie hard to test | fixed | rankScores exported |
| R-105 | 1 | SHOULD | FR-107/113 | Seat range conflict | fixed | Range check first |
| R-106 | 1 | COULD | various | BattleResult in scope list | fixed | With R-102 |
| R-107 | 1 | COULD | FR-102/115, VC-103 | Trim validation and tests | wontfix | Cheap; kept |
| R-108 | 1 | COULD | NFR-102 | Vitest timeout for sim | deferred | Implementation detail, in plan |
| R-109 | 1 | COULD | VC-118 | Fixture inputs unnamed | deferred | In plan |
| R-110 | 1 | COULD | BR-108 | globalThis access | deferred | |
| R-111 | 1 | COULD | misc | placements at game over, >6 piles, freeze tests | deferred | |
| R-112 | 2 | COULD | VC-112, signatures | Parenthetical wording; rankScores missing from signature list; VC order | deferred | Delta pass; handled in plan |
