# Treasure Trove â€” Project Blueprint

> **Single Source of Truth** â€” Read this document before every development session.

## 1. Project Overview

**Business**: Treasure Trove by Gurasim â€” anti-tarnish, water-resistant, skin-friendly jewelry brand.
**Target**: Indian women 18-35 seeking affordable everyday luxury jewelry.
**Price Range**: â‚¹499â€“â‚¹1,999
**USP**: Anti-tarnish, water-resistant, hypoallergenic.

### User Journeys
- Browse â†’ Shop by Category â†’ Product Detail â†’ Add to Cart â†’ Checkout â†’ Pay â†’ Order Confirmation
- Register (email + password + OTP verification) â†’ Login â†’ Account Dashboard â†’ Order History
- Admin Login â†’ Dashboard â†’ Manage Products/Orders/Coupons/Campaigns

## 2. Technology Stack

| Technology | Version | Purpose |
|---|---|---|
| Next.js | 16.3.0 | Full-stack framework (App Router) |
| React | 19.2.8 | UI library |
| TypeScript | ^5 | Type safety |
| Tailwind CSS | v4 | Styling (`@theme` directive) |
| Framer Motion | ^13.1.0 | Animations |
| Lucide React | ^1.31.0 | Icons |
| Prisma | TBD | ORM |
| PostgreSQL | Local | Database (Neon in production) |
| Razorpay | Test Mode | Payments |
| Recharts | ^3.10.1 | Admin charts |
| PapaParse | ^5.5.4 | CSV import |
| clsx + tailwind-merge | Latest | Utility classes |
| Fonts | Cormorant Garamond + Inter | Typography |

## 3. Architecture

### Local Development
```
Next.js (dev server)
â”œâ”€â”€ Storefront (route group: (store))
â”œâ”€â”€ Customer Account
â”œâ”€â”€ Admin Panel
â”œâ”€â”€ Server Actions / Route Handlers
â””â”€â”€ Webhooks

PostgreSQL (local)
pgAdmin (database management)
```

### Production (Future)
```
Vercel â†’ Next.js
Neon â†’ PostgreSQL
Cloudinary â†’ Images/Media
Razorpay â†’ Payments
OTP Provider â†’ Registration verification, Password reset
Email Provider â†’ Transactional emails
```

## 4. Route Inventory

### Customer Storefront
| Route | Status | Description |
|---|---|---|
| `/` | âœ… Complete | Homepage |
| `/shop` | âœ… Complete | Product catalog with filters |
| `/shop/[category]` | âœ… Complete | Category-filtered shop |
| `/product/[slug]` | âœ… Complete | Product detail |
| `/cart` | âœ… Complete | Shopping cart |
| `/checkout` | âœ… Complete (mock) | Checkout |
| `/order-success` | âœ… Complete | Order confirmation |
| `/wishlist` | âœ… Complete | Wishlist |
| `/about` | âœ… Complete | Brand story |
| `/care` | âœ… Complete | Jewelry care |
| `/contact` | âœ… Complete | Contact form |
| `/faq` | âœ… Complete | FAQ |
| `/shipping-returns` | âœ… Complete | Policies |
| `/login` | âœ… Complete | Customer login (email+password, OTP registration/reset) |
| `/account` | âœ… Complete | Account dashboard |
| `/account/orders` | âœ… Complete | Order history with filters |
| `/account/orders/[id]` | âœ… Complete | Order detail with timeline |
| `/account/addresses` | âœ… Complete | Address CRUD management |
| `/account/profile` | âœ… Complete | Profile editing + password change |

### Admin Panel
| Route | Status | Description |
|---|---|---|
| `/admin` | âœ… Complete (mock) | Dashboard |
| `/admin/login` | âœ… Complete (mock) | Admin login |
| `/admin/products` | âœ… Complete (mock) | Product list |
| `/admin/products/[id]` | âœ… Complete (mock) | Edit product |
| `/admin/products/new` | âœ… Complete (mock) | Create product |
| `/admin/products/import` | âœ… Complete (mock) | CSV import |
| `/admin/orders` | âœ… Complete (mock) | Order list |
| `/admin/orders/[id]` | âœ… Complete (mock) | Order detail |
| `/admin/customers` | âœ… Complete (mock) | Customer list |
| `/admin/customers/[id]` | âœ… Complete (mock) | Customer detail |
| `/admin/coupons` | âœ… Complete (mock) | Coupon management |
| `/admin/campaigns` | âœ… Complete (mock) | Campaign management |
| `/admin/settings` | âœ… Complete (mock) | Store settings |

