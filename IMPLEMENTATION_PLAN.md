# Treasure Trove — Full-Stack Implementation Plan (Revised)

> [!IMPORTANT]
> **Scope Change**: This plan now includes building the **complete local backend** phase by phase, not just frontend + documentation. Production deployment remains a separate future phase.

---

## Architecture Overview

```
LOCAL DEVELOPMENT                          PRODUCTION (LATER)
─────────────────                          ──────────────────
Next.js (dev server)          →            Vercel
Local PostgreSQL              →            Neon PostgreSQL
Prisma ORM                    →            Prisma ORM (same schema)
Razorpay TEST mode            →            Razorpay LIVE mode
Local file placeholders       →            Cloudinary
Mock OTP (any 6 digits)       →            Real OTP provider
Console email logs            →            Real email provider
```

---

## Repository Audit Summary (Already Complete)

### What Exists (28 routes, 27 components, 4 contexts, 6 data files)

**Customer Storefront (14 routes):** Homepage, Shop, Shop/[category], Product/[slug], Cart, Checkout, Order Success, Wishlist, About, Care, Contact, FAQ, Shipping & Returns — **all complete**

**Admin Panel (14 routes):** Dashboard, Login, Products, Products/[id], Products/new, Products/import, Orders, Orders/[id], Customers, Customers/[id], Coupons, Campaigns, Settings — **all complete (mock data)**

**State Management:** CartContext, WishlistContext, ToastContext, AdminContext — **all using localStorage**

**What's Missing:**
- ❌ Customer Login (`/login`)
- ❌ Account Dashboard (`/account`)
- ❌ Order History (`/account/orders`)
- ❌ Order Detail (`/account/orders/[id]`)
- ❌ Addresses (`/account/addresses`)
- ❌ Profile (`/account/profile`)
- ❌ AuthContext
- ❌ Any backend / API / database
- ❌ `PROJECT_BLUEPRINT.md`

---

## Phased Implementation Roadmap

### Phase 0 — Documentation
**Create `PROJECT_BLUEPRINT.md` + `.env.example`**

| Action | File | Description |
|---|---|---|
| NEW | `PROJECT_BLUEPRINT.md` | Master documentation (all 22 sections from your spec) |
| NEW | `.env.example` | Documented env var template |

---

### Phase 1 — Auth Infrastructure + Missing Frontend Pages
**Build the 6 missing customer pages + AuthContext**

| Action | File | Description |
|---|---|---|
| NEW | `src/context/AuthContext.tsx` | Mock auth with abstracted interface (login, verifyOtp, logout, updateProfile). Uses localStorage temporarily but interface designed for server sessions |
| NEW | `src/data/customer/orders.ts` | Customer-facing mock orders (re-exports subset of admin orders) |
| NEW | `src/data/customer/addresses.ts` | Mock saved addresses |
| NEW | `src/app/(store)/login/page.tsx` | Login page: phone/email → OTP simulation |
| NEW | `src/app/(store)/account/layout.tsx` | Account layout with sidebar (desktop) / tabs (mobile), auth guard |
| NEW | `src/app/(store)/account/page.tsx` | Dashboard: welcome, recent orders, stats, quick links |
| NEW | `src/app/(store)/account/orders/page.tsx` | Order history with status filters |
| NEW | `src/app/(store)/account/orders/[id]/page.tsx` | Order detail with timeline, products, pricing, actions |
| NEW | `src/app/(store)/account/addresses/page.tsx` | Address CRUD with modal form |
| NEW | `src/app/(store)/account/profile/page.tsx` | Profile editing |
| MODIFY | `src/components/Providers.tsx` | Add AuthProvider |
| MODIFY | `src/components/layout/Navbar.tsx` | User icon shows auth state |

**Auth abstraction design:**
```typescript
// Interface designed for future server-side implementation
interface AuthContextType {
  user: AuthUser | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (identifier: string) => Promise<void>     // sends OTP
  verifyOtp: (otp: string) => Promise<boolean>      // verifies OTP
  logout: () => Promise<void>                        // clears session
  updateProfile: (data: Partial<AuthUser>) => Promise<void>
}
```
Mock implementation uses localStorage. Real implementation will use server actions + secure cookies. The interface stays the same.

