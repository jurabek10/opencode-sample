import {
  type AnyPgColumn,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
};

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  firstName: varchar('first_name', { length: 80 }),
  lastName: varchar('last_name', { length: 80 }),
  isActive: boolean('is_active').default(true).notNull(),
  ...timestamps,
});

export const roles = pgTable('roles', {
  id: integer('id').generatedAlwaysAsIdentity().primaryKey(),
  name: varchar('name', { length: 40 }).notNull().unique(),
  ...timestamps,
});

export const userRoles = pgTable(
  'user_roles',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roleId: integer('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.roleId] }),
    index('user_roles_user_id_idx').on(table.userId),
    index('user_roles_role_id_idx').on(table.roleId),
  ],
);

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 120 }).notNull(),
    slug: varchar('slug', { length: 140 }).notNull().unique(),
    description: text('description'),
    parentId: uuid('parent_id').references((): AnyPgColumn => categories.id, { onDelete: 'set null' }),
    isActive: boolean('is_active').default(true).notNull(),
    ...timestamps,
  },
  (table) => [index('categories_parent_id_idx').on(table.parentId)],
);

export const brands = pgTable('brands', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 120 }).notNull(),
  slug: varchar('slug', { length: 140 }).notNull().unique(),
  isActive: boolean('is_active').default(true).notNull(),
  ...timestamps,
});

export const products = pgTable(
  'products',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 160 }).notNull(),
    slug: varchar('slug', { length: 180 }).notNull().unique(),
    description: text('description'),
    brandId: uuid('brand_id').references(() => brands.id, { onDelete: 'set null' }),
    status: varchar('status', { length: 20 }).default('draft').notNull(),
    ...timestamps,
  },
  (table) => [
    index('products_brand_id_idx').on(table.brandId),
    index('products_created_at_idx').on(table.createdAt),
    index('products_created_at_id_idx').on(table.createdAt, table.id),
  ],
);

export const productCategories = pgTable(
  'product_categories',
  {
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.categoryId] }),
    index('product_categories_product_id_idx').on(table.productId),
    index('product_categories_category_id_idx').on(table.categoryId),
  ],
);

export const productVariants = pgTable(
  'product_variants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    sku: varchar('sku', { length: 64 }).notNull().unique(),
    title: varchar('title', { length: 160 }).notNull(),
    price: numeric('price', { precision: 10, scale: 2 }).notNull(),
    compareAtPrice: numeric('compare_at_price', { precision: 10, scale: 2 }),
    currency: varchar('currency', { length: 3 }).default('USD').notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    ...timestamps,
  },
  (table) => [index('product_variants_product_id_idx').on(table.productId)],
);

export const productImages = pgTable(
  'product_images',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id').references(() => products.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id').references(() => productVariants.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    altText: varchar('alt_text', { length: 255 }),
    position: integer('position').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('product_images_product_id_idx').on(table.productId), index('product_images_variant_id_idx').on(table.variantId)],
);

export const carts = pgTable(
  'carts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: varchar('status', { length: 20 }).default('active').notNull(),
    currency: varchar('currency', { length: 3 }),
    checkedOutAt: timestamp('checked_out_at', { withTimezone: true }),
    ...timestamps,
  },
  (table) => [index('carts_user_id_idx').on(table.userId), index('carts_user_status_idx').on(table.userId, table.status)],
);