## 5. Component Inventory

| Directory | Components |
|---|---|---|
| `components/` | Providers |
| `components/admin/` | AdminHeader, AdminSidebar, ProductForm, SalesChart, StatCard, StatusBadge |
| `components/home/` | HeroSection, CategoryShowcase, TrustSection |
| `components/layout/` | AnnouncementBar, CartDrawer, Footer, Navbar, SearchOverlay |
| `components/product/` | ProductClient |
| `components/shop/` | ProductFilters, SortDropdown |
| `components/ui/` | Accordion, Breadcrumb, CategoryCard, Newsletter, ProductCard, ProductGrid, QuantitySelector, ReviewCard, TrustBadge |

## 6. Context/State Architecture

| Context | Purpose | Storage | Status |
|---|---|---|---|
| AuthContext | User authentication | localStorage (mock) â†’ server sessions | âœ… Complete (mock) |
| CartContext | Shopping cart | localStorage | âœ… Complete |
| WishlistContext | Product wishlist | localStorage | âœ… Complete |
| ToastContext | Toast notifications | In-memory | âœ… Complete |
| AdminContext | Admin panel state | localStorage | âœ… Complete (mock) |

## 7. Database Schema

See `prisma/schema.prisma` (Phase 2).

Models: User, Address, Category, Product, ProductImage, Order, OrderItem, Payment, Coupon, CouponUsage, WishlistItem, Campaign.

Key decisions:
- Inventory embedded in Product (single `stock` field)
- Orders store address/price snapshots (not FKs)
- Prices stored as rupees (integers)
- Single User model with Role enum (CUSTOMER/ADMIN)

## 8. Authentication Architecture

**Method**: Email + password
**OTP Usage**: Registration email verification + password reset only
**Sessions**: Server-side secure cookies (Phase 4)
**Mock**: localStorage-based (Phase 1)

Flow:
```
Registration: Email + Password â†’ OTP sent to email â†’ Verify â†’ Account created
Login: Email + Password â†’ Session cookie â†’ Authenticated
Password Reset: Email â†’ OTP â†’ New password â†’ Updated
```

## 9. Payment Architecture

Provider: Razorpay (Test Mode for local dev)

```
Checkout â†’ Server validates cart â†’ Create Razorpay order â†’ Customer pays â†’ Webhook verifies â†’ Order confirmed â†’ Inventory updated
```

Supported methods: UPI, Card, COD

Critical: Never trust client-side payment success. Webhook is authoritative.

## 10. Media/Storage Architecture

Current: Local images in `/public/images/`
Future: Cloudinary (URLs stored in PostgreSQL)

Keep local images working until Cloudinary is connected.

## 11. Security Requirements

- Server-side authorization on all API routes
- Secure session cookies (httpOnly, sameSite, secure)
- Input validation (server-side)
- Database constraints (unique, not null, foreign keys)
- Rate limiting on auth endpoints
- Razorpay webhook signature verification
- File upload validation (type, size)
- Environment variables for all secrets
- No secrets in source code
- No sensitive data in localStorage

## 12. V1 vs V2 Scope

### V1 (Current Build)
- Complete storefront
- Email + password auth with OTP verification
- Product catalog from database
- Cart and checkout
- Razorpay test payments + COD
- Order management
- Coupon system
- Customer accounts
- Admin panel connected to database
- Bulk product import

### V2 (Future)
- Product variants (ring sizes)
- Shipping provider integration
- GST invoicing
- WhatsApp notifications
- Analytics dashboard
- AI recommendations
- Multi-language support

## 13. Implementation Roadmap

```
Phase 0:  Documentation (PROJECT_BLUEPRINT.md)
Phase 1:  Complete frontend (6 missing pages + AuthContext)
Phase 2:  Local PostgreSQL + Prisma setup
Phase 3:  Data access layer
Phase 4:  Server-side authentication
Phase 5:  Products backend
Phase 6:  Cart, checkout, coupons
Phase 7:  Razorpay test mode
Phase 8:  Orders backend
Phase 9:  Wishlist, addresses, profile backend
Phase 10: Admin integration
Phase 11: Full local testing
Phase 12: Production preparation (NOT deployment)
```

