# LexIA Paraguay — Firestore Security Specification (Phase 0)

## 1. Data Invariants

1. **Workspace Ownership**: A `UserProfile` document at `/users/{userId}` can only be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId`. Listing `/users` is strictly denied (`allow list: if false`).
2. **Master Gate on Subcollections**: A `LegalCase` (`/users/{userId}/cases/{caseId}`) or `DemoRequest` (`/users/{userId}/demoRequests/{requestId}`) cannot exist without an existing parent `/users/{userId}` document whose `uid == request.auth.uid`.
3. **Strict Identity & Immutability**: Every subcollection document must set `ownerId == request.auth.uid`, `id == <docId>`, and server-verified timestamps (`createdAt == request.time`, `updatedAt == request.time`). On updates, `id`, `ownerId`, and `createdAt` are immutable.
4. **PII Isolation**: Contact emails in `DemoRequest` are isolated under `/users/{userId}/demoRequests/{requestId}` and are strictly readable only by `userId == request.auth.uid`.
5. **Bounded Payloads & Arrays**: All strings have explicit `.size()` bounds; `hitos` is capped at 10 items and element 0 is structurally type-checked when non-empty.
6. **Terminal State Locking**: Once a `DemoRequest` transitions to `status == "revisado"`, further updates are blocked.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Expected Result |
|---|---------------|-------------|-----------------|
| 1 | Unauthenticated read/write | `/users/user1/cases/CASE-1` | `PERMISSION_DENIED` |
| 2 | Unverified email write (`email_verified: false`) | `/users/user1/cases/CASE-1` | `PERMISSION_DENIED` |
| 3 | Cross-user read (`uid: user2` reading `user1`) | `/users/user1/cases/CASE-1` | `PERMISSION_DENIED` |
| 4 | Identity spoofing (`ownerId: "victim"` in payload) | `/users/user1/cases/CASE-1` | `PERMISSION_DENIED` |
| 5 | Shadow / ghost field injection (`isAdmin: true`) | `/users/user1/cases/CASE-1` | `PERMISSION_DENIED` |
| 6 | Client-forged timestamp (`createdAt` != `request.time`) | `/users/user1/cases/CASE-1` | `PERMISSION_DENIED` |
| 7 | Path ID poisoning (1.5 KB string or invalid chars `../x`) | `/users/user1/cases/invalid$id` | `PERMISSION_DENIED` |
| 8 | Unbounded array / value poisoning (`hitos` > 10 items) | `/users/user1/cases/CASE-1` | `PERMISSION_DENIED` |
| 9 | Out-of-range integer (`avance: 999` or string `"50"`) | `/users/user1/cases/CASE-1` | `PERMISSION_DENIED` |
| 10 | Immutable field mutation on update (`ownerId` changed) | `/users/user1/cases/CASE-1` | `PERMISSION_DENIED` |
| 11 | Terminal state bypass (updating `demoRequest` after `revisado`) | `/users/user1/demoRequests/req1` | `PERMISSION_DENIED` |
| 12 | Blanket list scraping on `/users` or cross-user `list` | `/users` or `/users/user1/demoRequests` by `user2` | `PERMISSION_DENIED` |
