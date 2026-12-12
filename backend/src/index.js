import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";

import { env } from "./config/env.js";
import { pool } from "./db/index.js";

import ordersRouter from "./routes/orders.js";
import paymentsRouter, {
  webhookRouter,
} from "./routes/payments.js";

import adminRouter from "./routes/admin.js";
import catalogRouter from "./routes/catalog.js";

import {
  errorHandler,
  notFound,
} from "./middleware/errorHandler.js";

import {
  expirePendingReservations,
} from "./services/orders.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

// Security headers.
app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: "cross-origin",
    },
  }),
);

// Response compression.
app.use(compression());

// CORS configuration.
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || origin === env.FRONTEND_URL) {
        return callback(null, true);
      }

      return callback(
        new Error("Origin is not allowed by CORS."),
      );
    },

    methods: [
      "GET",
      "POST",
      "PATCH",
      "PUT",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
    ],

    credentials: true,
    maxAge: 600,
  }),
);

// Rate limiting.
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

const orderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: "Too many checkout attempts. Please try again later.",
  },
});

const lookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

const orderStatusLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: "Too many order status requests. Please try again later.",
  },
});

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: "Too many sign-in attempts. Please try again later.",
  },
});

app.use(generalLimiter);
app.use(cookieParser());

// Reject requests originating from unapproved frontend origins.
app.use((req, res, next) => {
  if (
    ["POST", "PATCH", "PUT", "DELETE"].includes(req.method)
  ) {
    const origin = req.headers.origin;

    if (origin && origin !== env.FRONTEND_URL) {
      return res.status(403).json({
        error: "Request origin is not allowed.",
      });
    }
  }

  next();
});

/**
 * PAYSTACK WEBHOOK
 *
 * IMPORTANT:
 * Paystack signature verification requires the exact raw
 * request body. Therefore, express.raw() MUST run before
 * express.json() for this route.
 */
app.use(
  "/api/webhooks/paystack",
  express.raw({
    type: "application/json",
    limit: "256kb",
  }),
  webhookRouter,
);

// Parse JSON for the remaining API routes.
app.use(
  express.json({
    limit: "32kb",
  }),
);

app.use(
  express.urlencoded({
    extended: false,
    limit: "8kb",
  }),
);

// Health check.
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "police-zebra-api",
  });
});

// Product catalogue.
app.use("/api/products", catalogRouter);

// Order lookup rate limiting.
app.use("/api/orders/lookup", lookupLimiter);

// Orders and checkout.
app.use(
  "/api/orders",
  (req, res, next) => {
    // Limit actual order creation attempts.
    if (req.method === "POST" && req.path === "/") {
      return orderLimiter(req, res, next);
    }

    // Limit public order status checks separately.
    if (
      req.method === "GET" &&
      /^\/[^/]+\/status\/?$/.test(req.path)
    ) {
      return orderStatusLimiter(req, res, next);
    }

    next();
  },
  ordersRouter,
);

// Payment verification.
app.use("/api/payments", paymentsRouter);

// Admin authentication.
app.use(
  "/api/admin/login",
  adminLoginLimiter,
);

// Admin dashboard and management routes.
app.use("/api/admin", adminRouter);

// Handle unknown routes.
app.use(notFound);

// Central error handler.
app.use(errorHandler);

// Start the server.
const server = app.listen(env.PORT, () => {
  console.log(
    `Police Zebra API listening on port ${env.PORT}`,
  );
});

// Periodically release expired unpaid stock reservations.
const cleanupTimer = setInterval(() => {
  expirePendingReservations().catch((error) => {
    console.error(
      "Reservation cleanup failed:",
      error.message,
    );
  });
}, 60_000);

cleanupTimer.unref();

// Graceful shutdown.
async function shutdown(signal) {
  console.log(`${signal} received; shutting down.`);

  clearInterval(cleanupTimer);

  server.close(async () => {
    try {
      await pool.end();
      process.exit(0);
    } catch (error) {
      console.error(
        "Database shutdown error:",
        error.message,
      );
      process.exit(1);
    }
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));