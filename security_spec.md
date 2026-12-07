# Security Specification — Meu Caixa Simples (RBAC & SuperAdmin)

## 1. Data Invariants
1. **SuperAdmin Authority**: Only verified `iaguedev@gmail.com` holds the `isSuperAdmin()` role. SuperAdmin controls `/admins/{adminId}`, `/appConfig/global`, and all `/users/{userId}` records.
2. **Admin Role Isolation**: Administrators are verified via `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` with `active == true`. Regular users cannot create, modify, or delete `/admins` documents or self-assign `plan` or `status`.
3. **Self-Registration Guard**: When creating `/users/{userId}`, the user must set `status == 'active'`, `plan == 'free'`, and `trialDays == 7` with `createdAt == request.time`. Only SuperAdmin or authorized Admins can change `status`, `plan`, or `trialDays`.
4. **Email Pre-Authorization Isolation (`/authorizedClients`)**: Only SuperAdmin/Admins can list, create, update, or delete `/authorizedClients/{clientId}`. A verified user may `get` only their own deterministic email-keyed document (`clientId == emailKeyForAuth()`).
5. **PII Isolation**: Only the document owner, active Admins, or the SuperAdmin can read `/users/{userId}`. Only the admin themselves or the SuperAdmin can read `/admins/{adminId}`.
6. **Server Timestamps & Strict Keys**: Every write enforces `keys().hasAll(...) && keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, and `request.time` on `createdAt`/`updatedAt`.

## 2. Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Regular user trying to create or modify `/admins/{uid}` to promote themselves.
2. Regular user creating `/users/{uid}` with `plan: 'reseller'`, `status: 'suspended'`, or `trialDays: 365`.
3. Regular user updating their own `/users/{uid}` document to change `plan` to `'pro'` or extend `trialDays`.
4. Non-SuperAdmin user (even an Admin) trying to delete or update `/admins/{otherUid}` or `/appConfig/global`.
5. User with `email: 'iaguedev@gmail.com'` and `email_verified: false` attempting SuperAdmin operations.
6. Unauthenticated read/list of `/users`, `/authorizedClients`, or `/admins`.
7. Admin trying to delete a `/users/{uid}` document (only SuperAdmin can delete user accounts).
8. Regular user listing `/users` or `/authorizedClients`, or probing another email's `/authorizedClients/{otherKey}`.
