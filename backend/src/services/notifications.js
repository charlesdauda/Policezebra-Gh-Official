import { db, schema } from "../db/index.js";
import { eq } from "drizzle-orm";

const { notifications, storeSettings } = schema;

/**
 * Insert an admin notification through a database handle
 * or an existing database transaction.
 */
export async function createAdminNotification(executor, notification) {
  const [created] = await executor
    .insert(notifications)
    .values(notification)
    .onConflictDoNothing({ target: notifications.dedupeKey })
    .returning();

  return created || null;
}

/**
 * Read the saved notification preferences.
 * Create the default settings record if one does not exist.
 */
export async function getStoreNotificationSettings(executor = db) {
  await executor
    .insert(storeSettings)
    .values({ id: "main" })
    .onConflictDoNothing();

  const [settings] = await executor
    .select({
      lowStockThreshold: storeSettings.lowStockThreshold,
      notificationSettings: storeSettings.notificationSettings,
    })
    .from(storeSettings)
    .where(eq(storeSettings.id, "main"))
    .limit(1);

  return {
    lowStockThreshold: Number(settings?.lowStockThreshold ?? 5),

    notificationSettings: {
      newOrders: true,
      successfulPayments: true,
      lowStock: true,
      ...(settings?.notificationSettings || {}),
    },
  };
}

/**
 * Create an admin notification only when the saved
 * notification preference is enabled.
 */
export async function notifyAdminIfEnabled(
  executor,
  preference,
  notification,
) {
  const settings = await getStoreNotificationSettings(executor);

  if (!settings.notificationSettings[preference]) {
    return null;
  }

  return createAdminNotification(executor, notification);
}