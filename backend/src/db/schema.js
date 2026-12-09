import {
  pgTable,
  pgEnum,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ==========================================
// ENUMS
// ==========================================

export const orderStatus = pgEnum("order_status", [
  "pending",
  "paid",
  "processing",
  "shipped",
  "fulfilled",
  "failed",
  "cancelled",
]);

export const paymentStatus = pgEnum("payment_status", [
  "initialized",
  "success",
  "failed",
  "abandoned",
]);

export const orderPaymentStatus = pgEnum(
  "order_payment_status",
  ["pending", "paid"],
);

// ==========================================
// PRODUCTS
// ==========================================

export const products = pgTable(
  "products",
  {
    id: varchar("id", { length: 120 }).primaryKey(),

    name: varchar("name", { length: 240 }).notNull(),

    slug: varchar("slug", { length: 240 }).notNull().unique(),

    description: text("description").notNull().default(""),

    pricePesewas: integer("price_pesewas").notNull(),

    category: varchar("category", { length: 120 }).notNull(),

    // Main product image URL.
    imagePath: text("image_path"),

    // Additional product images stored as an array of URLs.
    gallery: jsonb("gallery").notNull().default([]),

    active: boolean("active").notNull().default(true),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("products_active_idx").on(t.active),
  ],
);

// ==========================================
// PRODUCT VARIANTS
// ==========================================

export const productVariants = pgTable(
  "product_variants",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    productId: varchar("product_id", { length: 120 })
      .notNull()
      .references(() => products.id, {
        onDelete: "cascade",
      }),

    color: varchar("color", { length: 80 }).notNull(),

    size: varchar("size", { length: 40 }).notNull(),

    sku: varchar("sku", { length: 180 }).notNull().unique(),

    stockQuantity: integer("stock_quantity")
      .notNull()
      .default(0),

    active: boolean("active").notNull().default(true),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("product_variant_unique").on(
      t.productId,
      t.color,
      t.size,
    ),

    index("variants_product_idx").on(t.productId),
  ],
);

// ==========================================
// ORDERS
// ==========================================

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    orderNumber: varchar("order_number", {
      length: 40,
    })
      .notNull()
      .unique(),

    reference: varchar("reference", {
      length: 100,
    })
      .notNull()
      .unique(),

    customerName: varchar("customer_name", {
      length: 180,
    }).notNull(),

    customerEmail: varchar("customer_email", {
      length: 254,
    }).notNull(),

    customerPhone: varchar("customer_phone", {
      length: 40,
    }).notNull(),

    region: varchar("region", {
      length: 100,
    }).notNull(),

    city: varchar("city", {
      length: 120,
    }).notNull(),

    deliveryAddress: text("delivery_address").notNull(),

    googleMapsLink: text("google_maps_link"),

    deliveryInstructions: text("delivery_instructions"),

    subtotalPesewas: integer("subtotal_pesewas").notNull(),

    deliveryFeePesewas: integer(
      "delivery_fee_pesewas",
    ).notNull(),

    totalPesewas: integer("total_pesewas").notNull(),

    status: orderStatus("status")
      .notNull()
      .default("pending"),

    paymentStatus: orderPaymentStatus("payment_status")
      .notNull()
      .default("pending"),

    inventoryReviewRequired: boolean(
      "inventory_review_required",
    )
      .notNull()
      .default(false),

    reservationExpiresAt: timestamp(
      "reservation_expires_at",
      { withTimezone: true },
    ),

    paidAt: timestamp("paid_at", {
      withTimezone: true,
    }),

    approvedAt: timestamp("approved_at", {
      withTimezone: true,
    }),

    approvedBy: uuid("approved_by").references(
      () => adminUsers.id,
      { onDelete: "restrict" },
    ),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("orders_status_created_idx").on(
      t.status,
      t.createdAt,
    ),

    index("orders_email_idx").on(t.customerEmail),
  ],
);

// ==========================================
// ORDER ITEMS
// ==========================================

export const orderItems = pgTable("order_items", {
  id: uuid("id").defaultRandom().primaryKey(),

  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, {
      onDelete: "cascade",
    }),

  productId: varchar("product_id", {
    length: 120,
  })
    .notNull()
    .references(() => products.id),

  productName: varchar("product_name", {
    length: 240,
  }).notNull(),

  color: varchar("color", {
    length: 80,
  }).notNull(),

  size: varchar("size", {
    length: 40,
  }).notNull(),

  quantity: integer("quantity").notNull(),

  unitPricePesewas: integer(
    "unit_price_pesewas",
  ).notNull(),

  totalPricePesewas: integer(
    "total_price_pesewas",
  ).notNull(),
});