**Build verification:** `npm run build` must pass.

---

### Phase 2 — Local PostgreSQL + Prisma Setup
**Set up the database foundation**

| Action | File | Description |
|---|---|---|
| INSTALL | `prisma`, `@prisma/client` | Add as dependencies |
| NEW | `prisma/schema.prisma` | Complete Prisma schema (all models) |
| NEW | `prisma/seed.ts` | Seed script populating dev data from existing mock data files |
| MODIFY | `package.json` | Add prisma scripts, seed config |
| MODIFY | `.env.example` | Add DATABASE_URL |
| NEW | `.env.local` (gitignored) | Local DATABASE_URL |

**Prerequisites (user must have):**
- PostgreSQL installed locally
- A local database created (e.g., `treasuretrove_dev`)
- pgAdmin for inspection

**Database Schema (Prisma models):**

```prisma
model User {
  id            String    @id @default(cuid())
  name          String?
  email         String?   @unique
  phone         String?   @unique
  role          Role      @default(CUSTOMER)
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  
  addresses     Address[]
  orders        Order[]
  wishlistItems WishlistItem[]
  couponUsages  CouponUsage[]
}

enum Role {
  CUSTOMER
  ADMIN
}

model Address {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  name      String
  phone     String
  address   String
  city      String
  state     String
  pincode   String
  isDefault Boolean  @default(false)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([userId])
}

model Category {
  id          String    @id @default(cuid())
  name        String    @unique
  slug        String    @unique
  image       String?
  description String?
  products    Product[]
  createdAt   DateTime  @default(now())
}

model Product {
  id               String   @id @default(cuid())
  name             String
  slug             String   @unique
  sku              String?  @unique
  category         Category @relation(fields: [categoryId], references: [id])
  categoryId       String
  price            Int                   // stored in paise/smallest unit
  originalPrice    Int?
  discount         Int?                  // percentage
  description      String
  shortDescription String?
  features         String[]              // PostgreSQL array
  material         String?
  careInstructions String?
  status           ProductStatus @default(ACTIVE)
  
  // Inventory (embedded — simpler for initial scale)
  stock            Int      @default(0)
  lowStockThreshold Int     @default(5)
  
  // Flags
  isNew            Boolean  @default(false)
  isBestSeller     Boolean  @default(false)
  isFeatured       Boolean  @default(false)
  
  // Relations
  images           ProductImage[]
  orderItems       OrderItem[]
  wishlistItems    WishlistItem[]
  
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  @@index([categoryId])
  @@index([status])
  @@index([slug])
}

enum ProductStatus {
  ACTIVE
  DRAFT
  ARCHIVED
}

model ProductImage {
  id        String  @id @default(cuid())
  productId String
  product   Product @relation(fields: [productId], references: [id], onDelete: Cascade)
  url       String              // Cloudinary URL or local path
  publicId  String?             // Cloudinary public_id (null for local)
  position  Int     @default(0) // ordering
  
  @@index([productId])
}

model Order {
  id              String        @id @default(cuid())
  orderNumber     String        @unique
  userId          String
  user            User          @relation(fields: [userId], references: [id])
  
  items           OrderItem[]
  subtotal        Int
  discount        Int           @default(0)
  shipping        Int           @default(0)
  total           Int
  
  status          OrderStatus   @default(PENDING)
  paymentStatus   PaymentStatus @default(UNPAID)
  paymentMethod   String?
  
  // Address SNAPSHOT (not FK — historical accuracy)
  shippingName    String
  shippingPhone   String
  shippingAddress String
  shippingCity    String
  shippingState   String
  shippingPincode String
  
  couponCode      String?
  
  payment         Payment?
  
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt

  @@index([userId])
  @@index([orderNumber])
  @@index([status])
}

enum OrderStatus {
  PENDING
  CONFIRMED
  PROCESSING
  SHIPPED
  DELIVERED
  CANCELLED
  REFUNDED
}

enum PaymentStatus {
  UNPAID
  PAID
  FAILED
  REFUNDED
}

model OrderItem {
  id        String  @id @default(cuid())
  orderId   String
  order     Order   @relation(fields: [orderId], references: [id], onDelete: Cascade)
  productId String
  product   Product @relation(fields: [productId], references: [id])
  
  // SNAPSHOTS at time of purchase
  name      String
  price     Int
  image     String
  quantity  Int
  
  @@index([orderId])
}

model Payment {
  id                 String        @id @default(cuid())
  orderId            String        @unique
  order              Order         @relation(fields: [orderId], references: [id])
  
  razorpayOrderId    String?       @unique
  razorpayPaymentId  String?       @unique
  razorpaySignature  String?
  
  amount             Int
  currency           String        @default("INR")
  status             PaymentStatus @default(UNPAID)
  method             String?
  
  paidAt             DateTime?
  createdAt          DateTime      @default(now())
}

model Coupon {
  id            String       @id @default(cuid())
  code          String       @unique
  discountType  DiscountType
  value         Int                    // percentage or fixed amount
  minOrder      Int          @default(0)
  maxDiscount   Int?
  usageLimit    Int?
  expiresAt     DateTime?
  isActive      Boolean      @default(true)
  applicableTo  String       @default("ALL") // ALL, CATEGORY:slug, PRODUCT:id
  
  usages        CouponUsage[]
  createdAt     DateTime     @default(now())
}

enum DiscountType {
  PERCENTAGE
  FIXED
}

model CouponUsage {
  id        String   @id @default(cuid())
  couponId  String
  coupon    Coupon   @relation(fields: [couponId], references: [id])
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  orderId   String?
  usedAt    DateTime @default(now())

  @@unique([couponId, userId, orderId])
  @@index([couponId])
  @@index([userId])
}

model WishlistItem {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  productId String
  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())

  @@unique([userId, productId])  // prevent duplicates
  @@index([userId])
}

model Campaign {
  id          String         @id @default(cuid())
  name        String
  type        String
  startDate   DateTime
  endDate     DateTime
  discount    String?
  status      CampaignStatus @default(DRAFT)
  image       String?
  createdAt   DateTime       @default(now())
}

enum CampaignStatus {
  DRAFT
  SCHEDULED
  ACTIVE
  EXPIRED
}
```