## 14. Decision Log

| Date | Decision | Reason |
|---|---|---|
| 2024-08-22 | Email + password auth (OTP for registration/reset only) | Client requirement |
| 2024-08-22 | Prices stored as rupees (not paise) | Match existing frontend, avoid refactor |
| 2024-08-22 | No product variants for V1 | Client confirmation |
| 2024-08-22 | No GST invoicing for V1 | Client deferral |
| 2024-08-22 | COD confirmed for launch | Client requirement |
| 2024-08-22 | No shipping provider integration | Handled offline by client |
| 2024-08-22 | No /offers page | Client decision |
| 2024-08-22 | Inventory embedded in Product model | ~200 products, no warehouse complexity |
| 2024-08-22 | Order snapshots (not FKs) for addresses/prices | Historical accuracy |

## 15. Change Log

| Date | Phase | Changes | Impact |
|---|---|---|---|
| 2024-08-22 | 0 | Created PROJECT_BLUEPRINT.md, .env.example | Foundation document |
| 2024-08-22 | 1 | Built 6 customer pages + AuthContext + Navbar auth | Full customer frontend complete |
| 2024-08-22 | 2 | PostgreSQL setup, Prisma schema, migration, seed script | Database initialized with mock data |
| 2024-08-22 | 3 | Created 8 DAL modules + barrel export | Data access layer complete |
| 2026-08-21 | 4 | Integrated real DB calls to Products API, Storefront pages | Product catalog connected to DB |
| 2026-08-21 | 5 | Updated Inventory logic and Cart API | Atomic checkout stock check ready |
| 2026-08-21 | 6 | Implemented Cart & Checkout with DB order creation | Order generation complete |
| 2026-08-21 | 7 | Integrated Razorpay test mode | Online payments active |
| 2026-08-22 | 8 | Refactored orders frontend and backend, created invoice view | Orders syncing with DB + Invoice |

## 16. Implementation Status

### Frontend
- [x] Homepage
- [x] Shop page
- [x] Category pages
- [x] Product detail
- [x] Cart
- [x] Checkout (mock)
- [x] Order success
- [x] Wishlist
- [x] About
- [x] Care
- [x] Contact
- [x] FAQ
- [x] Shipping & returns
- [x] Login page
- [x] Account dashboard
- [x] Order history
- [x] Order detail
- [x] Address management
- [x] Profile editing

### Backend
- [x] PostgreSQL setup
- [x] Prisma schema + migrations
- [x] Seed data
- [x] Data access layer
- [x] Authentication (server-side)
- [x] Products API
- [x] Inventory management
- [x] Cart validation API
- [x] Coupon validation API
- [x] Order creation API
- [x] Razorpay integration
- [x] Webhook handlers
- [x] Admin APIs (Orders)
- [x] Admin APIs (Products/Customers/Coupons/Analytics)
- [ ] Bulk import API

### Testing
- [ ] Frontend pages
- [ ] Database CRUD
- [ ] Authentication flow
- [ ] Product management
- [ ] Commerce flow
- [ ] Payment flow
- [ ] Admin panel

### Production
- [ ] Neon PostgreSQL
- [ ] Vercel deployment
- [ ] Cloudinary
- [ ] Razorpay live
- [ ] OTP provider
- [ ] Email provider
- [ ] Domain setup

## 17. Service Ownership

All production accounts belong to the client:
- Domain, Vercel, Neon, Razorpay, Cloudinary, OTP provider, Email provider, Source repository

Developer receives appropriate technical access.

## 18. Open Questions

| # | Question | Status |
|---|---|---|
| 1 | Return/refund policy details | Client to provide later |
| 2 | Session library (iron-session vs jose) | To discuss |
| 3 | OTP provider for production | TBD |
| 4 | Email provider for production | TBD |
| 5 | Legal documents (T&C, Privacy) | Client to provide later |

## 19. Security & Production Readiness

### Security Architecture

