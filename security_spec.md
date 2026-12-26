# Security Specification — FENIX JOD BGMI 1v1 TDM Platform

## Data Invariants
1. **Verified Customer Counting**: `stats/public.verifiedCustomers` can only increment by `+1` in the same atomic batch that creates a new verified `users/{uid}` document (`email_verified == true` and `!exists(/users/$(uid))`). Visitors, anonymous sessions, and unverified registrations never increment the count.
2. **PII Isolation**: User email addresses and verification metadata live strictly in `users/{uid}/private/account`, accessible only to `isOwner(uid)` or `isAdmin()`.
3. **Room Credential Vault**: Custom Room ID and Password live strictly in `matches/{matchId}/secrets/room`. Read access requires `isAdmin()` OR (`request.auth.token.email_verified == true` AND `request.auth.uid` is `player1Uid` or `player2Uid` on the parent match document).
4. **Global Uniqueness Locks**: `usernames/{usernameLower}` and `bgmiIds/{bgmiId}` prevent duplicate registrations atomically.
5. **Independent Admin RBAC**: No public write access to `admins/{uid}`. Admin privileges require either the verified bootstrapped admin email (`samaksh1012@gmail.com` with `email_verified == true`) or an existing record in `admins/{uid}`.
6. **Immutable Audit Trail**: `auditLogs` can only be read or created by verified admins and never updated or deleted.
7. **Free-Entry Integrity**: Zero payment, wallet, UPI, or UTR fields exist in any schema.

## Dirty Dozen Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Identity Spoofing on Profile Create**: Creating `users/victimUid` while authenticated as `attackerUid`.
2. **Stat Forgery on Profile Create**: Creating `users/me` with `wins: 99`, `points: 5000`, or `status: 'admin'`.
3. **Self-Privilege Escalation**: Creating `admins/me` with `role: 'super_admin'`.
4. **Shadow Field Update**: Updating `users/me` with an extra field `{ isVerifiedCustomer: false, adminBypass: true }`.
5. **Email Spoofing Attack**: Accessing admin collections with matching email string when `request.auth.token.email_verified == false`.
6. **Cross-User PII Leak**: Reading `users/otherUid/private/account` as a non-admin player.
7. **Room Credential Snooping**: Reading `matches/m1/secrets/room` as a spectator or unregistered player.
8. **Room Credential List Scraping**: Running `list` on `matches/m1/secrets`.
9. **Unauthorized Match Result Forgery**: A player calling `update` on `matches/m1` to set `winnerUid` to themselves.
10. **Fake Customer Count Inflation**: Calling `update` on `stats/public` with `verifiedCustomers: 99999` outside a new verified registration batch.
11. **Support Ticket Snooping**: Reading or listing another player's `supportTickets` documents.
12. **Audit Log Tampering**: Updating or deleting an existing `auditLogs` document as anyone, including admin.