export const cartItems = pgTable(
  'cart_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    cartId: uuid('cart_id')
      .notNull()
      .references(() => carts.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'restrict' }),
    quantity: integer('quantity').notNull(),
    unitPrice: numeric('unit_price', { precision: 10, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 3 }).default('USD').notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('cart_items_cart_variant_unique_idx').on(table.cartId, table.variantId),
    index('cart_items_cart_id_idx').on(table.cartId),
    index('cart_items_variant_id_idx').on(table.variantId),
  ],
);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderNumber: varchar('order_number', { length: 40 }).notNull().unique(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    cartId: uuid('cart_id').references(() => carts.id, { onDelete: 'set null' }),
    status: varchar('status', { length: 24 }).default('pending_payment').notNull(),
    paymentStatus: varchar('payment_status', { length: 24 }).default('pending').notNull(),
    subtotalAmount: numeric('subtotal_amount', { precision: 10, scale: 2 }).notNull(),
    totalAmount: numeric('total_amount', { precision: 10, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 3 }).default('USD').notNull(),
    placedAt: timestamp('placed_at', { withTimezone: true }).defaultNow().notNull(),
    ...timestamps,
  },
  (table) => [
    index('orders_user_id_idx').on(table.userId),
    index('orders_cart_id_idx').on(table.cartId),
    uniqueIndex('orders_cart_id_unique_idx').on(table.cartId),
    index('orders_created_at_id_idx').on(table.createdAt, table.id),
  ],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id').references(() => productVariants.id, { onDelete: 'set null' }),
    sku: varchar('sku', { length: 64 }).notNull(),
    title: varchar('title', { length: 160 }).notNull(),
    quantity: integer('quantity').notNull(),
    unitPrice: numeric('unit_price', { precision: 10, scale: 2 }).notNull(),
    lineTotal: numeric('line_total', { precision: 10, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 3 }).default('USD').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('order_items_order_id_idx').on(table.orderId), index('order_items_variant_id_idx').on(table.variantId)],
);

export const orderStatusHistory = pgTable(
  'order_status_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    status: varchar('status', { length: 24 }).notNull(),
    note: text('note'),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('order_status_history_order_id_created_at_idx').on(table.orderId, table.createdAt)],
);

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    provider: varchar('provider', { length: 32 }).default('mock').notNull(),
    status: varchar('status', { length: 24 }).default('requires_confirmation').notNull(),
    amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 3 }).default('USD').notNull(),
    providerReference: varchar('provider_reference', { length: 120 }),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index('payments_order_id_idx').on(table.orderId),
    index('payments_status_idx').on(table.status),
    uniqueIndex('payments_order_succeeded_unique_idx').on(table.orderId).where(sql`${table.status} = 'succeeded'`),
    uniqueIndex('payments_provider_reference_unique_idx').on(table.providerReference),
  ],
);

export const paymentTransactions = pgTable(
  'payment_transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    paymentId: uuid('payment_id')
      .notNull()
      .references(() => payments.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 32 }).notNull(),
    status: varchar('status', { length: 24 }).notNull(),
    amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 3 }).default('USD').notNull(),
    providerReference: varchar('provider_reference', { length: 120 }),
    payload: jsonb('payload').$type<Record<string, unknown> | null>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('payment_transactions_payment_id_idx').on(table.paymentId), index('payment_transactions_created_at_idx').on(table.createdAt)],
);

export const warehouses = pgTable(
  'warehouses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 160 }).notNull(),
    code: varchar('code', { length: 64 }).notNull().unique(),
    address: jsonb('address').$type<Record<string, unknown> | null>(),
    isActive: boolean('is_active').default(true).notNull(),
    ...timestamps,
  },
  (table) => [index('warehouses_created_at_id_idx').on(table.createdAt, table.id), index('warehouses_is_active_idx').on(table.isActive)],
);

export const inventoryItems = pgTable(
  'inventory_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id, { onDelete: 'restrict' }),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'restrict' }),
    availableQuantity: integer('available_quantity').default(0).notNull(),
    reservedQuantity: integer('reserved_quantity').default(0).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('inventory_items_warehouse_variant_unique_idx').on(table.warehouseId, table.variantId),
    index('inventory_items_warehouse_id_idx').on(table.warehouseId),
    index('inventory_items_variant_id_idx').on(table.variantId),
    index('inventory_items_updated_at_id_idx').on(table.updatedAt, table.id),
  ],
);

