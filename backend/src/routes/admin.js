import { Router } from "express";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { and, desc, eq, sql } from "drizzle-orm";
import multer from "multer";

import { db, schema } from "../db/index.js";
import { env } from "../config/env.js";
import { releaseOrderReservation } from "../services/orders.js";
import {
  sendOrderPaidEmail,
  sendOrderApprovalEmail,
  sendOrderCancellationEmail,
  sendManualPaymentReceiptEmail,
} from "../services/email.js";
import {
  createAdminNotification,
  getStoreNotificationSettings,
} from "../services/notifications.js";

import {
  uploadProductImage,
  requireCloudinaryConfig,
} from "../services/cloudinary.js";

import {
  requireAdmin,
  adminCookieOptions,
} from "../middleware/adminAuth.js";
import { HttpError } from "../utils/httpError.js";

const router = Router();

const imageUpload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },

  fileFilter: (_req, file, callback) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return callback(
        new HttpError(
          400,
          "Only JPG, PNG, WebP and AVIF images are allowed.",
        ),
      );
    }

    callback(null, true);
  },
});

const {
  adminUsers,
  orders,
  orderItems,
  payments,
  products,
  productVariants,
  orderReceiptEmails,
  manualPaymentConfirmations,
  storeSettings,
  notifications,
} = schema;

const jwtSecret = new TextEncoder().encode(env.ADMIN_JWT_SECRET);

const createSku = (productSlug, color, size) => {
  const clean = (value) =>
    value
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 16);

  const productCode = clean(productSlug);
  const colorCode = clean(color);
  const sizeCode = clean(size);
  const uniqueCode = randomBytes(4).toString("hex").toUpperCase();

  return `PZ-${productCode}-${colorCode}-${sizeCode}-${uniqueCode}`;
};

// ==========================================
// ADMIN LOGIN
// ==========================================

