# FinMate Security Specification (Phase 0)

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`private`, `accounts`, `categories`, `persons`, `transactions`, `goals`) belongs strictly to the authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. Unauthenticated users and other authenticated users (`uid != userId`) have zero read, list, create, update, or delete access.
3. All document IDs (`userId`, `accountId`, `categoryId`, `personId`, `txId`, `goalId`) must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` characters.
4. `ownerId` must equal `request.auth.uid` on create and remain immutable on update.
5. `serverCreatedAt` must equal `request.time` on create and remain immutable on update; `serverUpdatedAt` must equal `request.time` on both create and update.
6. Every transaction must have a valid `type` from the allowlisted enum, finite numeric `amount` (`!= 0` for adjustments, `> 0` for standard entries), valid `YYYY-MM-DD` `date`, valid `HH:MM` `time`, and bounded `note` (`<= 500` chars).
7. No shadow/unlisted keys (`hasOnly`) may be written on create or update (`affectedKeys().hasOnly(...)`).
8. User PII (`email`, `mobile`, `photo`, `motivation`, `rules`) is isolated inside `/users/{userId}/private/profile` and `/users/{userId}` and readable only by the verified owner.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Rejected)
1. **Unauthenticated read/write** on `/users/uid1/transactions/tx1` -> `PERMISSION_DENIED`.
2. **Cross-user read/list** by `uid2` on `/users/uid1/transactions` -> `PERMISSION_DENIED`.
3. **Unverified email write** (`email_verified: false`) on `/users/uid1/transactions/tx1` -> `PERMISSION_DENIED`.
4. **Identity spoofing** (`ownerId: "uid_victim"` while `auth.uid == "uid_attacker"`) -> `PERMISSION_DENIED`.
5. **Shadow / Ghost field injection** (`isAdmin: true` or `role: "admin"` on `/users/uid1` or `transactions`) -> `PERMISSION_DENIED`.
6. **ID Poisoning** (`txId` = 200-char string or contains `/../` or spaces) -> `PERMISSION_DENIED`.
7. **Server timestamp tampering** (`serverCreatedAt` or `serverUpdatedAt` set to past client timestamp instead of `request.time`) -> `PERMISSION_DENIED`.
8. **Immutable field mutation** (`createdAt` or `ownerId` or `id` changed during `update`) -> `PERMISSION_DENIED`.
9. **Type poisoning** (`amount: "1000"` string instead of number, or `amount: NaN`, or `amount: -50` on `expense`) -> `PERMISSION_DENIED`.
10. **Oversized string DoS** (`note` > 500 chars or `photo` > 120000 chars or `name` > 120 chars) -> `PERMISSION_DENIED`.
11. **Unbounded array injection** (`sources` array in `private/profile` with 100 items or non-string item `[123]`) -> `PERMISSION_DENIED`.
12. **Invalid enum / date format** (`type: "hack_transfer"` or `date: "yesterday"`) -> `PERMISSION_DENIED`.
