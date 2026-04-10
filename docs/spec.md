# E-Commerce Fullstack App Spec

## 1) Product Vision
Build a production-ready, modular e-commerce platform with complex relational data, strong validation, and scalable architecture.

## 2) Tech Stack
- **Backend:** NestJS (REST API, modular architecture)
- **Frontend:** Next.js (App Router)
- **Database:** PostgreSQL
- **ORM/Query Builder:** Drizzle ORM
- **Validation:** Zod (DTO and request/response validation)
- **UI:** Tailwind CSS v4

## 3) Core Features
- User authentication (email/password, optional OAuth later)
- Role-based access control: customer, admin, manager
- Product catalog with categories, variants, attributes, images, pricing
- Search, filtering, sorting, and pagination
- Inventory management by SKU/variant and warehouse
- Cart and checkout flow
- Orders, payments, shipment tracking, returns, and refunds
- Wishlist, reviews, and rating system
- Discount engine: coupons, promotions, and usage limits
- Admin dashboard for catalog, orders, inventory, and users

## 4) Main Domain Modules
- Auth & Users
- Catalog (products, categories, variants, attributes)
- Inventory (stock, warehouses, movements)
- Cart & Checkout
- Orders & Payments
- Shipping & Fulfillment
- Promotions & Coupons
- Reviews & Content
- Notifications (email/in-app)
- Admin & Reporting

## 5) Database Design (High-Relation Model)

### Core Entities
- `users`, `roles`, `user_roles`
- `addresses` (1 user -> many addresses)
- `categories` (self-relation parent/child tree)
- `brands`
- `products` (many-to-one brand, many-to-many categories)
- `product_variants` (1 product -> many variants)
- `variant_attributes`, `attribute_values` (size, color, material)
- `product_images` (1 product or variant -> many images)
- `warehouses`, `inventory_items`, `stock_movements`
- `carts`, `cart_items`
- `orders`, `order_items`, `order_status_history`
- `payments`, `payment_transactions`
- `shipments`, `shipment_items`, `tracking_events`
- `coupons`, `promotions`, `order_discounts`
- `reviews`, `review_votes`
- `wishlists`, `wishlist_items`
- `returns`, `return_items`, `refunds`

### Example Relation Complexity
- Product <-> Category is many-to-many
- Product -> Variant is one-to-many
- Variant -> Inventory per Warehouse is one-to-many
- Order -> Items -> Variant is one-to-many chain
- Order <-> Coupon/Promotion is many-to-many via discount tables
- User -> Orders, Reviews, Addresses, Wishlists are one-to-many

## 6) Validation Strategy (Zod)
- Shared Zod schemas for API input/output contracts
- Validate request payloads in NestJS pipes
- Reuse schemas on Next.js forms where possible
- Enforce strict enum and numeric constraints (price, quantity, status)

## 7) API Conventions
- Versioned REST routes: `/api/v1/...`
- Consistent error format with machine-readable codes
- Cursor pagination for large lists
- Idempotency for payment/checkout endpoints
- Audit-friendly events for order and stock state changes

## 8) Frontend UX Scope
- Storefront: home, category, product detail, cart, checkout, account
- User account: orders, returns, addresses, wishlist, profile
- Admin area: product management, order operations, inventory controls
- Tailwind v4 design system tokens (spacing, typography, color, states)

## 9) Non-Functional Requirements
- Security: JWT + refresh token rotation, RBAC, rate limits
- Performance: DB indexes, caching for product listing, optimized queries
- Observability: structured logging, request tracing, error monitoring
- Testing: unit + integration + e2e for checkout and order lifecycle

## 10) MVP Delivery Plan
1. Foundation: auth, users, catalog base, relational schema
2. Commerce Core: cart, checkout, orders, payments
3. Operations: inventory, shipments, admin dashboard
4. Growth: reviews, wishlist, promotions, analytics
