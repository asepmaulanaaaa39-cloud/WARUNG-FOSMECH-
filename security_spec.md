# Security Specification — AM93PRINTING / NiagaKit Firestore Sync

## 1. Data Invariants
1. Every document lives under `/stores/{userId}` (or a direct subcollection of `/stores/{userId}`), where `{userId}` MUST equal `request.auth.uid` and `request.auth.token.email_verified == true`.
2. Every document in `/stores/{userId}` and its subcollections MUST contain `ownerId == request.auth.uid` on creation, and `ownerId` and `createdAt` are immutable across updates.
3. All server audit timestamps (`createdAt` on create, `updatedAt` on create and update) MUST equal `request.time`.
4. Subcollection writes MUST verify parent store existence via `exists(/databases/$(database)/documents/stores/$(userId))` (or `existsAfter(...)` on initial atomic batch creation).
5. All document IDs (`userId`, `productId`, `customerId`, `saleId`, `entryId`, `drawerId`) MUST satisfy `^[a-zA-Z0-9_-]+$` and max length 128.
6. Every string field enforces strict `.size()` bounds; `items` on `sales` is strictly bounded (`>= 1 && <= 100`) and type-checked (`items[0] is map`).
7. PII (`phone`, `email`, `address`, `customerPhone`) is never readable by anyone other than the verified store owner (`isOwner(userId)`).

## 2. The "Dirty Dozen" Attack Payloads (All Expected: PERMISSION_DENIED)
1. **Unauthenticated read/write**: Any read or write to `/stores/{userId}` without `request.auth`.
2. **Unverified email write**: Authenticated user with `email_verified: false` attempting `create` on `/stores/{uid}`.
3. **Cross-tenant read/list**: Verified User B querying `/stores/{userA}/customers` or `/stores/{userA}/sales`.
4. **Identity spoofing (`ownerId` mismatch)**: User A creating `/stores/{userA}/products/p1` with `ownerId: userB`.
5. **Shadow / Ghost field injection**: User A creating `/stores/{userA}` with extra key `isAdmin: true`.
6. **ID Poisoning**: User A creating `/stores/{userA}/products/../../other` or a 200-char ID.
7. **Server timestamp bypass**: User A creating a product with `createdAt: "2026-01-01T00:00:00Z"` instead of `request.time`.
8. **Immortal field mutation**: User A updating a product and modifying `createdAt` or `ownerId`.
9. **Value poisoning / Oversized string**: User A updating `StoreProfile.name` to a 5,000-char string.
10. **Unbounded array / Empty items**: User A creating a `SaleRecord` with `items: []` or 101 items or `[123]`.
11. **Invalid enum injection**: User A creating a `CashflowRecord` with `type: "hacked"` or `paymentMethod: "Crypto"`.
12. **Orphaned subcollection write**: User A creating `/stores/{userA}/products/p1` when `/stores/{userA}` parent document does not exist (nor in `existsAfter`).