router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = z
      .object({
        email: z.email(),
        password: z.string().min(1).max(200),
      })
      .parse(req.body);

    const [admin] = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.email, email.toLowerCase()))
      .limit(1);

    if (
      !admin ||
      !admin.active ||
      !(await bcrypt.compare(password, admin.passwordHash))
    ) {
      throw new HttpError(401, "Invalid email or password.");
    }

    const token = await new SignJWT({
      role: "admin",
      email: admin.email,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(admin.id)
      .setIssuedAt()
      .setExpirationTime("30m")
      .sign(jwtSecret);

    res.cookie("pz_admin", token, adminCookieOptions);

    res.json({
      admin: {
        id: admin.id,
        email: admin.email,
        role: admin.role,
      },
      expiresIn: 1800,
    });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// CHECK ADMIN SESSION
// ==========================================

router.get("/me", requireAdmin, async (req, res, next) => {
  try {
    const [admin] = await db
      .select({
        id: adminUsers.id,
        email: adminUsers.email,
        role: adminUsers.role,
      })
      .from(adminUsers)
      .where(eq(adminUsers.id, req.admin.id))
      .limit(1);

    if (!admin) {
      throw new HttpError(401, "Administrator account not found.");
    }

    res.json({ admin });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// ADMIN LOGOUT
// ==========================================

router.post("/logout", requireAdmin, (_req, res) => {
  res.clearCookie("pz_admin", {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: env.NODE_ENV === "production" ? "none" : "lax",
    path: "/api",
  });

  res.json({ success: true });
});

// ==========================================
// CHANGE ADMIN PASSWORD
// ==========================================

router.patch("/change-password", requireAdmin, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = z
      .object({
        currentPassword: z.string().min(1).max(200),
        newPassword: z.string().min(8).max(200),
      })
      .strict()
      .parse(req.body);

    const [admin] = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.id, req.admin.id))
      .limit(1);

    if (!admin || !admin.active) {
      throw new HttpError(401, "Administrator account not found.");
    }

    const passwordIsValid = await bcrypt.compare(
      currentPassword,
      admin.passwordHash,
    );

    if (!passwordIsValid) {
      throw new HttpError(400, "Your current password is incorrect.");
    }

    const samePassword = await bcrypt.compare(
      newPassword,
      admin.passwordHash,
    );

    if (samePassword) {
      throw new HttpError(
        400,
        "Your new password must be different from your current password.",
      );
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 12);

    await db
      .update(adminUsers)
      .set({
        passwordHash: newPasswordHash,
      })
      .where(eq(adminUsers.id, admin.id));

    res.clearCookie("pz_admin", {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: env.NODE_ENV === "production" ? "none" : "lax",
      path: "/api",
    });

    return res.json({
      success: true,
      message: "Password changed successfully. Please log in again.",
    });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// DASHBOARD
// ==========================================

router.get("/dashboard", requireAdmin, async (_req, res, next) => {
  try {
    const allOrders = await db.select().from(orders);

    const paid = allOrders.filter((order) =>
      ["paid", "processing", "shipped", "fulfilled"].includes(
        order.status,
      ),
    );

const notificationPrefs = await getStoreNotificationSettings(db);

    const inventory = await db
      .select({
        variant: productVariants,
        productName: products.name,
      })
      .from(productVariants)
      .innerJoin(
        products,
        eq(products.id, productVariants.productId),
      );

    res.json({
      totalOrders: allOrders.length,

      paidOrders: paid.length,

      pendingOrders: allOrders.filter(
        (order) => order.status === "pending",
      ).length,

      verifiedRevenuePesewas: paid.reduce(
        (sum, order) => sum + order.totalPesewas,
        0,
      ),

      recentOrders: allOrders
        .sort(
          (a, b) =>
            new Date(b.createdAt) - new Date(a.createdAt),
        )
        .slice(0, 8),

      lowStock: inventory.filter(
        ({ variant }) =>
          variant.stockQuantity <= notificationPrefs.lowStockThreshold,
      ),
      inventoryReviewOrders: allOrders.filter(
        (order) => order.inventoryReviewRequired,
      ),
    });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// STORE SETTINGS
// ==========================================

// GET STORE SETTINGS
router.get("/settings", requireAdmin, async (_req, res, next) => {
  try {
    // Create the default settings record if it doesn't exist.
    await db
      .insert(storeSettings)
      .values({ id: "main" })
      .onConflictDoNothing();

    const [settings] = await db
      .select()
      .from(storeSettings)
      .where(eq(storeSettings.id, "main"))
      .limit(1);

    res.json({ settings });
  } catch (error) {
    next(error);
  }
});

// UPDATE STORE SETTINGS
router.patch("/settings", requireAdmin, async (req, res, next) => {
  try {
    const input = z
      .object({
        storeName: z.string().trim().min(1).max(180).optional(),

        storeDescription: z.string().max(5000).optional(),

        logoUrl: z.string().url().nullable().optional(),

        contactEmail: z.string().email().nullable().optional(),

        contactPhone: z.string().max(40).nullable().optional(),

        whatsappNumber: z.string().max(40).nullable().optional(),

        socialLinks: z
          .object({
            instagram: z.string().max(500).default(""),
            facebook: z.string().max(500).default(""),
            tiktok: z.string().max(500).default(""),
          })
          .strict()
          .optional(),

        announcement: z.string().max(1000).nullable().optional(),

        storeOpen: z.boolean().optional(),

        maintenanceMode: z.boolean().optional(),

        lowStockThreshold: z
          .number()
          .int()
          .min(0)
          .max(100000)
          .optional(),

        notificationSettings: z
          .object({
            newOrders: z.boolean(),
            successfulPayments: z.boolean(),
            lowStock: z.boolean(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .parse(req.body);

    if (Object.keys(input).length === 0) {
      throw new HttpError(
        400,
        "Provide at least one setting to update."
      );
    }

    // Ensure the settings record exists.
    await db
      .insert(storeSettings)
      .values({ id: "main" })
      .onConflictDoNothing();

    const [updatedSettings] = await db
      .update(storeSettings)
      .set({
        ...input,
        updatedAt: new Date(),
      })
      .where(eq(storeSettings.id, "main"))
      .returning();

    res.json({
      success: true,
      message: "Store settings updated successfully.",
      settings: updatedSettings,
    });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// ADMIN NOTIFICATIONS
// ==========================================

// GET UNREAD NOTIFICATION COUNT
router.get(
  "/notifications/unread-count",
  requireAdmin,
  async (_req, res, next) => {
    try {
      const [result] = await db
        .select({
          unreadCount: sql`count(*)::int`,
        })
        .from(notifications)
        .where(eq(notifications.isRead, false));

      res.json({
        unreadCount: Number(result?.unreadCount || 0),
      });
    } catch (error) {
      next(error);
    }
  },
);

// GET ALL NOTIFICATIONS
router.get("/notifications", requireAdmin, async (req, res, next) => {
  try {
    const limit = Math.min(
      Math.max(Number(req.query.limit) || 50, 1),
      100,
    );

    const rows = await db
      .select()
      .from(notifications)
      .orderBy(desc(notifications.createdAt))
      .limit(limit);

    const [count] = await db
      .select({
        unreadCount: sql`count(*)::int`,
      })
      .from(notifications)
      .where(eq(notifications.isRead, false));

    res.json({
      notifications: rows,
      unreadCount: Number(count?.unreadCount || 0),
    });
  } catch (error) {
    next(error);
  }
});

// MARK ALL NOTIFICATIONS AS READ
router.patch(
  "/notifications/read-all",
  requireAdmin,
  async (_req, res, next) => {
    try {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.isRead, false));

      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  },
);

// MARK ONE NOTIFICATION AS READ
router.patch(
  "/notifications/:id/read",
  requireAdmin,
  async (req, res, next) => {
    try {
      const [notification] = await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.id, req.params.id))
        .returning();

      if (!notification) {
        throw new HttpError(404, "Notification not found.");
      }

      res.json({ notification });
    } catch (error) {
      next(error);
    }
  },
);

// ==========================================
// ORDERS
// ==========================================

router.get("/orders", requireAdmin, async (req, res, next) => {
  try {
    const status =
      typeof req.query.status === "string"
        ? req.query.status
        : null;

    const rows = await db
      .select()
      .from(orders)
      .where(
        status ? eq(orders.status, status) : undefined,
      )
      .orderBy(desc(orders.createdAt))
      .limit(200);

    res.json({ orders: rows });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// CUSTOMERS
// ==========================================

router.get("/customers", requireAdmin, async (_req, res, next) => {
  try {
    const orderRows = await db
      .select()
      .from(orders)
      .orderBy(desc(orders.createdAt));

    const customerMap = new Map();

    for (const order of orderRows) {
      const email = order.customerEmail.trim().toLowerCase();

      if (!customerMap.has(email)) {
        customerMap.set(email, {
          id: email,
          name: order.customerName,
          email: order.customerEmail,
          phone: order.customerPhone,
          region: order.region,
          city: order.city,
          totalOrders: 0,
          successfulOrders: 0,
          totalSpentPesewas: 0,
          lastOrderDate: order.createdAt,
          latestOrderNumber: order.orderNumber,
        });
      }

      const customer = customerMap.get(email);

      customer.totalOrders += 1;

      if (
        ["paid", "processing", "shipped", "fulfilled"].includes(
          order.status
        )
      ) {
        customer.successfulOrders += 1;
        customer.totalSpentPesewas += order.totalPesewas;
      }
    }

    const customers = Array.from(customerMap.values());

    res.json({
      customers,
      totalCustomers: customers.length,
    });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// PAYMENTS
// ==========================================

router.get("/payments", requireAdmin, async (req, res, next) => {
  try {
    const status =
      typeof req.query.status === "string"
        ? req.query.status
        : null;

    const validStatuses = [
      "initialized",
      "success",
      "failed",
      "abandoned",
    ];

    if (status && !validStatuses.includes(status)) {
      throw new HttpError(400, "Invalid payment status.");
    }

    // Existing Paystack transactions
    const paystackRows = await db
      .select({
        payment: payments,
        orderNumber: orders.orderNumber,
        customerName: orders.customerName,
        customerEmail: orders.customerEmail,
        customerPhone: orders.customerPhone,
        orderStatus: orders.status,
      })
      .from(payments)
      .innerJoin(orders, eq(payments.orderId, orders.id))
      .where(status ? eq(payments.status, status) : undefined)
      .orderBy(desc(payments.createdAt))
      .limit(500);

    // Manually confirmed payments
    const manualRows =
      !status || status === "success"
        ? await db
            .select({
              confirmation: manualPaymentConfirmations,
              orderId: orders.id,
              orderNumber: orders.orderNumber,
              customerName: orders.customerName,
              customerEmail: orders.customerEmail,
              customerPhone: orders.customerPhone,
              orderStatus: orders.status,
            })
            .from(manualPaymentConfirmations)
            .innerJoin(
              orders,
              eq(manualPaymentConfirmations.orderId, orders.id)
            )
            .orderBy(desc(manualPaymentConfirmations.confirmedAt))
            .limit(500)
        : [];

    const normalizedManualRows = manualRows.map((row) => ({
      payment: {
        id: `manual-${row.confirmation.id}`,
        orderId: row.orderId,
        paystackReference: null,
        transactionId: null,
        amountPesewas: row.confirmation.amountPesewas,
        currency: "GHS",
        channel: "manual",
        status: "success",
        source: "manual",
        createdAt: row.confirmation.confirmedAt,
      },
      orderNumber: row.orderNumber,
      customerName: row.customerName,
      customerEmail: row.customerEmail,
      customerPhone: row.customerPhone,
      orderStatus: row.orderStatus,
    }));

    const normalizedPaystackRows = paystackRows.map((row) => ({
      ...row,
      payment: {
        ...row.payment,
        source: "paystack",
      },
    }));

    const combinedRows = [
      ...normalizedPaystackRows,
      ...normalizedManualRows,
    ]
      .sort(
        (a, b) =>
          new Date(b.payment.createdAt).getTime() -
          new Date(a.payment.createdAt).getTime()
      )
      .slice(0, 500);

    res.json({ payments: combinedRows });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// ANALYTICS
// ==========================================

router.get("/analytics", requireAdmin, async (_req, res, next) => {
  try {
    const allOrders = await db
      .select()
      .from(orders)
      .orderBy(desc(orders.createdAt));

    const allItems = await db
      .select()
      .from(orderItems);

    const successfulStatuses = [
      "paid",
      "processing",
      "shipped",
      "fulfilled",
    ];

    const successfulOrders = allOrders.filter((order) =>
      successfulStatuses.includes(order.status)
    );

    const totalRevenuePesewas = successfulOrders.reduce(
      (total, order) => total + order.totalPesewas,
      0
    );

    const averageOrderValuePesewas =
      successfulOrders.length > 0
        ? Math.round(totalRevenuePesewas / successfulOrders.length)
        : 0;

    // Order status breakdown.
    const statusCounts = {
      pending: 0,
      paid: 0,
      processing: 0,
      shipped: 0,
      fulfilled: 0,
      failed: 0,
      cancelled: 0,
    };

    for (const order of allOrders) {
      statusCounts[order.status] =
        (statusCounts[order.status] || 0) + 1;
    }

    // Generate the latest 12 calendar months.
    const now = new Date();

    const monthlyData = Array.from({ length: 12 }, (_, index) => {
      const date = new Date(
        Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth() - (11 - index),
          1
        )
      );

      return {
        year: date.getUTCFullYear(),
        month: date.getUTCMonth(),
        label: date.toLocaleDateString("en-GH", {
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }),
        revenuePesewas: 0,
        orders: 0,
      };
    });

    for (const order of successfulOrders) {
      const orderDate = new Date(order.createdAt);

      const monthData = monthlyData.find(
        (item) =>
          item.year === orderDate.getUTCFullYear() &&
          item.month === orderDate.getUTCMonth()
      );

      if (monthData) {
        monthData.revenuePesewas += order.totalPesewas;
        monthData.orders += 1;
      }
    }

    // Best-selling products from successfully paid orders.
    const successfulOrderIds = new Set(
      successfulOrders.map((order) => order.id)
    );

    const productSales = new Map();

    for (const item of allItems) {
      if (!successfulOrderIds.has(item.orderId)) continue;

      const existing = productSales.get(item.productId) || {
        productId: item.productId,
        productName: item.productName,
        quantitySold: 0,
        revenuePesewas: 0,
      };

      existing.quantitySold += item.quantity;
      existing.revenuePesewas += item.totalPricePesewas;

      productSales.set(item.productId, existing);
    }

    const topProducts = Array.from(productSales.values())
      .sort((a, b) => b.quantitySold - a.quantitySold)
      .slice(0, 10);

    res.json({
      summary: {
        totalOrders: allOrders.length,
        successfulOrders: successfulOrders.length,
        totalRevenuePesewas,
        averageOrderValuePesewas,
      },

      statusCounts,

      monthlyData,

      topProducts,

      recentOrders: allOrders.slice(0, 8),
    });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// SINGLE ORDER DETAILS
// ==========================================

router.get("/orders/:id", requireAdmin, async (req, res, next) => {
  try {
    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, req.params.id))
      .limit(1);

    if (!order) {
      throw new HttpError(404, "Order not found.");
    }

    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id));

    // Existing Paystack payment records
    const paymentRows = await db
      .select({
        paystackReference: payments.paystackReference,
        transactionId: payments.transactionId,
        amountPesewas: payments.amountPesewas,
        currency: payments.currency,
        channel: payments.channel,
        status: payments.status,
      })
      .from(payments)
      .where(eq(payments.orderId, order.id));

    // Manual payment confirmation and the admin who recorded it
    const [manualConfirmationRow] = await db
      .select({
        id: manualPaymentConfirmations.id,
        amountPesewas: manualPaymentConfirmations.amountPesewas,
        confirmedAt: manualPaymentConfirmations.confirmedAt,
        adminEmail: adminUsers.email,
      })
      .from(manualPaymentConfirmations)
      .innerJoin(
        adminUsers,
        eq(
          manualPaymentConfirmations.confirmedBy,
          adminUsers.id
        )
      )
      .where(
        eq(manualPaymentConfirmations.orderId, order.id)
      )
      .limit(1);

    res.json({
      order,
      items,
      payments: paymentRows,
      manualPaymentConfirmation: manualConfirmationRow
        ? {
            id: manualConfirmationRow.id,
            amountPesewas: manualConfirmationRow.amountPesewas,
            confirmedAt: manualConfirmationRow.confirmedAt,
            confirmedBy: manualConfirmationRow.adminEmail,
          }
        : null,
    });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// APPROVE CUSTOMER ORDER
// ==========================================

router.patch(
  "/orders/:id/notification/read",
  requireAdmin,
  async (req, res, next) => {
    try {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(
          and(
            eq(notifications.entityId, req.params.id),
            eq(notifications.type, "new_order"),
            eq(notifications.isRead, false),
          ),
        );

      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/orders/:id/approve",
  requireAdmin,
  async (req, res, next) => {
    try {
      const approvedOrder = await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(orders)
          .where(eq(orders.id, req.params.id))
          .for("update")
          .limit(1);

        if (!existing) {
          throw new HttpError(404, "Order not found.");
        }

        if (existing.paymentStatus !== "pending") {
          throw new HttpError(
            409,
            "Only unpaid orders can be approved.",
          );
        }

        if (existing.status !== "pending") {
          throw new HttpError(
            409,
            "This order cannot be approved in its current status.",
          );
        }

        if (existing.approvedAt || existing.approvedBy) {
          throw new HttpError(
            409,
            "This order has already been approved.",
          );
        }

        const [updated] = await tx
          .update(orders)
          .set({
            approvedAt: new Date(),
            approvedBy: req.admin.id,
            updatedAt: new Date(),
          })
          .where(eq(orders.id, existing.id))
          .returning();

        await tx
          .update(notifications)
          .set({ isRead: true })
          .where(
            and(
              eq(notifications.entityId, existing.id),
              eq(notifications.type, "new_order"),
              eq(notifications.isRead, false),
            ),
          );

        return updated;
      });

      let emailResult;

      try {
        emailResult = await sendOrderApprovalEmail({
          orderNumber: approvedOrder.orderNumber,
        });
      } catch (emailError) {
        console.error(
          `Order approval email failed for ${approvedOrder.orderNumber}:`,
          emailError.message,
        );

        emailResult = {
          status: "failed",
          message: "Order approved, but the customer email could not be sent.",
        };
      }

      return res.json({
        success: true,
        message: "Order approved successfully.",
        order: approvedOrder,
        email: emailResult,
      });
    } catch (error) {
      next(error);
    }
  },
);

// ==========================================
// CONFIRM MANUAL ORDER PAYMENT
// ==========================================

router.post(
  "/orders/:id/mark-paid",
  requireAdmin,
  async (req, res, next) => {
    try {
      const confirmedOrder = await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(orders)
          .where(eq(orders.id, req.params.id))
          .for("update")
          .limit(1);

        if (!existing) {
          throw new HttpError(404, "Order not found.");
        }

        if (!existing.approvedAt || !existing.approvedBy) {
          throw new HttpError(
            409,
            "This order must be approved before payment can be confirmed.",
          );
        }

        if (existing.paymentStatus !== "pending") {
          throw new HttpError(
            409,
            "This order has already been marked as paid.",
          );
        }

        if (existing.status !== "pending") {
          throw new HttpError(
            409,
            "This order cannot be paid in its current status.",
          );
        }

        const [existingConfirmation] = await tx
          .select()
          .from(manualPaymentConfirmations)
          .where(
            eq(manualPaymentConfirmations.orderId, existing.id),
          )
          .limit(1);

        if (existingConfirmation) {
          throw new HttpError(
            409,
            "Payment confirmation already exists for this order.",
          );
        }

        const now = new Date();

        await tx.insert(manualPaymentConfirmations).values({
          orderId: existing.id,
          amountPesewas: existing.totalPesewas,
          confirmedBy: req.admin.id,
          confirmedAt: now,
        });

        const [updated] = await tx
          .update(orders)
          .set({
            paymentStatus: "paid",
            status: "paid",
            paidAt: now,
            updatedAt: now,
          })
          .where(eq(orders.id, existing.id))
          .returning();

        return updated;
      });

      // Create the admin notification separately.
      // A notification failure must never undo a confirmed payment.
      try {
        const notificationSettings = (
          await getStoreNotificationSettings(db)
        ).notificationSettings;

        if (notificationSettings.successfulPayments) {
          await createAdminNotification(db, {
            type: "successful_payment",
            title: "Payment confirmed",
            message: `Manual payment confirmed for order ${confirmedOrder.orderNumber}.`,
            targetUrl: `/admin/orders/${confirmedOrder.id}`,
            entityId: confirmedOrder.id,
            dedupeKey: `successful_payment:${confirmedOrder.id}`,
          });
        }
      } catch (notificationError) {
        console.error(
          `Admin notification failed for manually paid order ${confirmedOrder.orderNumber}:`,
          notificationError,
        );
      }

      // Send the manual payment receipt after the payment
      // transaction has successfully committed.
      let emailResult = null;

      try {
        emailResult = await sendManualPaymentReceiptEmail({
          orderNumber: confirmedOrder.orderNumber,
        });
      } catch (emailError) {
        console.error(
          `Payment was confirmed but receipt email failed for order ${confirmedOrder.orderNumber}:`,
          emailError,
        );

        emailResult = {
          sent: false,
          error:
            emailError?.message ||
            "Payment receipt email failed.",
        };
      }

      return res.json({
        success: true,
        message: "Payment confirmed successfully.",
        order: confirmedOrder,
        email: emailResult,
      });
    } catch (error) {
      next(error);
    }
  },
);

// ==========================================
// ORDER RECEIPT STATUS
// ==========================================

router.get(
  "/orders/:id/receipt",
  requireAdmin,
  async (req, res, next) => {
    try {
      const [order] = await db
        .select()
        .from(orders)
        .where(eq(orders.id, req.params.id))
        .limit(1);

      if (!order) {
        throw new HttpError(404, "Order not found.");
      }

      const receipts = await db
        .select()
        .from(orderReceiptEmails)
        .where(eq(orderReceiptEmails.orderId, order.id));

      const receiptByType = {
        order_approval: receipts.find(
          (receipt) => receipt.emailType === "order_approval",
        ) || null,

        payment_receipt: receipts.find(
          (receipt) => receipt.emailType === "payment_receipt",
        ) || null,

        order_cancellation: receipts.find(
          (receipt) => receipt.emailType === "order_cancellation",
        ) || null,
      };

      res.json({
        orderNumber: order.orderNumber,
        customerEmail: order.customerEmail,
        receipts: receiptByType,
      });
    } catch (error) {
      next(error);
    }
  },
);

// ==========================================
// RETRY ORDER EMAIL
// ==========================================

router.post(
  "/orders/:id/receipt/retry",
  requireAdmin,
  async (req, res, next) => {
    try {
      const { emailType, confirmNotAccepted } = z
        .object({
          emailType: z.enum([
            "order_approval",
            "payment_receipt",
            "order_cancellation",
          ]),
          confirmNotAccepted: z.boolean().default(false),
        })
        .strict()
        .parse(req.body);

      const [order] = await db
        .select()
        .from(orders)
        .where(eq(orders.id, req.params.id))
        .limit(1);

      if (!order) {
        throw new HttpError(404, "Order not found.");
      }

      const [receipt] = await db
        .select()
        .from(orderReceiptEmails)
        .where(
          and(
            eq(orderReceiptEmails.orderId, order.id),
            eq(orderReceiptEmails.emailType, emailType),
          ),
        )
        .limit(1);

      if (receipt?.status === "sent") {
        return res.json({
          success: true,
          message: "This email has already been sent.",
          alreadySent: true,
          emailType,
          resendEmailId: receipt.resendEmailId,
        });
      }

      if (receipt?.status === "sending") {
        const tenMinutesAgo = Date.now() - 10 * 60 * 1000;

        if (
          !receipt.updatedAt ||
          new Date(receipt.updatedAt).getTime() > tenMinutesAgo
        ) {
          throw new HttpError(
            409,
            "This email attempt is too recent to recover. Wait at least 10 minutes, then check Resend again.",
          );
        }

        const uncertainOutcome =
          receipt.lastError?.startsWith(
            "Uncertain sending outcome:",
          );

        if (!confirmNotAccepted || !uncertainOutcome) {
          throw new HttpError(
            409,
            uncertainOutcome
              ? "This email has an uncertain sending outcome. Check Resend before authorizing a retry."
              : "This email sending attempt is already in progress.",
          );
        }

        // Only recover an uncertain attempt after an admin
        // confirms that Resend did not accept the email.
        const [recovered] = await db
          .update(orderReceiptEmails)
          .set({
            status: "failed",
            lastError:
              "Admin confirmed Resend did not accept the previous attempt. Recovery authorized.",
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(orderReceiptEmails.id, receipt.id),
              eq(orderReceiptEmails.status, "sending"),
              sql`${orderReceiptEmails.lastError} LIKE 'Uncertain sending outcome:%'`,
            ),
          )
          .returning({ id: orderReceiptEmails.id });

        if (!recovered) {
          throw new HttpError(
            409,
            "The email status changed. Refresh and check the email record before retrying.",
          );
        }
      }

      let result;

      if (emailType === "order_approval") {
        if (!order.approvedAt || !order.approvedBy) {
          throw new HttpError(
            409,
            "The order must be approved before sending an approval email.",
          );
        }

        if (order.paymentStatus !== "pending") {
          throw new HttpError(
            409,
            "An approval email can only be sent while the order is awaiting payment.",
          );
        }

        result = await sendOrderApprovalEmail({
          orderNumber: order.orderNumber,
        });
      } else if (emailType === "payment_receipt") {
        if (order.paymentStatus !== "paid") {
          throw new HttpError(
            409,
            "A payment receipt can only be sent after payment has been confirmed.",
          );
        }

        const [manualConfirmation] = await db
          .select()
          .from(manualPaymentConfirmations)
          .where(
            eq(manualPaymentConfirmations.orderId, order.id),
          )
          .limit(1);

        if (manualConfirmation) {
          result = await sendManualPaymentReceiptEmail({
            orderNumber: order.orderNumber,
          });
        } else {
          result = await sendOrderPaidEmail({
            email: order.customerEmail,
            name: order.customerName,
            orderNumber: order.orderNumber,
            amountPesewas: order.totalPesewas,
            inventoryReviewRequired: order.inventoryReviewRequired,
          });
        }
      } else {
        if (order.status !== "cancelled") {
          throw new HttpError(
            409,
            "A cancellation email can only be sent after the order has been cancelled.",
          );
        }

        result = await sendOrderCancellationEmail({
          orderNumber: order.orderNumber,
        });
      }

      return res.json({
        success: true,
        message: "Email retry completed.",
        emailType,
        email: result,
      });
    } catch (error) {
      console.error(
        `Admin email retry failed for order ${req.params.id}:`,
        error.message,
      );

      if (error.status) {
        return next(error);
      }

      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: "Invalid email type.",
          message: error.message,
        });
      }

      return res.status(502).json({
        error: "Email could not be sent.",
        message: error.message,
      });
    }
  },
);

// ==========================================
// UPDATE ORDER STATUS
// ==========================================

router.patch(
  "/orders/:id/status",
  requireAdmin,
  async (req, res, next) => {
    try {
      const { status } = z
        .object({
          status: z.enum([
            "processing",
            "shipped",
            "fulfilled",
            "cancelled",
          ]),
        })
        .parse(req.body);

      const [existing] = await db
        .select()
        .from(orders)
        .where(eq(orders.id, req.params.id))
        .limit(1);

      if (!existing) {
        throw new HttpError(404, "Order not found.");
      }

      if (
        status === "cancelled" &&
        ["paid", "processing", "shipped", "fulfilled"].includes(
          existing.status,
        )
      ) {
        throw new HttpError(
          409,
          "This order has been paid. Any required refund must be handled and confirmed before changing its status.",
        );
      }

      if (
        status === "processing" &&
        existing.status !== "paid"
      ) {
        throw new HttpError(
          409,
          "Only paid orders can move to processing.",
        );
      }

      if (
        status === "shipped" &&
        existing.status !== "processing"
      ) {
        throw new HttpError(
          409,
          "Only processing orders can be marked as shipped.",
        );
      }

      if (
        status === "fulfilled" &&
        existing.status !== "shipped"
      ) {
        throw new HttpError(
          409,
          "Only shipped orders can be marked as fulfilled.",
        );
      }

      if (
        status === "cancelled" &&
        existing.status === "pending"
      ) {
        await releaseOrderReservation(
          existing.id,
          "cancelled",
        );

        const [updated] = await db
          .select()
          .from(orders)
          .where(eq(orders.id, existing.id))
          .limit(1);

        if (!updated) {
          throw new HttpError(404, "Order not found.");
        }

        // Another process may have confirmed payment before
        // the cancellation transaction claimed the order.
        if (updated.status !== "cancelled") {
          throw new HttpError(
            409,
            "This order could not be cancelled because its status has changed. Please refresh and review the order.",
          );
        }

        let email;

        try {
          email = await sendOrderCancellationEmail({
            orderNumber: updated.orderNumber,
          });
        } catch (emailError) {
          console.error(
            `Order cancellation email failed for ${updated.orderNumber}:`,
            emailError.message,
          );

          email = {
            sent: false,
            error: emailError.message || "Cancellation email failed.",
          };
        }

        return res.json({ order: updated, email });
      }

      const [updated] = await db
        .update(orders)
        .set({
          status,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, existing.id))
        .returning();

      res.json({ order: updated });
    } catch (error) {
      next(error);
    }
  },
);

// ==========================================
// INVENTORY
// ==========================================

router.get("/inventory", requireAdmin, async (_req, res, next) => {
  try {
    const rows = await db
      .select({
        variant: productVariants,
        productName: products.name,
      })
      .from(productVariants)
      .innerJoin(
        products,
        eq(products.id, productVariants.productId),
      )
      .orderBy(products.name);

    const { lowStockThreshold } = await getStoreNotificationSettings(db);
    res.json({
      inventory: rows,
      lowStockThreshold,
    });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// UPDATE INVENTORY STOCK
// ==========================================

router.patch(
  "/inventory/:variantId",
  requireAdmin,
  async (req, res, next) => {
    try {
      const { stockQuantity } = z
        .object({
          stockQuantity: z
            .number()
            .int()
            .min(0)
            .max(100000),
        })
        .strict()
        .parse(req.body);

      const result = await db.transaction(async (tx) => {
        // Lock the variant while checking and updating its stock.
        const [variant] = await tx
          .select()
          .from(productVariants)
          .where(eq(productVariants.id, req.params.variantId))
          .for("update")
          .limit(1);

        if (!variant) {
          throw new HttpError(
            404,
            "Product variant not found.",
          );
        }

        // Check whether a pending order currently reserves this variant.
        const [pendingReservation] = await tx
          .select({
            id: orderItems.id,
          })
          .from(orderItems)
          .innerJoin(
            orders,
            eq(orderItems.orderId, orders.id),
          )
          .where(
            and(
              eq(orderItems.productId, variant.productId),
              eq(orderItems.color, variant.color),
              eq(orderItems.size, variant.size),
              eq(orders.status, "pending"),
            ),
          )
          .limit(1);

        if (pendingReservation) {
          throw new HttpError(
            409,
            "Stock cannot be manually changed while this variant has a pending order reservation. Please wait until the order is completed, cancelled or expires.",
          );
        }

        const settings = await getStoreNotificationSettings(tx);

        const [product] = await tx
          .select({ name: products.name })
          .from(products)
          .where(eq(products.id, variant.productId))
          .limit(1);

      const [updatedVariant] = await tx
        .update(productVariants)
        .set({
          stockQuantity,
          updatedAt: new Date(),
        })
        .where(eq(productVariants.id, variant.id))
        .returning();

        // Create a notification only when stock crosses
        // from above the saved threshold to at or below it.
        if (
          settings.notificationSettings.lowStock &&
          variant.stockQuantity > settings.lowStockThreshold &&
          updatedVariant.stockQuantity <= settings.lowStockThreshold
        ) {
          await createAdminNotification(tx, {
            type: "low_stock",
            title: "Low stock alert",
            message: `${product?.name || "A product"} (${variant.color}, ${variant.size}) has ${updatedVariant.stockQuantity} item(s) remaining.`,
            targetUrl: "/admin/inventory",
            entityId: variant.id,
            dedupeKey: `low_stock:${variant.id}:${randomBytes(12).toString("hex")}`,
          });
        }
        return updatedVariant;
      });

      res.json({ variant: result });
    } catch (error) {
      next(error);
    }
  },
);

// ==========================================
// GET ALL PRODUCTS
// ==========================================

router.get("/products", requireAdmin, async (_req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(products)
      .orderBy(products.name);

    res.json({ products: rows });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// GET SINGLE PRODUCT WITH VARIANTS
// ==========================================

router.get(
  "/products/:id",
  requireAdmin,
  async (req, res, next) => {
    try {
      const [product] = await db
        .select()
        .from(products)
        .where(eq(products.id, req.params.id))
        .limit(1);

      if (!product) {
        throw new HttpError(404, "Product not found.");
      }

      const variants = await db
        .select()
        .from(productVariants)
        .where(eq(productVariants.productId, product.id));

      res.json({
        product,
        variants,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// CREATE PRODUCT
// NOW SUPPORTS MULTIPLE GALLERY IMAGES
// ==========================================

router.post("/products", requireAdmin, async (req, res, next) => {
  try {
    const input = z
      .object({
        id: z.string().min(1).max(120),

        name: z.string().min(1).max(240),

        slug: z.string().min(1).max(240),

        description: z.string().max(5000).default(""),

        pricePesewas: z.number().int().positive(),

        category: z.string().min(1).max(120),

        imagePath: z.string().url().nullable().optional(),

        // Main product gallery: up to 20 image URLs.
        gallery: z
          .array(z.string().url())
          .max(20)
          .default([]),

        active: z.boolean().default(true),
      })
      .parse(req.body);

    const [product] = await db
      .insert(products)
      .values(input)
      .returning();

    res.status(201).json({ product });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// UPDATE PRODUCT
// ==========================================

router.patch(
  "/products/:id",
  requireAdmin,
  async (req, res, next) => {
    try {
      const input = z
        .object({
          name: z.string().trim().min(1).max(240).optional(),

          description: z.string().max(5000).optional(),

          pricePesewas: z.number().int().positive().optional(),

          category: z.string().trim().min(1).max(120).optional(),

          imagePath: z.string().url().nullable().optional(),

          gallery: z
            .array(z.string().url())
            .max(20)
            .optional(),

          active: z.boolean().optional(),
        })
        .strict()
        .parse(req.body);

      if (Object.keys(input).length === 0) {
        throw new HttpError(
          400,
          "Provide at least one field to update.",
        );
      }

      const [product] = await db
        .update(products)
        .set({
          ...input,
          updatedAt: new Date(),
        })
        .where(eq(products.id, req.params.id))
        .returning();

      if (!product) {
        throw new HttpError(404, "Product not found.");
      }

      res.json({ product });
    } catch (error) {
      next(error);
    }
  },
);

// ==========================================
// DELETE PRODUCT
// ==========================================

router.delete(
  "/products/:id",
  requireAdmin,
  async (req, res, next) => {
    try {
      // Check whether this product exists.
      const [existingProduct] = await db
        .select({
          id: products.id,
          name: products.name,
        })
        .from(products)
        .where(eq(products.id, req.params.id))
        .limit(1);

      if (!existingProduct) {
        throw new HttpError(404, "Product not found.");
      }

      // Protect historical order records.
      const [existingOrderItem] = await db
        .select({
          id: orderItems.id,
        })
        .from(orderItems)
        .where(eq(orderItems.productId, existingProduct.id))
        .limit(1);

      if (existingOrderItem) {
        throw new HttpError(
          409,
          "This product cannot be permanently deleted because it is linked to historical orders. Archive it instead."
        );
      }

      // Delete the product.
      // Its variants are automatically deleted through
      // the database's ON DELETE CASCADE relationship.
      const [deletedProduct] = await db
        .delete(products)
        .where(eq(products.id, existingProduct.id))
        .returning({
          id: products.id,
          name: products.name,
        });

      if (!deletedProduct) {
        throw new HttpError(404, "Product could not be deleted.");
      }

      res.json({
        success: true,
        message: "Product deleted successfully.",
        product: deletedProduct,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// UPDATE PRODUCT VARIANT OPTIONS
// ==========================================

router.patch(
  "/products/:id/variants/:variantId",
  requireAdmin,
  async (req, res, next) => {
    try {
      const input = z
        .object({
          color: z.string().trim().min(1).max(80),
          size: z.string().trim().min(1).max(40),
        })
        .strict()
        .parse(req.body);

      const variant = await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(productVariants)
          .where(
            and(
              eq(productVariants.id, req.params.variantId),
              eq(productVariants.productId, req.params.id),
            ),
          )
          .for("update")
          .limit(1);

        if (!existing) {
          throw new HttpError(404, "Product variant not found.");
        }

        if (
          input.color === existing.color &&
          input.size === existing.size
        ) {
          return existing;
        }

        const [pendingReservation] = await tx
          .select({ id: orderItems.id })
          .from(orderItems)
          .innerJoin(orders, eq(orderItems.orderId, orders.id))
          .where(
            and(
              eq(orderItems.productId, existing.productId),
              eq(orderItems.color, existing.color),
              eq(orderItems.size, existing.size),
              eq(orders.status, "pending"),
            ),
          )
          .limit(1);

        if (pendingReservation) {
          throw new HttpError(
            409,
            "Variant options cannot be changed while a pending order reserves this variant. Please wait until the order is completed, cancelled or expires.",
          );
        }

        const productVariantsForProduct = await tx
          .select({
            id: productVariants.id,
            color: productVariants.color,
            size: productVariants.size,
          })
          .from(productVariants)
          .where(eq(productVariants.productId, existing.productId));

        const duplicate = productVariantsForProduct.find(
          (other) =>
            other.id !== existing.id &&
            other.color.toLowerCase() === input.color.toLowerCase() &&
            other.size.toLowerCase() === input.size.toLowerCase(),
        );

        if (duplicate) {
          throw new HttpError(
            409,
            "Another variant already uses this colour and size.",
          );
        }

        const [updated] = await tx
          .update(productVariants)
          .set({
            color: input.color,
            size: input.size,
            updatedAt: new Date(),
          })
          .where(eq(productVariants.id, existing.id))
          .returning();

        return updated;
      });

      res.json({ variant });
    } catch (error) {
      next(error);
    }
  },
);

// ==========================================
// ADD PRODUCT VARIANT
// ==========================================

router.post("/products/:id/variants", requireAdmin, async (req, res, next) => {
  try {
    const input = z.object({
      color: z.string().trim().min(1).max(80),
      size: z.string().trim().min(1).max(40),
      stockQuantity: z.number().int().min(0).max(100000),
    }).parse(req.body);

    const [product] = await db
      .select({
        id: products.id,
        slug: products.slug,
      })
      .from(products)
      .where(eq(products.id, req.params.id))
      .limit(1);

    if (!product) {
      throw new HttpError(404, "Product not found.");
    }

    const sku = createSku(
      product.slug,
      input.color,
      input.size
    );

    const [variant] = await db
      .insert(productVariants)
      .values({
        ...input,
        sku,
        productId: product.id,
      })
      .returning();

    res.status(201).json({ variant });
  } catch (error) {
    next(error);
  }
});

// ==========================================
// CLOUDINARY IMAGE UPLOAD
// ==========================================

router.post(
  "/uploads",
  requireAdmin,
  imageUpload.single("image"),
  async (req, res, next) => {
    try {
      if (!req.file) {
        throw new HttpError(
          400,
          "Please select an image to upload.",
        );
      }

      requireCloudinaryConfig();

      const uploadedImage = await uploadProductImage(
        req.file.buffer,
      );

      return res.status(201).json({
        success: true,

        message: "Image uploaded successfully.",

        image: {
          publicId: uploadedImage.publicId,
          url: uploadedImage.url,
          width: uploadedImage.width,
          height: uploadedImage.height,
          format: uploadedImage.format,
          bytes: uploadedImage.bytes,
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

export default router;