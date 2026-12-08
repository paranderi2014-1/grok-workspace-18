/**
 * Security Rules Specification Verification Matrix (Phase 0 TDD)
 * Documents and validates the 12 adversarial "Dirty Dozen" security payloads
 * against the LexIA Paraguay Firestore rules invariants.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  path: string;
  operation: "get" | "list" | "create" | "update" | "delete";
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedOutcome: "PERMISSION_DENIED";
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: "Unauthenticated write attempt",
    path: "/users/user1/cases/CASE-1",
    operation: "create",
    auth: null,
    payload: { id: "CASE-1", ownerId: "user1", titulo: "Test" },
    expectedOutcome: "PERMISSION_DENIED",
  },
  {
    id: 2,
    name: "Unverified email write attempt",
    path: "/users/user1/cases/CASE-1",
    operation: "create",
    auth: { uid: "user1", email_verified: false },
    payload: { id: "CASE-1", ownerId: "user1", titulo: "Test" },
    expectedOutcome: "PERMISSION_DENIED",
  },
  {
    id: 3,
    name: "Cross-user PII read attempt",
    path: "/users/user1/demoRequests/req-1",
    operation: "get",
    auth: { uid: "user2", email_verified: true },
    expectedOutcome: "PERMISSION_DENIED",
  },
  {
    id: 4,
    name: "Identity spoofing in ownerId",
    path: "/users/user1/cases/CASE-1",
    operation: "create",
    auth: { uid: "user1", email_verified: true },
    payload: { id: "CASE-1", ownerId: "victim-uid", titulo: "Spoof" },
    expectedOutcome: "PERMISSION_DENIED",
  },
  {
    id: 5,
    name: "Shadow field injection (isAdmin: true)",
    path: "/users/user1",
    operation: "create",
    auth: { uid: "user1", email_verified: true },
    payload: { uid: "user1", displayName: "Attacker", isAdmin: true },
    expectedOutcome: "PERMISSION_DENIED",
  },
  {
    id: 6,
    name: "Client-forged createdAt timestamp",
    path: "/users/user1/cases/CASE-1",
    operation: "create",
    auth: { uid: "user1", email_verified: true },
    payload: { id: "CASE-1", ownerId: "user1", createdAt: "2020-01-01T00:00:00Z" },
    expectedOutcome: "PERMISSION_DENIED",
  },
  {
    id: 7,
    name: "Path variable ID poisoning",
    path: "/users/user1/cases/invalid$id!",
    operation: "create",
    auth: { uid: "user1", email_verified: true },
    payload: { id: "invalid$id!", ownerId: "user1" },
    expectedOutcome: "PERMISSION_DENIED",
  },
  {
    id: 8,
    name: "Unbounded hitos array (> 10 items)",
    path: "/users/user1/cases/CASE-1",
    operation: "create",
    auth: { uid: "user1", email_verified: true },
    payload: {
      id: "CASE-1",
      ownerId: "user1",
      hitos: Array.from({ length: 15 }, (_, i) => ({ t: `H${i}`, d: "Desc" })),
    },
    expectedOutcome: "PERMISSION_DENIED",
  },
  {
    id: 9,
    name: "Value poisoning on avance (> 100)",
    path: "/users/user1/cases/CASE-1",
    operation: "update",
    auth: { uid: "user1", email_verified: true },
    payload: { avance: 999 },
    expectedOutcome: "PERMISSION_DENIED",
  },
  {
    id: 10,
    name: "Immutable ownerId mutation on update",
    path: "/users/user1/cases/CASE-1",
    operation: "update",
    auth: { uid: "user1", email_verified: true },
    payload: { ownerId: "user2" },
    expectedOutcome: "PERMISSION_DENIED",
  },
  {
    id: 11,
    name: "Terminal state bypass on revisado demoRequest",
    path: "/users/user1/demoRequests/req-1",
    operation: "update",
    auth: { uid: "user1", email_verified: true },
    payload: { status: "pendiente" },
    expectedOutcome: "PERMISSION_DENIED",
  },
  {
    id: 12,
    name: "Blanket user collection enumeration",
    path: "/users",
    operation: "list",
    auth: { uid: "user1", email_verified: true },
    expectedOutcome: "PERMISSION_DENIED",
  },
];
