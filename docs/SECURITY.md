# GAZU Security Policy & Hardening Standards

This document defines the mandatory security architecture, controls, and coding rules for the **GAZU** e-commerce platform (`Next.js App Router` + `Golang Gin` + `PostgreSQL`). Every contributor and AI coding agent must follow these rules when modifying backend or frontend code.

---

## 01 Authentication & Session Rules
- **Password Hashing:** All user passwords must be hashed using `bcrypt` (`golang.org/x/crypto/bcrypt`, minimum `bcrypt.DefaultCost`). Never store, log, or return plaintext passwords or `password_hash` (`json:"-"`).
- **JWT Signing & Verification:**
  - Tokens are signed with **HS256** (`jwt.SigningMethodHS256`) using `JWT_SECRET` loaded exclusively from environment variables.
  - Token verification (`RequireAuth` and `OptionalAuth`) must explicitly assert `*jwt.SigningMethodHMAC` to prevent algorithm confusion (`alg=none` or RS256/HS256 swap) attacks.
  - Tokens carry `user_id`, `role`, `iat`, and `exp` (7-day TTL in v1).
- **Protected vs. Optional Auth Routes:**
  - Member-only endpoints (`/api/auth/me`, `/api/auth/profile`, `/api/addresses/*`, `/api/wishlist/*`, `/api/cart/merge`, `GET /api/orders`, `GET /api/returns`) must use `middleware.RequireAuth`.
  - Guest-capable endpoints (`/api/cart/*`, `/api/orders/checkout`, `GET /api/orders/:orderNumber`, `POST /api/returns`, `POST /api/support`) use `middleware.OptionalAuth` and enforce explicit ownership or email verification rules.
- **Guest Cart Sessions:** Guest cart operations rely on the `X-Session-ID` header (client-generated UUID). Never allow a caller without either a valid JWT or a non-empty `X-Session-ID` to read or mutate cart items.

---

## 02 Rate Limiting (Anti-Brute-Force & Anti-Abuse)
- All public authentication, lookup, and write-heavy endpoints must be protected by the concurrent-safe in-memory per-IP rate limiter (`internal/middleware/ratelimit.go`), backed by `sync.Mutex` and periodic stale-entry cleanup to prevent memory leaks.
- Exceeded limits must immediately abort with **HTTP `429 Too Many Requests`** and a safe JSON error message (`{"error": "too many requests, please try again later"}`).
- **Mandatory Limits:**
  - `POST /api/auth/login` & `POST /api/auth/register`: **max 5 requests/minute per IP**
  - `POST /api/orders/track`: **max 10 requests/minute per IP**
  - `POST /api/promo/validate`: **max 10 requests/minute per IP**
  - `POST /api/returns`: **max 10 requests/minute per IP**
  - `POST /api/support`: **max 10 requests/minute per IP**
  - `POST /api/stock-notifications`: **max 10 requests/minute per IP**

---

## 03 Anti-IDOR & Authorization Rules
Every resource read, update, or delete must enforce ownership at both the handler and SQL query levels:
- **Saved Addresses (`PUT/DELETE /api/addresses/:id`):** Always extract `user_id` from the verified JWT context and scope SQL `SELECT` / `UPDATE` / `DELETE` queries with `WHERE id = $1 AND user_id = $2`. Never trust a `user_id` sent in the request body.
- **Shopping Cart (`PATCH/DELETE /api/cart/items/:id`):** Always resolve ownership via `ResolveCartOwner` (`user_id` from JWT or `session_id` from `X-Session-ID`) and enforce ownership in SQL (`WHERE id = $1 AND (user_id = $2 | session_id = $2)`).
- **Order Lookup (`GET /api/orders/:orderNumber`):** Regardless of whether the order belongs to a registered user or a guest (`user_id IS NULL`), never return order details unless:
  1. The caller is authenticated via JWT AND `order.UserID == loggedInUserID`, **OR**
  2. The caller supplies `?email=` matching `order.CustomerEmail` case-insensitively.
  If neither condition holds, return **HTTP `403 Forbidden`** (or `404`). Never allow unauthenticated enumeration of order numbers without email verification.