> [!IMPORTANT]
> **Key schema decisions:**
> - **Inventory embedded in Product** (single `stock` field) — appropriate for ~200 products, no warehouse/variant complexity
> - **Order stores address snapshot** — not FK. Historical orders remain accurate even if customer edits/deletes addresses
> - **OrderItem stores name/price/image snapshots** — product price changes don't retroactively alter past orders
> - **Prices stored as integers** (paise) — avoids floating point issues. ₹699 → stored as 69900
> - **WishlistItem has @@unique([userId, productId])** — prevents duplicate wishlist entries at DB level
> - **CouponUsage tracks per-user per-order** — prevents first-order discount abuse
> - **Single User model with Role enum** — CUSTOMER/ADMIN in same table, simpler auth

**Wait — price storage concern.** The existing frontend stores prices as plain integers (₹699 = 699). Converting to paise would require changing all frontend display logic. Let me keep prices as rupees (integers) for now to avoid breaking existing code.

> [!WARNING]
> **Revised**: Prices stored as **rupees** (not paise) to match existing frontend. ₹699 = 699 in DB. This avoids a large frontend refactor. Can migrate to paise later if needed.

**Seed data:** The seed script will populate the database from the existing mock data files (`data/products.ts`, `data/admin/orders.ts`, `data/admin/customers.ts`, `data/admin/coupons.ts`, `data/admin/campaigns.ts`).

---

### Phase 3 — Data Access Layer
**Create `src/lib/db.ts` and server-side data access functions**

| Action | File | Description |
|---|---|---|
| NEW | `src/lib/db.ts` | Prisma client singleton |
| NEW | `src/lib/dal/products.ts` | Product queries (getAll, getBySlug, getByCategory, search) |
| NEW | `src/lib/dal/categories.ts` | Category queries |
| NEW | `src/lib/dal/orders.ts` | Order queries (getByUser, getById, create) |
| NEW | `src/lib/dal/users.ts` | User queries (getById, getByPhone, create, update) |
| NEW | `src/lib/dal/addresses.ts` | Address CRUD |
| NEW | `src/lib/dal/wishlist.ts` | Wishlist queries |
| NEW | `src/lib/dal/coupons.ts` | Coupon validation logic |
| NEW | `src/lib/dal/inventory.ts` | Stock checks and updates |