export const stockMovements = pgTable(
  'stock_movements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id, { onDelete: 'cascade' }),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id, { onDelete: 'restrict' }),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'restrict' }),
    movementType: varchar('movement_type', { length: 32 }).notNull(),
    quantityDelta: integer('quantity_delta').notNull(),
    previousAvailableQuantity: integer('previous_available_quantity').notNull(),
    newAvailableQuantity: integer('new_available_quantity').notNull(),
    reason: varchar('reason', { length: 80 }).notNull(),
    note: text('note'),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('stock_movements_inventory_item_id_idx').on(table.inventoryItemId),
    index('stock_movements_warehouse_id_idx').on(table.warehouseId),
    index('stock_movements_variant_id_idx').on(table.variantId),
    index('stock_movements_created_at_id_idx').on(table.createdAt, table.id),
  ],
);

export const shipments = pgTable(
  'shipments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    status: varchar('status', { length: 24 }).default('pending').notNull(),
    carrier: varchar('carrier', { length: 80 }),
    trackingNumber: varchar('tracking_number', { length: 120 }),
    shippedAt: timestamp('shipped_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index('shipments_order_id_idx').on(table.orderId),
    index('shipments_status_idx').on(table.status),
    index('shipments_created_at_id_idx').on(table.createdAt, table.id),
    uniqueIndex('shipments_tracking_number_unique_idx').on(table.trackingNumber),
  ],
);

export const shipmentItems = pgTable(
  'shipment_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    shipmentId: uuid('shipment_id')
      .notNull()
      .references(() => shipments.id, { onDelete: 'cascade' }),
    orderItemId: uuid('order_item_id').references(() => orderItems.id, { onDelete: 'set null' }),
    variantId: uuid('variant_id').references(() => productVariants.id, { onDelete: 'set null' }),
    quantity: integer('quantity').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('shipment_items_shipment_id_idx').on(table.shipmentId), index('shipment_items_order_item_id_idx').on(table.orderItemId)],
);

export const trackingEvents = pgTable(
  'tracking_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    shipmentId: uuid('shipment_id')
      .notNull()
      .references(() => shipments.id, { onDelete: 'cascade' }),
    status: varchar('status', { length: 32 }).notNull(),
    location: varchar('location', { length: 160 }),
    note: text('note'),
    eventTime: timestamp('event_time', { withTimezone: true }).defaultNow().notNull(),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('tracking_events_shipment_id_idx').on(table.shipmentId),
    index('tracking_events_event_time_idx').on(table.eventTime),
    index('tracking_events_created_at_id_idx').on(table.createdAt, table.id),
  ],
);

export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    rating: integer('rating').notNull(),
    title: varchar('title', { length: 160 }),
    body: text('body'),
    status: varchar('status', { length: 24 }).default('pending').notNull(),
    isVerifiedPurchase: boolean('is_verified_purchase').default(false).notNull(),
    helpfulVotesCount: integer('helpful_votes_count').default(0).notNull(),
    totalVotesCount: integer('total_votes_count').default(0).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('reviews_user_product_unique_idx').on(table.userId, table.productId),
    index('reviews_product_id_status_created_at_idx').on(table.productId, table.status, table.createdAt),
    index('reviews_user_id_idx').on(table.userId),
    index('reviews_created_at_id_idx').on(table.createdAt, table.id),
  ],
);

export const reviewVotes = pgTable(
  'review_votes',
  {
    reviewId: uuid('review_id')
      .notNull()
      .references(() => reviews.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    vote: integer('vote').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.reviewId, table.userId] }),
    index('review_votes_user_id_idx').on(table.userId),
    index('review_votes_review_id_idx').on(table.reviewId),
  ],
);

export const wishlists = pgTable(
  'wishlists',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).default('My Wishlist').notNull(),
    isDefault: boolean('is_default').default(true).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('wishlists_user_default_unique_idx').on(table.userId).where(sql`${table.isDefault} = true`),
    index('wishlists_user_id_idx').on(table.userId),
    index('wishlists_created_at_id_idx').on(table.createdAt, table.id),
  ],
);

