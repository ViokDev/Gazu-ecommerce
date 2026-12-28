# Agent Instructions

## 01 Purpose
This file gives AI coding agents (Antigravity, Cursor, Claude Code) the exact context and rules for building the **GAZU** e-commerce platform. Follow these rules in every session.

## 02 Before You Start
- Read `docs/PRD.md` to understand the product scope and out-of-scope boundaries.
- Read `docs/DESIGN_SYSTEM.md` before writing any UI or Tailwind classes.
- Read `docs/ARCHITECTURE.md` before creating files, endpoints, or installing packages.
- Read `docs/SECURITY.md` before modifying backend endpoints, middleware, auth, validation, or handling user data.
- Check existing `frontend/src/components/ui/` components before creating new UI primitives.

## 03 General Rules
- **Frontend:** Always use Next.js App Router, TypeScript, Tailwind CSS, and `shadcn/ui`.
- **Backend:** Always use Golang (`gin` + `pgx/v5`) connecting to the existing `gazu_db` PostgreSQL schema.
- **No Auto-Migrations:** Never run ORM migrations or alter PostgreSQL tables automatically. The user executes SQL manually in DBeaver.
- **Design Fidelity:** Follow `docs/DESIGN_SYSTEM.md` strictly. Use `0px` border radius (`--radius: 0rem`), exact hex codes, `Montserrat` + `Inter`, and `₹` (INR) currency.
- **Scope Discipline:** Only build features listed in `docs/PRD.md`. Ask before adding out-of-scope features.

## 04 Code Guidelines
- Use functional React components with explicit TypeScript interfaces.
- Reuse `shadcn/ui` (`Sheet`, `Dialog`, `Command`, `Accordion`, `Tabs`, `Progress`, `Sonner`, `Skeleton`).
- Always implement loading (`Skeleton`), empty, and error states for every data-fetching view.
- Make every page and drawer fully responsive (mobile-first).
- In Golang, always use parameterized SQL queries (`$1, $2`) and return consistent JSON error messages.

## 05 Security Mandate
- **Mandatory Reading:** Always read and enforce `docs/SECURITY.md` in every session.
- Never hardcode database credentials, `JWT_SECRET`, or API URLs in source code.
- Always read secrets from `backend/.env` and `frontend/.env.local` (never commit `.env`, `.env.local`, `*.pem`, or `*.key`).
- Hash all user passwords with `bcrypt`, enforce strict anti-IDOR ownership checks, and validate all incoming request payloads (including `https://`-only URLs and 1 MB max body size).
- Apply rate limiting, HTTP security headers, safe error handling (no raw PostgreSQL errors on HTTP 500), and bounded pagination (`limit <= 50`).
- Configure CORS in Go strictly for `FRONTEND_URL` (`http://localhost:3000`).

## 06 Useful Commands (Windows PowerShell)
Run commands one per line in Windows PowerShell (do not chain with `&&`):
- **Run Frontend:** `cd frontend` then `npm run dev`
- **Build Frontend:** `cd frontend` then `npm run build`
- **Run Backend:** `cd backend` then `go run main.go`
- **Tidy Go Modules:** `cd backend` then `go mod tidy`

## 07 When Unsure
- Check `docs/PRD.md`, `docs/DESIGN_SYSTEM.md`, and `docs/ARCHITECTURE.md` first.
- Inspect existing handlers/components to match naming and patterns.
- Ask the user before making structural changes or modifying database queries.