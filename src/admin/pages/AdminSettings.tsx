import { useCallback, useEffect, useState } from "react";
import { adminRequest } from "../services/api";

type StoreSettings = {
  storeOpen: boolean;
  maintenanceMode: boolean;
  lowStockThreshold: number;
  notificationSettings: {
    newOrders: boolean;
    successfulPayments: boolean;
    lowStock: boolean;
  };
};

const defaultSettings: StoreSettings = {
  storeOpen: true,
  maintenanceMode: false,
  lowStockThreshold: 5,
  notificationSettings: {
    newOrders: true,
    successfulPayments: true,
    lowStock: true,
  },
};

export default function AdminSettings() {
  const [settings, setSettings] =
    useState<StoreSettings>(defaultSettings);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const result = await adminRequest<{
        settings: StoreSettings;
      }>("/settings");

      setSettings({
        ...defaultSettings,
        ...result.settings,
        notificationSettings: {
          ...defaultSettings.notificationSettings,
          ...result.settings.notificationSettings,
        },
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load settings."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const updateNotification = (
    field: keyof StoreSettings["notificationSettings"],
    value: boolean
  ) => {
    setSettings((current) => ({
      ...current,
      notificationSettings: {
        ...current.notificationSettings,
        [field]: value,
      },
    }));
  };

  const saveSettings = async () => {
    try {
      setSaving(true);
      setMessage("");
      setError("");

      const payload = {
        storeOpen: settings.maintenanceMode
          ? false
          : settings.storeOpen,
        maintenanceMode: settings.maintenanceMode,
        lowStockThreshold: settings.lowStockThreshold,
        notificationSettings: settings.notificationSettings,
      };

      const result = await adminRequest<{
        settings: StoreSettings;
      }>("/settings", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });

      setSettings({
        ...defaultSettings,
        ...result.settings,
        notificationSettings: {
          ...defaultSettings.notificationSettings,
          ...result.settings.notificationSettings,
        },
      });

      setMessage("Settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save settings."
      );
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setPasswordMessage("");
    setPasswordError("");

    if (newPassword.length < 8) {
      setPasswordError("Your new password must be at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("The new passwords do not match.");
      return;
    }

    try {
      setPasswordLoading(true);

      const result = await adminRequest<{
        success: boolean;
        message: string;
      }>("/change-password", {
        method: "PATCH",
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      setPasswordMessage(
        result.message || "Password changed successfully. Please log in again."
      );

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPasswordError(
        err instanceof Error
          ? err.message
          : "Unable to change password."
      );
    } finally {
      setPasswordLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-75 items-center justify-center">
        <p className="text-sm text-gray-500">
          Loading settings...
        </p>
      </div>
    );
  }

  const inputClass =
    "mt-2 w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#0b294d]";

  const sectionClass =
    "rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6";

  const toggleClass =
    "h-5 w-5 cursor-pointer accent-[#0b294d]";

  return (
    <div className="space-y-6 pb-10">

      {/* PAGE HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0b294d]">
            Settings
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage your storefront preferences and notification settings.
          </p>
        </div>

        <button
          onClick={saveSettings}
          disabled={saving}
          className="rounded-lg bg-[#0b294d] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#153b68] disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>

      {/* SUCCESS MESSAGE */}
      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <i className="ri-checkbox-circle-line mr-2" />
          {message}
        </div>
      )}

      {/* ERROR MESSAGE */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <i className="ri-error-warning-line mr-2" />
          {error}
        </div>
      )}

      {/* STOREFRONT PREFERENCES */}
      <section className={sectionClass}>
        <div className="mb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-[#0b294d]">
              <i className="ri-store-2-line text-xl" />
            </div>

            <div>
              <h2 className="font-bold text-[#0b294d]">
                Storefront Preferences
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Control your storefront's availability.
              </p>
            </div>
          </div>
        </div>

        {/* STORE AVAILABILITY */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-gray-800">
              Store Availability
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Allow or temporarily stop customers from placing orders.
            </p>
          </div>

          <label className="flex cursor-pointer items-center gap-2">
            <span
              className={`text-xs font-semibold ${
                settings.storeOpen
                  ? "text-green-600"
                  : "text-red-500"
              }`}
            >
              {settings.storeOpen ? "Open" : "Closed"}
            </span>

            <input
              type="checkbox"
              checked={settings.storeOpen}
              onChange={(e) => {
                const isOpen = e.target.checked;

                setSettings((current) => ({
                  ...current,
                  storeOpen: isOpen,
                  maintenanceMode: isOpen ? false : current.maintenanceMode,
                }));
              }}
              className={toggleClass}
            />
          </label>
        </div>

        {settings.maintenanceMode && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
            <i className="ri-information-line mr-1" />
            Store availability is locked to Closed while maintenance mode is enabled.
          </p>
        )}

        <div className="my-6 border-t border-gray-100" />

        {/* MAINTENANCE MODE */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-gray-800">
              Maintenance Mode
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Temporarily restrict public access to your storefront.
            </p>
          </div>

          <input
            type="checkbox"
            checked={settings.maintenanceMode}
            onChange={(e) => {
              const enabled = e.target.checked;

              setSettings((current) => ({
                ...current,
                maintenanceMode: enabled,
                storeOpen: enabled ? false : current.storeOpen,
              }));
            }}
            className={`${toggleClass} disabled:cursor-not-allowed disabled:opacity-40`}
          />
        </div>

        {settings.maintenanceMode && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            Maintenance mode is enabled. Your store will automatically remain closed until you turn it back on manually.
          </div>
        )}
      </section>

      {/* NOTIFICATIONS */}
      <section className={sectionClass}>
        <div className="mb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-[#0b294d]">
              <i className="ri-notification-3-line text-xl" />
            </div>

            <div>
              <h2 className="font-bold text-[#0b294d]">
                Notifications
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Choose which business activities should trigger alerts.
              </p>
            </div>
          </div>
        </div>

        {/* LOW STOCK THRESHOLD */}
        <label className="block max-w-sm text-sm font-medium text-gray-700">
          Low Stock Threshold

          <input
            type="number"
            min="0"
            max="100000"
            className={inputClass}
            value={settings.lowStockThreshold}
            onChange={(e) =>
              setSettings((current) => ({
                ...current,
                lowStockThreshold: Math.min(
                  100000,
                  Math.max(0, Number(e.target.value))
                ),
              }))
            }
          />

          <span className="mt-2 block text-xs font-normal text-gray-400">
            Stock at or below this quantity will be considered low.
          </span>
        </label>

        <div className="mt-6 space-y-5">
          {(
            [
              [
                "newOrders",
                "New Order Alerts",
                "Receive an alert when a customer places an order.",
                "ri-shopping-bag-3-line",
              ],
              [
                "successfulPayments",
                "Successful Payment Alerts",
                "Receive an alert when a payment is successfully verified.",
                "ri-bank-card-line",
              ],
              [
                "lowStock",
                "Low Stock Alerts",
                "Receive an alert when product inventory reaches the threshold.",
                "ri-archive-line",
              ],
            ] as const
          ).map(([key, title, description, icon]) => (
            <div
              key={key}
              className="flex items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <i className={`${icon} mt-1 text-lg text-gray-400`} />

                <div>
                  <p className="text-sm font-semibold text-gray-800">
                    {title}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    {description}
                  </p>
                </div>
              </div>

              <input
                type="checkbox"
                checked={settings.notificationSettings[key]}
                onChange={(e) =>
                  updateNotification(key, e.target.checked)
                }
                className={toggleClass}
              />
            </div>
          ))}
        </div>
      </section>

      {/* CHANGE ADMIN PASSWORD */}
      <section className={sectionClass}>
        <div className="mb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-[#0b294d]">
              <i className="ri-lock-password-line text-xl" />
            </div>

            <div>
              <h2 className="font-bold text-[#0b294d]">
                Change Admin Password
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Update your administrator account password.
              </p>
            </div>
          </div>
        </div>

        {passwordMessage && (
          <div className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            <i className="ri-checkbox-circle-line mr-2" />
            {passwordMessage}
          </div>
        )}

        {passwordError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <i className="ri-error-warning-line mr-2" />
            {passwordError}
          </div>
        )}

        <form onSubmit={changePassword} className="max-w-lg space-y-4">
          <label className="block text-sm font-medium text-gray-700">
            Current Password
            <input
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className={inputClass}
              placeholder="Enter your current password"
            />
          </label>

          <label className="block text-sm font-medium text-gray-700">
            New Password
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={inputClass}
              placeholder="Enter your new password"
            />
          </label>

          <label className="block text-sm font-medium text-gray-700">
            Confirm New Password
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={inputClass}
              placeholder="Confirm your new password"
            />
          </label>

          <p className="text-xs text-gray-400">
            Your new password must contain at least 8 characters.
          </p>

          <button
            type="submit"
            disabled={passwordLoading}
            className="rounded-lg bg-[#0b294d] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#153b68] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {passwordLoading ? "Updating Password..." : "Update Password"}
          </button>
        </form>
      </section>

      {/* SAVE BUTTON */}
      <div className="flex justify-end">
        <button
          onClick={saveSettings}
          disabled={saving}
          className="rounded-lg bg-[#0b294d] px-8 py-3 text-sm font-semibold text-white transition hover:bg-[#153b68] disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save All Settings"}
        </button>
      </div>

    </div>
  );
}