
import { jwtVerify, SignJWT } from "jose";
import { env } from "../config/env.js";

const secret = new TextEncoder().encode(env.ADMIN_JWT_SECRET);

export const ADMIN_SESSION_MINUTES = 30;

export const adminCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: env.NODE_ENV === "production" ? "none" : "lax",
  path: "/api",
  maxAge: ADMIN_SESSION_MINUTES * 60 * 1000,
};

export async function requireAdmin(req, res, next) {
  try {
    const token = req.cookies?.pz_admin;

    if (!token) {
      return res.status(401).json({
        error: "Administrator authentication required.",
      });
    }

    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
    });

    if (
      payload.role !== "admin" ||
      !payload.sub ||
      !payload.email
    ) {
      return res.status(403).json({
        error: "Administrator access required.",
      });
    }

    // Refresh the session after every successful authenticated request.
    const refreshedToken = await new SignJWT({
      role: "admin",
      email: payload.email,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(payload.sub)
      .setIssuedAt()
      .setExpirationTime("30m")
      .sign(secret);

    res.cookie("pz_admin", refreshedToken, adminCookieOptions);

    req.admin = {
      id: payload.sub,
      email: payload.email,
    };

    next();
  } catch {
    return res.status(401).json({
      error: "Invalid or expired administrator session.",
    });
  }
}