- **Order Tracking (`POST /api/orders/track`):** Requires both `order_number` and `email` matching `customer_email` case-insensitively.
- **Returns (`POST /api/returns`, `GET /api/returns`):**
  - `GET /api/returns` is restricted to `WHERE r.user_id = $1` from JWT.
  - `POST /api/returns` must verify order ownership (`user_id` from JWT matching `orders.user_id`, or `email` matching `orders.customer_email`), verify `order_item_id` belongs to `order_id`, verify `order_status == 'delivered'`, and enforce the **15-day return window**.
- **Wishlist (`GET /api/wishlist`, `POST /api/wishlist/toggle`):** Strictly scoped to `user_id` from JWT.

---

## 04 Server-Side Validation & Business Integrity
- **SQL Injection Prevention:** Always use parameterized queries (`$1, $2, ...`) via `jackc/pgx/v5`. Never concatenate user input into SQL strings. Never use ORMs or auto-migrations.
- **Payload Size Limits:** Limit incoming request bodies globally to **1 MB** (`1 << 20` bytes) using `http.MaxBytesReader` (and `ContentLength` check) to prevent memory exhaustion / DoS payloads. Return HTTP `413 Request Entity Too Large` when exceeded.
- **Server-Authoritative Pricing & Totals:** Never trust prices, discounts, shipping fees, or totals sent by the client. Always compute item unit prices, promo discounts, free-delivery thresholds (₹999), and stock deductions inside an atomic PostgreSQL transaction (`FOR UPDATE`).
- **URL Validation (`proof_image_url`):** When `proof_image_url` is provided on `POST /api/returns`, parse and validate that the URL scheme is strictly `https://` with a non-empty host. Reject `http://`, `javascript:`, `data:`, `file:`, or malformed URLs with HTTP `400 Bad Request`.
- **HTTP Server Timeouts:** Configure explicit `http.Server` timeouts in `cmd/server/main.go`:
  - `ReadTimeout: 10 * time.Second`
  - `WriteTimeout: 15 * time.Second`
  - `IdleTimeout: 60 * time.Second`

---

## 05 Secrets & Environment Management
- **Zero Hardcoded Secrets:** Never hardcode `DATABASE_URL`, `JWT_SECRET`, API keys, or credentials in Go or TypeScript source files.
- **Fail-Fast Startup:** Backend startup (`config.Load()`) must fail immediately if `DATABASE_URL` or `JWT_SECRET` is missing.
- **CORS Policy:** Configure CORS in Go strictly for `FRONTEND_URL` (e.g. `http://localhost:3000`) with explicit allowed methods and headers (`Origin`, `Content-Type`, `Accept`, `Authorization`, `X-Session-ID`).
- **Git Hygiene:**
  - `.env`, `.env.local`, `.env.*.local`, `*.pem`, and `*.key` must be ignored in root, `backend/`, and `frontend/` `.gitignore` files.
  - Commit only safe placeholder templates (`backend/.env.example`, `frontend/.env.example`) with zero real passwords or secrets.

---

## 06 HTTP Security Headers & Release Mode
- Support `GIN_MODE` from environment (`debug` in local development, `release` in production).
- Apply global HTTP security headers middleware (`internal/middleware/security.go`) on every API response:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains` (enabled when `GIN_MODE=release`)

---

## 07 Error Handling & Safe Logging
- **No Raw Database/Internal Errors to Clients:** Never return raw `err.Error()` from PostgreSQL, `pgx`, or internal Go packages in HTTP `500` responses. Always return a generic JSON message (`{"error": "Internal server error"}`) to the client.
- **Safe Internal Logging:** Log unexpected server errors internally (method, path, error) for diagnostics, and **never** log request bodies, passwords, `password_hash`, `Authorization` headers, or raw JWT tokens.
- **Validation Errors:** Return HTTP `400` with concise, user-safe validation messages without leaking internal struct names or stack traces.

---

## 08 Upload & Pagination Policy
- **Uploads:** Arbitrary binary file uploads are out of scope in v1. Any external image reference (such as return proof images) must be an `https://` URL.
- **Pagination:** List endpoints (`GET /api/products`, `GET /api/orders`, `GET /api/returns`) must support `?page=1&limit=20` with:
  - Default `page = 1`, minimum `1` (invalid values return HTTP `400`).
  - Default `limit = 20`, minimum `1`, **maximum `50`** (values `> 50` are clamped to `50`; non-numeric or `< 1` return HTTP `400`).
  - Backwards-compatible JSON envelope keeping the array under `"data"` and pagination metadata under `"meta": {"page", "limit", "total", "total_pages"}`.
