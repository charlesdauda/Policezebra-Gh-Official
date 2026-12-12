
import { jwtVerify, SignJWT } from "jose";
import { eq } from "drizzle-orm";
import { env } from "../config/env.js";
import { db, schema } from "../db/index.js";

const secret = new TextEncoder().encode(env.ADMIN_JWT_SECRET);

const { adminUsers } = schema;

export const ADMIN_SESSION_MINUTES = 30;

export const adminCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: env.NODE_ENV === "production" ? "none" : "lax",
  path: "/api",
  maxAge: ADMIN_SESSION_MINUTES * 60 * 1000,
};

export async function requireAdmin(req, res, next) {
  let payload;

  // 1. Verify the JWT.
  try {
    const token = req.cookies?.pz_admin;

    if (!token) {
      return res.status(401).json({
        error: "Administrator authentication required.",
      });
    }

    const verified = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
    });

    payload = verified.payload;
  } catch {
    return res.status(401).json({
      error: "Invalid or expired administrator session.",
    });
  }

  // 2. Validate the administrator identity in the token.
  if (
    payload.role !== "admin" ||
    !payload.sub ||
    !payload.email
  ) {
    return res.status(403).json({
      error: "Administrator access required.",
    });
  }

  try {
    // 3. Check the administrator's current database status.
    const [admin] = await db
      .select({
        id: adminUsers.id,
        email: adminUsers.email,
        role: adminUsers.role,
        active: adminUsers.active,
      })
      .from(adminUsers)
      .where(eq(adminUsers.id, payload.sub))
      .limit(1);

    // 4. Reject deleted, disabled or unauthorized accounts.
    if (!admin || !admin.active || admin.role !== "admin") {
      res.clearCookie("pz_admin", {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: env.NODE_ENV === "production" ? "none" : "lax",
        path: "/api",
      });

      return res.status(401).json({
        error: "Your administrator account is inactive or unavailable. Please contact support.",
      });
    }

    // 5. Refresh the session only after database validation.
    const refreshedToken = await new SignJWT({
      role: admin.role,
      email: admin.email,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(admin.id)
      .setIssuedAt()
      .setExpirationTime("30m")
      .sign(secret);

    res.cookie("pz_admin", refreshedToken, adminCookieOptions);

    req.admin = {
      id: admin.id,
      email: admin.email,
      role: admin.role,
    };

    return next();
  } catch (error) {
    return next(error);
  }
}