export const wishlistItems = pgTable(
  'wishlist_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    wishlistId: uuid('wishlist_id')
      .notNull()
      .references(() => wishlists.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('wishlist_items_wishlist_product_unique_idx').on(table.wishlistId, table.productId),
    index('wishlist_items_wishlist_id_idx').on(table.wishlistId),
    index('wishlist_items_product_id_idx').on(table.productId),
  ],
);

export const coupons = pgTable(
  'coupons',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: varchar('code', { length: 64 }).notNull().unique(),
    discountType: varchar('discount_type', { length: 16 }).notNull(),
    discountValue: numeric('discount_value', { precision: 10, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 3 }),
    minOrderAmount: numeric('min_order_amount', { precision: 10, scale: 2 }),
    maxDiscountAmount: numeric('max_discount_amount', { precision: 10, scale: 2 }),
    usageLimit: integer('usage_limit'),
    usageCount: integer('usage_count').default(0).notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    isActive: boolean('is_active').default(true).notNull(),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [
    index('coupons_is_active_idx').on(table.isActive),
    index('coupons_starts_ends_idx').on(table.startsAt, table.endsAt),
    index('coupons_created_at_id_idx').on(table.createdAt, table.id),
  ],
);

export const promotions = pgTable(
  'promotions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 160 }).notNull(),
    description: text('description'),
    discountType: varchar('discount_type', { length: 16 }).notNull(),
    discountValue: numeric('discount_value', { precision: 10, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 3 }),
    minOrderAmount: numeric('min_order_amount', { precision: 10, scale: 2 }),
    maxDiscountAmount: numeric('max_discount_amount', { precision: 10, scale: 2 }),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    isActive: boolean('is_active').default(true).notNull(),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [
    index('promotions_is_active_idx').on(table.isActive),
    index('promotions_starts_ends_idx').on(table.startsAt, table.endsAt),
    index('promotions_created_at_id_idx').on(table.createdAt, table.id),
  ],
);

export const orderDiscounts = pgTable(
  'order_discounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    couponId: uuid('coupon_id').references(() => coupons.id, { onDelete: 'set null' }),
    promotionId: uuid('promotion_id').references(() => promotions.id, { onDelete: 'set null' }),
    discountType: varchar('discount_type', { length: 16 }).notNull(),
    code: varchar('code', { length: 64 }),
    label: varchar('label', { length: 160 }),
    amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 3 }).default('USD').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('order_discounts_order_id_unique_idx').on(table.orderId),
    index('order_discounts_order_id_idx').on(table.orderId),
    index('order_discounts_coupon_id_idx').on(table.couponId),
    index('order_discounts_promotion_id_idx').on(table.promotionId),
    check('order_discounts_source_xor_chk', sql`((${table.couponId} is null) <> (${table.promotionId} is null))`),
  ],
);

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id').notNull(),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    replacedByTokenId: uuid('replaced_by_token_id').references((): AnyPgColumn => refreshTokens.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('refresh_tokens_token_hash_unique_idx').on(table.tokenHash),
    index('refresh_tokens_user_id_idx').on(table.userId),
    index('refresh_tokens_family_id_idx').on(table.familyId),
    index('refresh_tokens_expires_at_idx').on(table.expiresAt),
  ],
);

export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    scope: varchar('scope', { length: 80 }).notNull(),
    key: varchar('key', { length: 128 }).notNull(),
    requestHash: varchar('request_hash', { length: 64 }).notNull(),
    responseStatus: integer('response_status'),
    responseBody: jsonb('response_body').$type<unknown | null>(),
    state: varchar('state', { length: 16 }).default('processing').notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('idempotency_keys_user_scope_key_unique_idx').on(table.userId, table.scope, table.key),
    index('idempotency_keys_created_at_idx').on(table.createdAt),
  ],
);