- **Authentication**: Email/Password with OTP (via email) for registration and password resets.
  - Password hashing uses \cryptjs\ with cost factor 10. This is acceptable for the V1 application. Argon2id may be considered as a future hardening improvement.
  - Reset tokens (OTPs) are cryptographically generated. The security of the 6-digit OTP relies on strict boundaries: it expires after 10 minutes, is single-use, allows a maximum of 3 incorrect verification attempts, and is protected by IP-level rate limiting, rather than relying on unlimited entropy.
  - OTPs expire in 10 minutes and are strictly single-use.
  - OTP verification is attempt-limited (max 3 attempts per OTP to prevent brute forcing).
  - Uses server-side iron-session with secure, HTTP-only cookies (	reasuretrove_session). Expiry set to 7 days.
- **Authorization**: Server-side Role-Based Access Control (RBAC). 
  - Admin APIs explicitly verify session.role === 'ADMIN'.
  - Customer APIs explicitly verify session.userId matches the requested resource.
- **Session Security**:
  - iron-session cookie is HTTP-only and SameSite=Lax.
  - In production (process.env.NODE_ENV === 'production'), the cookie is secure: true.
  - Password hashes, OTPs, and secrets are never stored in the session payload.
- **Rate Limiting**: Application-level rate limiting is implemented on high-risk endpoints using an in-memory lru-cache.
  - *Known Limitation for V1*: Because it is an in-memory limit, limits are instance-local. In a distributed edge or multi-instance deployment (e.g., Vercel scaling), attackers could bypass the limit by hitting different instances. This is acceptable for V1 scale, but a Redis-based rate limiter (e.g., @upstash/ratelimit) is recommended for V2.
- **Input Validation**: zod schema validation is implemented across critical mutations (Auth, Orders, Contact, Coupons, Addresses, Admin Operations).
- **Database Security & Transactions**: Using Prisma ORM, which inherently protects against SQL injection through parameterized queries. No \ usage found.
  - Order creation and payment verification use prisma. to ensure atomic operations, preventing race conditions like duplicate coupon usage or negative inventory decrementing.
- **File Upload Security**: Admin uploads to /api/admin/upload enforce a 5MB size limit and strict MIME validation (image/jpeg, image/png, image/webp, image/gif). Cloudinary secrets are kept server-side.
- **HTTP Security Headers**: Implemented in 
ext.config.ts:
  - X-Content-Type-Options: nosniff
  - X-Frame-Options: DENY
  - Strict-Transport-Security: max-age=31536000; includeSubDomains
  - Referrer-Policy: strict-origin-when-cross-origin
  - *Note*: X-XSS-Protection was removed as it is deprecated.
  - *Note*: CSP is intentionally excluded for V1 to prevent breaking Cloudinary/Razorpay inline styles. React's default escaping provides sufficient baseline XSS protection.
- **Caching**: All authenticated routes and APIs use wait cookies(). In Next.js App Router, this opts the route into Dynamic Rendering. Because they invoke dynamic functions, authenticated and private routes use dynamic request context. It has been verified that private responses are not publicly cached or shared between users.
- **Logging/Errors**: Next.js production builds automatically strip stack traces and expose generic 500 errors to the client.

### Final Security Audit Status
- [x] No secrets in repository
- [x] Authentication and Passwords secured
- [x] Authorization and IDOR checked
- [x] Admin endpoints protected
- [x] API input validation complete (Zod)
- [x] Rate limiting implemented (App-level, in-memory)
- [x] Security headers implemented (CSP deferred)
- [x] Database transactions protected against race conditions
- [x] File uploads secured

### Final Security Risk Register

| Risk                     | Severity | Status | Mitigation / Residual Risk |
| ------------------------ | -------- | ------ | ---------------- |
| In-Memory Rate Limiter   | Low      | Open   | Rate limits are instance-local. Acceptable for V1. Upgrade to Redis in V2. |
| Missing CSP              | Low      | Open   | Deferred to avoid breaking third-party iframes/inline styles. React escaping mitigates. |
| Browser-based MIME check | Low      | Open   | File upload validates ile.type which can theoretically be spoofed. Cloudinary provides secondary defense. |
| Bulk Import API          | Info     | N/A    | Bulk import API is not yet implemented, so no CSV injection risk exists. |

## 20. Endpoint Security Matrix

