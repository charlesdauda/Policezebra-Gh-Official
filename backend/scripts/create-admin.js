
import "../src/config/env.js";
import bcrypt from "bcryptjs";
import { db, pool } from "../src/db/index.js";
import { adminUsers } from "../src/db/schema.js";

const email = process.env.NEW_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.NEW_ADMIN_PASSWORD;

const validPassword =
  password &&
  password.length >= 8 &&
  /[A-Z]/.test(password) &&
  /[a-z]/.test(password) &&
  /[^A-Za-z0-9]/.test(password);

if (!email || !validPassword) {
  console.error(
    "Set NEW_ADMIN_EMAIL and a password with at least 8 characters, one uppercase letter, one lowercase letter and one special character."
  );
  process.exitCode = 1;
}else {
  try {
    const passwordHash = await bcrypt.hash(password, 12);

    await db
      .insert(adminUsers)
      .values({
        email,
        passwordHash,
        role: "admin",
        active: true,
      })
      .onConflictDoUpdate({
        target: adminUsers.email,
        set: {
          passwordHash,
          role: "admin",
          active: true,
        },
      });

    console.log(`Administrator account updated successfully: ${email}`);
  } catch (error) {
    console.error("Administrator setup failed:", error.message);
    process.exitCode = 1;
  }
}

await pool.end();
