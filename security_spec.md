# Security Specification — Ánh Nắng Vùng Cao

## 1. Data Invariants
1. **Default-Deny Safety Net**: Any path not explicitly matched is denied (`allow read, write: if false;`).
2. **PII Isolation**: No email, phone number, or physical home address is stored in `/campaign`, `/contributions`, or `/students`.
3. **Verified Identity & Anti-Spoofing**: All writes require `request.auth != null && request.auth.token.email_verified == true`. Creating a contribution requires `incoming().ownerUid == request.auth.uid`.
4. **Strict Keys & Size Boundaries**: Every write enforces `hasAll` + `hasOnly`, string `.size()` limits, numeric bounds (`amount >= 10000 && amount <= 500000000`), and regex patterns matching `firebase-blueprint.json`.
5. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on update; `createdAt` and `ownerUid` are immutable after creation.
6. **Terminal State Locking**: Once a contribution reaches `pickupStatus == 'picked_up'` or `pickupStatus == 'direct_donation'`, non-admin updates are blocked.
7. **Admin Bootstrapping**: Only verified `ducbinh0309@gmail.com` or UIDs explicitly registered in `/admins/{uid}` can upload `/students` records or mark orders as `picked_up`.
8. **Secure List Queries**: `/contributions` list queries explicitly enforce `resource.data.isPublic == true || isAdmin()`. `/students` supports single-document `get` by `studentId` only (no public scraping via `list`).
9. **Proof Photos Isolation & Payload Cap**: `/proofs/{proofId}` restricts `create`, `update`, and `delete` strictly to `isVerifiedUser() && isAdmin()` with `uploadedBy == request.auth.uid`, `isValidProofPhoto()` key/size checks (`imageDataUrl <= 450000`), and `isPublic == true || isAdmin()` on reads.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoofing**: Creating `/contributions/{id}` with `ownerUid: "victim_uid"` while authenticated as `"attacker_uid"`.
2. **Unverified Email Write**: Creating `/contributions/{id}` with `request.auth.token.email_verified == false`.
3. **Shadow Field Injection**: Creating `/contributions/{id}` with extra field `isAdmin: true` or `verified: true`.
4. **Amount Tampering (Negative/Zero)**: Creating `/contributions/{id}` with `amount: -50000` or `amount: 0`.
5. **Pickup Code Poisoning**: Creating `/contributions/{id}` with `pickupCode: "invalid lowercase!!"` violating `^[A-Z0-9\\-]+$`.
6. **Oversized String DoS**: Creating `/contributions/{id}` with `message` > 240 characters or `donorName` > 100 characters.
7. **Timestamp Forgery**: Creating `/contributions/{id}` with a client-supplied past timestamp (`createdAt != request.time`).
8. **Immutable Field Mutation**: Updating `ownerUid`, `amount`, or `pickupCode` on an existing contribution as a regular user.
9. **Terminal State Bypass**: Attempting to change `pickupStatus` from `'picked_up'` back to `'paid_waiting_pickup'` as a non-admin.
10. **Unauthorized Student Directory Scrape**: Running a collection `list` query on `/students` as a non-admin user.
11. **Unauthorized Student Upload**: Creating or overwriting `/students/{mssv}` as a non-admin user.
12. **Campaign Stats Manipulation**: Decreasing `raisedAmount` or writing invalid negative values to `/campaign/main` as a regular user.