// ==========================================
// PAYMENTS
// ==========================================

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, {
        onDelete: "cascade",
      }),

    paystackReference: varchar(
      "paystack_reference",
      { length: 120 },
    )
      .notNull()
      .unique(),

    transactionId: varchar("transaction_id", {
      length: 120,
    }),

    amountPesewas: integer(
      "amount_pesewas",
    ).notNull(),

    currency: varchar("currency", {
      length: 3,
    })
      .notNull()
      .default("GHS"),

    channel: varchar("channel", {
      length: 40,
    }),

    status: paymentStatus("status")
      .notNull()
      .default("initialized"),

    gatewayResponse: jsonb("gateway_response"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("payments_order_idx").on(t.orderId),
  ],
);

// ==========================================
// WEBHOOK EVENTS
// ==========================================

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    eventKey: varchar("event_key", {
      length: 180,
    })
      .notNull()
      .unique(),

    eventType: varchar("event_type", {
      length: 100,
    }).notNull(),

    processedAt: timestamp("processed_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
);

// ==========================================
// ADMIN USERS
// ==========================================

export const adminUsers = pgTable(
  "admin_users",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    email: varchar("email", {
      length: 254,
    })
      .notNull()
      .unique(),

    passwordHash: text("password_hash").notNull(),

    role: varchar("role", {
      length: 40,
    })
      .notNull()
      .default("admin"),

    active: boolean("active")
      .notNull()
      .default(true),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
);

// ==========================================
// MANUAL PAYMENT CONFIRMATIONS
// ==========================================

export const manualPaymentConfirmations = pgTable(
  "manual_payment_confirmations",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    orderId: uuid("order_id")
      .notNull()
      .unique()
      .references(() => orders.id, {
        onDelete: "restrict",
      }),

    amountPesewas: integer("amount_pesewas").notNull(),

    confirmedBy: uuid("confirmed_by")
      .notNull()
      .references(() => adminUsers.id, {
        onDelete: "restrict",
      }),

    confirmedAt: timestamp("confirmed_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
);

// ==========================================
// ORDER RECEIPT EMAILS
// ==========================================

export const orderReceiptEmails = pgTable(
  "order_receipt_emails",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, {
        onDelete: "cascade",
      }),

    emailType: varchar("email_type", {
      length: 40,
    }).notNull(),

    recipientEmail: varchar("recipient_email", {
      length: 254,
    }).notNull(),

    status: varchar("status", {
      length: 30,
    })
      .notNull()
      .default("pending"),

    attempts: integer("attempts")
      .notNull()
      .default(0),

    resendEmailId: varchar("resend_email_id", {
      length: 180,
    }),

    lastError: text("last_error"),

    sentAt: timestamp("sent_at", {
      withTimezone: true,
    }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex(
      "order_receipt_emails_order_type_unique",
    ).on(t.orderId, t.emailType),

    index("order_receipt_emails_status_idx").on(
      t.status,
    ),
  ],
);

// ==========================================
// STORE SETTINGS
// ==========================================

export const storeSettings = pgTable(
  "store_settings",
  {
    // One primary settings record for the store.
    id: varchar("id", { length: 40 })
      .primaryKey()
      .default("main"),

    // Store information
    storeName: varchar("store_name", {
      length: 180,
    })
      .notNull()
      .default("Police Zebra"),

    storeDescription: text("store_description")
      .notNull()
      .default(""),

    logoUrl: text("logo_url"),

    contactEmail: varchar("contact_email", {
      length: 254,
    }),

    contactPhone: varchar("contact_phone", {
      length: 40,
    }),

    whatsappNumber: varchar("whatsapp_number", {
      length: 40,
    }),

    // Social media links
    socialLinks: jsonb("social_links")
      .notNull()
      .default({}),

    // Storefront preferences
    announcement: text("announcement"),

    storeOpen: boolean("store_open")
      .notNull()
      .default(true),

    maintenanceMode: boolean("maintenance_mode")
      .notNull()
      .default(false),

    // Inventory notification preferences
    lowStockThreshold: integer("low_stock_threshold")
      .notNull()
      .default(5),

    // Notification preferences
    notificationSettings: jsonb("notification_settings")
      .notNull()
      .default({
        newOrders: true,
        successfulPayments: true,
        lowStock: true,
      }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
);

// ==========================================
// ADMIN NOTIFICATIONS
// ==========================================

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    type: varchar("type", { length: 40 }).notNull(),

    title: varchar("title", { length: 180 }).notNull(),

    message: text("message").notNull(),

    targetUrl: text("target_url"),

    entityId: varchar("entity_id", { length: 120 }),

    dedupeKey: varchar("dedupe_key", { length: 220 })
      .notNull()
      .unique(),

    isRead: boolean("is_read").notNull().default(false),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("notifications_created_idx").on(t.createdAt),
    index("notifications_read_created_idx").on(
      t.isRead,
      t.createdAt,
    ),
  ],
);