Components never import Prisma directly — they go through `lib/dal/*`.

---

### Phase 4 — Authentication (Server-Side)
**Replace mock auth with real server-side sessions**

| Action | File | Description |
|---|---|---|
| INSTALL | `iron-session` or `jose` | Secure cookie-based sessions |
| NEW | `src/lib/auth.ts` | Session management (create, verify, destroy) |
| NEW | `src/app/api/auth/login/route.ts` | POST: send OTP (mock: always succeeds) |
| NEW | `src/app/api/auth/verify/route.ts` | POST: verify OTP → create session |
| NEW | `src/app/api/auth/logout/route.ts` | POST: destroy session |
| NEW | `src/app/api/auth/me/route.ts` | GET: return current user |
| NEW | `src/middleware.ts` | Protect `/account/*` routes, redirect to `/login` |
| MODIFY | `src/context/AuthContext.tsx` | Switch from localStorage to API calls |

**Mock OTP for local dev:** Any 6-digit OTP works. Console logs the "sent" OTP. Real provider plugged in later.

---

### Phase 5 — Products Backend
**Connect product pages to real database**

| Action | File | Description |
|---|---|---|
| NEW | `src/app/api/products/route.ts` | GET: list products (with filters, sort, pagination) |
| NEW | `src/app/api/products/[slug]/route.ts` | GET: single product |
| NEW | `src/app/api/categories/route.ts` | GET: list categories |
| NEW | `src/app/api/admin/products/route.ts` | POST: create product (admin) |
| NEW | `src/app/api/admin/products/[id]/route.ts` | PUT/DELETE: update/delete product (admin) |
| NEW | `src/app/api/admin/products/import/route.ts` | POST: bulk CSV import (admin) |
| MODIFY | Store pages | Switch from `PRODUCTS` import to API/server-action calls |
| MODIFY | Admin product pages | Switch from AdminContext to API calls |

---

### Phase 6 — Cart, Checkout & Coupons
**Server-side cart validation and coupon logic**

| Action | File | Description |
|---|---|---|
| NEW | `src/app/api/cart/validate/route.ts` | POST: validate cart items (prices, stock) |
| NEW | `src/app/api/coupons/validate/route.ts` | POST: validate coupon for user |
| NEW | `src/app/api/orders/route.ts` | POST: create order (with validation) |
| MODIFY | Checkout page | Call validation API before payment |

Server-side validation flow:
```
1. Client sends cart items + coupon code
2. Server re-fetches product prices from DB
3. Server checks inventory
4. Server validates coupon (eligibility, usage, expiry)
5. Server calculates final total
6. Server creates order record
7. Returns order ID + amount to client
```

---

### Phase 7 — Razorpay Test Mode
**Payment integration with test credentials**

| Action | File | Description |
|---|---|---|
| INSTALL | `razorpay` | Razorpay Node.js SDK |
| NEW | `src/app/api/payments/create-order/route.ts` | POST: create Razorpay order |
| NEW | `src/app/api/payments/verify/route.ts` | POST: verify payment (client-side callback) |
| NEW | `src/app/api/payments/webhook/route.ts` | POST: Razorpay webhook handler |
| MODIFY | Checkout page | Integrate Razorpay checkout modal |
| MODIFY | `.env.example` | Add Razorpay test keys |

---

### Phase 8 — Orders Backend
**Full order lifecycle**

| Action | File | Description |
|---|---|---|
| NEW | `src/app/api/orders/[id]/route.ts` | GET: order detail (customer) |
| NEW | `src/app/api/admin/orders/route.ts` | GET: all orders (admin) |
| NEW | `src/app/api/admin/orders/[id]/route.ts` | GET/PUT: order detail + status update (admin) |
| MODIFY | Customer order pages | Switch from mock data to API |
| MODIFY | Admin order pages | Switch from AdminContext to API |

---

### Phase 9 — Wishlist, Addresses, Profile Backend
**User account features connected to DB**

| Action | File | Description |
|---|---|---|
| NEW | `src/app/api/wishlist/route.ts` | GET/POST/DELETE |
| NEW | `src/app/api/account/addresses/route.ts` | GET/POST |
| NEW | `src/app/api/account/addresses/[id]/route.ts` | PUT/DELETE |
| NEW | `src/app/api/account/profile/route.ts` | GET/PUT |
| MODIFY | Account pages | Switch from mock state to API |

