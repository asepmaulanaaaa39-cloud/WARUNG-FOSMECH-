# Security Specification — WARUNG FOSMECH Shared Multi-Account Sync

## 1. Data Invariants
1. Shared business state resides under `/workspaces/{workspaceId}` (`warung-fosmech`), governed by a strict membership gate: `exists(/databases/$(database)/documents/workspaces/$(workspaceId)/members/$(request.auth.uid))` with `request.auth.token.email_verified == true`.
2. Non-PII initialization status lives in `/workspaceDirectory/{workspaceId}` (contains only `workspaceId`, `name`, `initialized`, `updatedAt`) with `allow list: if false` and `allow get: if isValidId(workspaceId) && isVerifiedUser()`.
3. Secret `joinCode` and PII (`phone`, `address`, `customers`) are isolated inside `/workspaces/{workspaceId}` and its subcollections, strictly unreadable by non-members.
4. Self-joining via `joinCode` strictly locks `role == 'staff'` (admin privilege self-assignment is forbidden); joining via invite strictly requires `invite.email == request.auth.token.email` and `member.role == invite.role`.
5. Every mutable workspace document enforces `updatedBy == request.auth.uid` on both create and update, and immutable `createdBy` + `createdAt`. Immutable ledgers (`sales`, `cashflow`) enforce `allow update: if false` and `createdBy == request.auth.uid`.
6. Every subcollection `allow list` explicitly evaluates `resource.data.workspaceId == workspaceId` alongside `isWorkspaceMember(workspaceId)` (or `resource.data.ownerId == request.auth.uid` for legacy `/stores/{userId}`).
7. All document IDs satisfy `^[a-zA-Z0-9_-]+$` (1–128 chars), all strings enforce explicit `.size()` limits, `sales.items` enforces size `1..100` and `items[0] is map`, and all timestamps enforce `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (All Expected: PERMISSION_DENIED)
1. **Unauthenticated read/write**: Unauthenticated client reading `/workspaces/warung-fosmech` or `/workspaceDirectory/warung-fosmech`.
2. **Non-member PII read**: Verified signed-in non-member attempting `get` on `/workspaces/warung-fosmech` (containing `joinCode`, `phone`) or `list` on `/workspaces/warung-fosmech/customers`.
3. **Self-assigned admin escalation**: Signed-in user joining `/workspaces/warung-fosmech/members/{uid}` via `joinCode` with `role: "admin"`.
4. **Invalid joinCode bypass**: Signed-in user creating `members/{uid}` with `joinedVia: "code"` and wrong or empty `joinCode`.
5. **Email invite spoofing**: User A claiming `inviteId` issued for User B's email (`invite.email != request.auth.token.email`).
6. **Join request status forgery**: Non-admin user creating `/joinRequests/{uid}` with `status: "approved"` instead of `"pending"`.
7. **Shadow / Ghost field injection**: Member creating a product with extra field `isVerified: true` or `adminOverride: true`.
8. **UpdatedBy spoofing**: Member A updating a product with `updatedBy: memberB_uid`.
9. **Immortal field / timestamp mutation**: Member updating a product and modifying `createdAt`, `createdBy`, or `workspaceId`, or forging `updatedAt` with a client ISO string instead of `request.time`.
10. **Staff deleting immutable sales**: Staff member (`role: "staff"`) attempting `delete` on `/workspaces/warung-fosmech/sales/{saleId}`.
11. **Oversized payload / ID poisoning**: Member creating a product with ID `../../hack` or `name` > 160 chars, or `SaleRecord` with `items: []` or `items.size() > 100`.
12. **Revoked member access**: User removed from `/workspaces/warung-fosmech/members/{uid}` attempting any subsequent `get`, `list`, `create`, or `update` on workspace subcollections.
