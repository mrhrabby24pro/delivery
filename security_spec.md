# Security Specification: Shared Delivery Dispatch Board

## 1. Data Invariants
- Every document in `/deliveries/{deliveryId}` must have a valid alphanumeric/hyphen ID (`^[a-zA-Z0-9_\-]+$`, max 128 chars) matching `incoming().id == deliveryId`.
- `outletName` must strictly belong to the 9 authorized outlets (`Glomac`, `Putrajaya`, `Setiwangsa`, `Wangsa Maju`, `Permaisuri`, `Hulu Langat`, `Box Park`, `KL Sentral`, `Tunjong`).
- `vehicleType` must strictly belong to the 6 authorized vehicle types (`Motorcycle`, `Car`, `Pickup 4x4`, `Van 7 Feet`, `Van 9 Feet`, `Lori`).
- `driverName` must be a non-empty string (`1..120` chars) and `vehicleNumber` must be a non-empty string (`2..24` chars).
- `dateKey` must match `^[0-9]{4}-[0-9]{2}-[0-9]{2}$` (`10` chars).
- `serverCreatedAt` and `updatedAt` must equal `request.time` on creation; `id`, `createdAt`, and `serverCreatedAt` are immutable on update, and `updatedAt` must equal `request.time` on update.
- No extra shadow keys are permitted (`keys().hasAll(...) && keys().hasOnly(...)` on create; `affectedKeys().hasOnly(...)` on update).

## 2. Adversarial Payloads ("Dirty Dozen")
1. Missing required field (`driverName` omitted) -> `PERMISSION_DENIED`
2. Extra shadow field (`isAdmin: true`) on create -> `PERMISSION_DENIED`
3. Invalid `outletName` not in enum (`Unknown Outlet`) -> `PERMISSION_DENIED`
4. Invalid `vehicleType` not in enum (`Helicopter`) -> `PERMISSION_DENIED`
5. Oversized `driverName` (> 120 chars) -> `PERMISSION_DENIED`
6. Empty `vehicleNumber` (0 chars) -> `PERMISSION_DENIED`
7. Malformed `dateKey` (`12/12/2026`) -> `PERMISSION_DENIED`
8. Spoofed `serverCreatedAt` not equal to `request.time` -> `PERMISSION_DENIED`
9. Malicious path ID (`../etc/passwd` or >128 chars) -> `PERMISSION_DENIED`
10. Update mutating immutable `serverCreatedAt` or `id` -> `PERMISSION_DENIED`
11. Update adding unallowed field via `affectedKeys` -> `PERMISSION_DENIED`
12. Access to any unspecified collection (`/admin/secret`) -> `PERMISSION_DENIED`
