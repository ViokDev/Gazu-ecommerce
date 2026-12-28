# Architecture

## 01 System Overview
`Client (Browser / Mobile)` → `Next.js App Router Frontend (Port 3000)` → `Golang Gin REST API (Port 8080)` → `PostgreSQL Database (gazu_db via pgx/v5)`

## 02 Tech Stack
| Area | Tool |
| :--- | :--- |
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS |
| **UI Components** | shadcn/ui (New York / Neutral, `--radius: 0rem`), Lucide React |
| **Backend API** | Golang (`gin-gonic/gin`, `gin-contrib/cors`, `joho/godotenv`) |
| **Database** | PostgreSQL (`gazu_db`), managed manually via DBeaver |
| **DB Driver** | `jackc/pgx/v5` (pgxpool — raw parameterized SQL, no auto-ORM migrations) |
| **Auth** | JWT (`golang-jwt/jwt/v5`) + Bcrypt (`golang.org/x/crypto/bcrypt`) |

## 03 Project Structure
```text
Gazu/
├── docs/
│   ├── PRD.md                 # Product requirements & scope
│   ├── DESIGN_SYSTEM.md       # Visual tokens, colors, typography
│   └── ARCHITECTURE.md        # System & folder structure
├── AGENTS.md                  # AI coding agent rules
├── backend/
│   ├── .env                   # PORT, DATABASE_URL, JWT_SECRET, FRONTEND_URL
│   ├── go.mod
│   ├── main.go                # Entry point, CORS, route registration
│   ├── config/                # DB pool connection (pgxpool)
│   ├── middleware/            # JWT auth middleware (optional & required)
│   ├── models/                # Go structs matching the 12 PostgreSQL tables
│   └── handlers/              # Auth, Products, Cart, Wishlist, Orders, Returns
└── frontend/
    ├── .env.local             # NEXT_PUBLIC_API_URL=http://localhost:8080/api
    ├── package.json
    └── src/
        ├── app/               # Next.js App Router pages (/, /shop, /product/[slug], /checkout, /track, /account)
        ├── components/
        │   ├── ui/            # shadcn/ui primitives
        │   ├── layout/        # AnnouncementBar, Navbar, CheckoutNavbar, Footer
        │   ├── home/          # Hero, CategoryStrip, CampaignBanner, ValueProps, BestOfGazu
        │   ├── drawers/       # CartDrawer, WishlistDrawer, SearchOverlay, MobileMenu
        │   └── modals/        # AuthModal, SizeGuideModal, ReturnModal, HelpModal, AppModal
        ├── context/           # CartContext, AuthContext, WishlistContext
        ├── lib/               # API client (fetch wrapper), formatters (formatINR)
        └── types/             # TypeScript interfaces matching Go JSON responses
```

## 04 Data Flow
1. **User Action:** User interacts with Next.js UI (e.g., filters catalog, adds variant to cart, submits 3-step checkout).
2. **API Request:** Frontend calls `NEXT_PUBLIC_API_URL` (`http://localhost:8080/api/...`) with `Authorization: Bearer <token>` (if logged in) or `X-Session-ID` (for guest cart).
3. **Backend Processing:** Go Gin handler validates input, executes parameterized SQL queries via `pgxpool` against PostgreSQL `gazu_db`.
4. **Response:** Go returns structured JSON (`200 OK`, `201 Created`, or `4xx/5xx` error).
5. **UI Update:** Next.js updates React context/state and triggers `Sonner` toast feedback.

## 05 Core API Endpoints (Go Backend)
- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- **Catalog:** `GET /api/categories`, `GET /api/products` (supports `?category=&collection=&size=&maxPrice=&sort=&search=`), `GET /api/products/:slug`
- **Cart & Promo:** `GET /api/cart`, `POST /api/cart`, `PATCH /api/cart/:id`, `DELETE /api/cart/:id`, `POST /api/promo/validate`
- **Wishlist:** `GET /api/wishlist`, `POST /api/wishlist/toggle`
- **Orders & Tracking:** `POST /api/orders`, `GET /api/orders` (user history), `GET /api/orders/track?order_number=&email=`
- **Post-Purchase:** `POST /api/returns`, `POST /api/stock-notifications`

## 06 Scalability
- Keep Go handlers thin and SQL queries strictly parameterized to prevent SQL injection.
- Keep Next.js features modular (one component, one responsibility) and reuse `shadcn/ui` primitives.
- Do not introduce ORMs (like GORM) or extra databases; PostgreSQL schema is manually maintained in DBeaver.