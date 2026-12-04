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

  const inputClass =
    "mt-2 h-11 w-full rounded-md border border-(--border) bg-white px-4 text-[15px] font-normal normal-case tracking-normal text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)";

  const labelClass =
    "block text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)";

  const buttonClass =
    "flex h-11 cursor-pointer items-center gap-2 rounded-md border-[1.5px] border-(--navy) bg-(--navy) px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-white transition-opacity duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";

  const toggleClass =
    "size-5 shrink-0 cursor-pointer accent-(--navy)";

  const pageClass =
    "-m-5 min-h-[calc(100vh-76px)] space-y-7 bg-white p-5 sm:-m-8 sm:p-8";

  const heading = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <span className="inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-(--black)">
          <span className="h-px w-8 bg-(--navy)" aria-hidden="true" />
          Business management
        </span>

        <h1 className="mt-3 text-[28px] font-semibold uppercase leading-none tracking-[0.01em] text-(--black) sm:text-[34px]">
          Settings
        </h1>

        <p className="mt-3 text-[15px] text-(--grey)">
          Manage your storefront preferences and notification settings.
        </p>
      </div>

      <button
        type="button"
        onClick={saveSettings}
        disabled={loading || saving}
        className={buttonClass}
      >
        <i className="ri-save-line text-[16px]" aria-hidden="true" />
        {saving ? "Saving..." : "Save Changes"}
      </button>
    </div>
  );

  if (loading) {
    return (
      <div className={pageClass}>
        {heading}
        <div className="rounded-xl border border-(--border) bg-white p-12 text-center">
          <i
            className="ri-loader-4-line block animate-spin text-[32px] text-(--navy)"
            aria-hidden="true"
          />
          <p className="mt-3 text-[15px] text-(--grey)">Loading settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={pageClass}>

      {/* PAGE HEADER */}
      {heading}

      {/* SUCCESS MESSAGE */}
      {message && (
        <div role="status" className="rounded-md border border-emerald-700/30 bg-emerald-50 p-4 text-[14px] text-emerald-800">
          <i className="ri-checkbox-circle-line mr-2" />
          {message}
        </div>
      )}

      {/* ERROR MESSAGE */}
      {error && (
        <div role="alert" className="rounded-md border border-red-700/30 bg-red-50 p-4 text-[14px] text-red-700">
          <i className="ri-error-warning-line mr-2" />
          {error}
        </div>
      )}

      {/* STOREFRONT PREFERENCES */}
      <section className="overflow-hidden rounded-xl border border-(--border) bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-(--border) px-5 py-5">
          <div>
            <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
              Storefront Preferences
            </h2>
            <p className="mt-1 text-[13px] text-(--grey)">
              Control your storefront's availability.
            </p>
          </div>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-(--navy)/10 text-(--navy)">
            <i className="ri-store-2-line text-[20px]" aria-hidden="true" />
          </span>
        </div>

        <div className="p-5">

        {/* STORE AVAILABILITY */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[15px] font-semibold text-(--black)">
              Store Availability
            </p>
            <p className="mt-1 text-[13px] text-(--grey)">
              Allow or temporarily stop customers from placing orders.
            </p>
          </div>

          <label className="flex cursor-pointer items-center gap-3">
            <span
              className={`rounded-md border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] ${
                settings.storeOpen
                  ? "border-emerald-700/30 bg-emerald-50 text-emerald-800"
                  : "border-red-700/30 bg-red-50 text-red-700"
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
          <p className="mt-4 rounded-md border border-amber-700/30 bg-amber-50 p-3 text-[13px] text-amber-700">
            <i className="ri-information-line mr-1" />
            Store availability is locked to Closed while maintenance mode is enabled.
          </p>
        )}

        <div className="-mx-5 my-5 border-t border-(--border)" />

        {/* MAINTENANCE MODE */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[15px] font-semibold text-(--black)">
              Maintenance Mode
            </p>
            <p className="mt-1 text-[13px] text-(--grey)">
              Temporarily restrict public access to your storefront.
            </p>
          </div>

          <input
            type="checkbox"
            aria-label="Maintenance mode"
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
          <div className="mt-4 rounded-md border border-amber-700/30 bg-amber-50 p-3 text-[13px] text-amber-700">
            Maintenance mode is enabled. Your store will automatically remain closed until you turn it back on manually.
          </div>
        )}
        </div>
      </section>

      {/* NOTIFICATIONS */}
      <section className="overflow-hidden rounded-xl border border-(--border) bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-(--border) px-5 py-5">
          <div>
            <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
              Notifications
            </h2>
            <p className="mt-1 text-[13px] text-(--grey)">
              Choose which business activities should trigger alerts.
            </p>
          </div>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-(--navy)/10 text-(--navy)">
            <i className="ri-notification-3-line text-[20px]" aria-hidden="true" />
          </span>
        </div>

        <div className="p-5">

        {/* LOW STOCK THRESHOLD */}
        <label className={`max-w-sm ${labelClass}`}>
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

          <span className="mt-2 block text-[13px] font-normal normal-case tracking-normal text-(--grey)">
            Stock at or below this quantity will be considered low.
          </span>
        </label>

        <div className="-mx-5 -mb-5 mt-5 divide-y divide-(--border) border-t border-(--border)">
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
              className="flex items-center justify-between gap-4 px-5 py-4"
            >
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-(--border) bg-white text-(--navy)">
                  <i className={`${icon} text-[18px]`} aria-hidden="true" />
                </span>

                <div>
                  <p className="text-[15px] font-semibold text-(--black)">
                    {title}
                  </p>

                  <p className="mt-1 text-[13px] text-(--grey)">
                    {description}
                  </p>
                </div>
              </div>

              <input
                type="checkbox"
                aria-label={title}
                checked={settings.notificationSettings[key]}
                onChange={(e) =>
                  updateNotification(key, e.target.checked)
                }
                className={toggleClass}
              />
            </div>
          ))}
        </div>
        </div>
      </section>

      {/* CHANGE ADMIN PASSWORD */}
      <section className="overflow-hidden rounded-xl border border-(--border) bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-(--border) px-5 py-5">
          <div>
            <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
              Change Admin Password
            </h2>
            <p className="mt-1 text-[13px] text-(--grey)">
              Update your administrator account password.
            </p>
          </div>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-(--navy)/10 text-(--navy)">
            <i className="ri-lock-password-line text-[20px]" aria-hidden="true" />
          </span>
        </div>

        <div className="p-5">

        {passwordMessage && (
          <div className="mb-5 rounded-md border border-emerald-700/30 bg-emerald-50 p-4 text-[14px] text-emerald-800">
            <i className="ri-checkbox-circle-line mr-2" />
            {passwordMessage}
          </div>
        )}

        {passwordError && (
          <div className="mb-5 rounded-md border border-red-700/30 bg-red-50 p-4 text-[14px] text-red-700">
            <i className="ri-error-warning-line mr-2" />
            {passwordError}
          </div>
        )}

        <form onSubmit={changePassword} className="max-w-lg space-y-4">
          <label className={labelClass}>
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

          <label className={labelClass}>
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

          <label className={labelClass}>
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

          <p className="text-[13px] text-(--grey)">
            Your new password must contain at least 8 characters.
          </p>

          <button
            type="submit"
            disabled={passwordLoading}
            className={buttonClass}
          >
            {passwordLoading ? "Updating Password..." : "Update Password"}
          </button>
        </form>
        </div>
      </section>

      {/* SAVE BUTTON */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={saveSettings}
          disabled={saving}
          className={buttonClass}
        >
          <i className="ri-save-line text-[16px]" aria-hidden="true" />
          {saving ? "Saving..." : "Save All Settings"}
        </button>
      </div>

    </div>
  );
}