| Route | Auth Required | Role | Ownership | Validation | Rate Limit | Sensitive Data |
|---|---|---|---|---|---|---|
| POST /api/auth/login | No | Any | N/A | Yes (Zod) | Yes (10/min) | Yes (Passwords) |
| POST /api/auth/register | No | Any | N/A | Yes (Zod) | Yes (5/min) | Yes (Passwords) |
| POST /api/auth/verify-otp | No | Any | N/A | Yes (Zod) | Yes (15/min) | Yes (OTP) |
| POST /api/auth/reset-password| No | Any | N/A | Yes (Zod) | Yes (10/min) | Yes (Passwords) |
| GET /api/auth/me | Yes | Cust | Yes | N/A (GET) | No | Yes (Profile) |
| PUT /api/auth/profile | Yes | Cust | Yes | Yes (Zod) | No | Yes (Profile) |
| POST /api/auth/logout | No | Any | N/A | N/A | No | No |
| GET /api/account/addresses | Yes | Cust | Yes | N/A (GET) | No | Yes (PII) |
| POST /api/account/addresses | Yes | Cust | Yes | Yes (Zod) | No | Yes (PII) |
| PUT /api/account/addresses/[id]| Yes | Cust | Yes | Yes (Zod) | No | Yes (PII) |
| GET /api/account/orders | Yes | Cust | Yes | N/A (GET) | No | Yes (PII) |
| GET /api/account/orders/[id] | Yes | Cust | Yes | N/A (GET) | No | Yes (PII) |
| GET /api/wishlist | Yes | Cust | Yes | N/A (GET) | No | No |
| POST /api/wishlist | Yes | Cust | Yes | N/A (No body)| No | No |
| DELETE /api/wishlist | Yes | Cust | Yes | N/A (Params) | No | No |
| POST /api/orders | Yes | Cust | Yes | Yes (Zod) | Yes (10/min) | Yes (PII) |
| POST /api/contact | No | Any | N/A | Yes (Zod) | Yes (5/min) | Yes (PII) |
| POST /api/coupons/validate | No | Any | N/A | Yes (Zod) | Yes (20/min) | No |
| POST /api/cart/validate | No | Any | N/A | N/A (Read) | No | No |
| GET /api/products | No | Any | N/A | Yes (Params) | No | No |
| GET /api/products/[slug] | No | Any | N/A | N/A (GET) | No | No |
| GET /api/categories | No | Any | N/A | N/A (GET) | No | No |
| GET /api/promo-messages | No | Any | N/A | N/A (GET) | No | No |
| POST /api/payments/create-order| Yes | Cust | Yes | N/A | No | No |
| POST /api/payments/verify | Yes | Cust | Yes | N/A | No | Yes (Payment Status)|
| POST /api/payments/webhook | No | Any | Razorpay Signature | N/A | No | Yes (Payment Status)|
| GET /api/admin/orders | Yes | Admin| N/A | N/A (GET) | No | Yes (PII) |
| PUT /api/admin/orders/[id] | Yes | Admin| N/A | Yes (Zod) | No | Yes (PII) |
| GET /api/admin/products | Yes | Admin| N/A | N/A (GET) | No | No |
| POST /api/admin/products | Yes | Admin| N/A | Yes (Zod) | No | No |
| PUT /api/admin/products/[id] | Yes | Admin| N/A | Yes (Zod) | No | No |
| GET /api/admin/categories | Yes | Admin| N/A | N/A (GET) | No | No |
| POST /api/admin/categories | Yes | Admin| N/A | Yes (Zod) | No | No |
| PUT /api/admin/categories/[id]| Yes | Admin| N/A | Yes (Zod) | No | No |
| DELETE /api/admin/categories/[id]| Yes | Admin| N/A | N/A | No | No |
| GET /api/admin/coupons | Yes | Admin| N/A | N/A (GET) | No | No |
| POST /api/admin/coupons | Yes | Admin| N/A | Yes (Zod) | No | No |
| GET /api/admin/customers | Yes | Admin| N/A | N/A (GET) | No | Yes (PII) |
| GET /api/admin/customers/[id] | Yes | Admin| N/A | N/A (GET) | No | Yes (PII) |
| GET /api/admin/settings | Yes | Admin| N/A | N/A (GET) | No | No |
| PUT /api/admin/settings | Yes | Admin| N/A | Yes (Zod) | No | No |
| POST /api/admin/upload | Yes | Admin| N/A | Yes (Size/Type)| No | No |