---

### Phase 10 — Admin Integration
**Connect remaining admin features to DB**

| Action | File | Description |
|---|---|---|
| NEW | `src/app/api/admin/customers/route.ts` | GET: customer list |
| NEW | `src/app/api/admin/customers/[id]/route.ts` | GET: customer detail |
| NEW | `src/app/api/admin/coupons/route.ts` | GET/POST |
| NEW | `src/app/api/admin/coupons/[id]/route.ts` | PUT/DELETE |
| NEW | `src/app/api/admin/campaigns/route.ts` | GET/POST |
| NEW | `src/app/api/admin/campaigns/[id]/route.ts` | PUT/DELETE |
| NEW | `src/app/api/admin/dashboard/route.ts` | GET: aggregated stats |
| MODIFY | Admin pages | Switch from AdminContext to API |

---

### Phase 11 — Full Local Testing

Test every flow end-to-end:

| Test Area | What to Verify |
|---|---|
| Auth | Register, login, OTP, logout, protected routes |
| Products | List, filter, sort, search, detail page |
| Cart | Add, update qty, remove, price validation |
| Checkout | Address, coupon, payment method |
| Payment | Razorpay test payment, webhook, failure |
| Orders | Create, history, detail, timeline, cancel |
| Inventory | Stock decrement on order, out-of-stock |
| Coupons | Valid, expired, used, first-order |
| Wishlist | Add, remove, move to cart |
| Admin | Products CRUD, orders, customers, coupons, campaigns, import |

---

### Phase 12 — Production Preparation (NOT deployment)

| Action | Description |
|---|---|
| Document production env vars | Neon, Razorpay live, Cloudinary, OTP, email |
| Document Vercel deployment | Build settings, env config |
| Document Neon migration | `prisma migrate deploy` |
| Document Cloudinary setup | Upload existing images, update URLs |
| Document domain setup | DNS, SSL |
| Final `PROJECT_BLUEPRINT.md` update | Complete production runbook |

---

## First Task Scope (This Session)

> [!IMPORTANT]
> **What I will build right now (Phases 0–2):**

### Phase 0: Documentation
- `PROJECT_BLUEPRINT.md` (all sections)
- `.env.example`

### Phase 1: Frontend Completion
- `AuthContext.tsx` (mock, with future-proof interface)
- Customer data files (orders, addresses)
- Login page
- Account layout + 5 account pages
- Navbar auth state
- Providers update

### Phase 2: Database Setup
- Install Prisma
- Create `prisma/schema.prisma` (full schema above)
- Create `prisma/seed.ts`
- Run `prisma generate`
- Run `prisma migrate dev`
- Run seed
- Create `src/lib/db.ts` (Prisma singleton)

### Then:
- `npm run build` — fix all errors
- Update `PROJECT_BLUEPRINT.md`
- Report status + recommend next phase

---

## Open Questions

| # | Question | Default Assumption |
|---|---|---|
| 1 | **Do you have PostgreSQL installed locally?** If not, I'll include setup instructions. | Yes |
| 2 | **Login flow**: Passwordless only (phone/email + OTP)? | Yes, passwordless |
| 3 | **COD confirmed for launch?** | Yes |
| 4 | **Price storage**: Keep as rupees (699) or convert to paise (69900)? | Rupees (match existing frontend) |
| 5 | **Session library preference?** `iron-session` (simple) vs `jose` (JWT-based) vs `next-auth`? | `iron-session` (simplest for custom OTP) |
| 6 | **Should I create the `/offers` page?** Not in current codebase. | Skip unless confirmed |
| 7 | **Product variants** (ring sizes, etc.) needed for V1? | No |

---

## What I Will NOT Do

- ❌ Deploy to production
- ❌ Use production credentials (Razorpay live, Neon, Cloudinary)
- ❌ Rewrite existing working frontend pages
- ❌ Introduce AWS
- ❌ Build AI chatbot, recommendations, WhatsApp automation
- ❌ Create unnecessary enterprise infrastructure
- ❌ Skip testing between phases
- ❌ Make undocumented architectural decisions
