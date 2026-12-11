import { useCallback, useEffect, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { adminRequest } from "../services/api";

type Notification = {
  id: string;
  type: string;
  title: string;
  message: string;
  targetUrl: string | null;
  entityId: string | null;
  isRead: boolean;
  createdAt: string;
};

type ReadFilter = "all" | "unread" | "read";

const filterOptions: { label: string; value: ReadFilter }[] = [
  { label: "All notifications", value: "all" },
  { label: "Unread", value: "unread" },
  { label: "Read", value: "read" },
];

export default function AdminNotifications() {
  const navigate = useNavigate();
  const { refreshUnreadCount } = useOutletContext<{
    refreshUnreadCount: () => Promise<void>;
  }>();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<ReadFilter>("all");

  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const result = await adminRequest<{
        notifications: Notification[];
        unreadCount: number;
      }>("/notifications?limit=100");

      setNotifications(result.notifications || []);
      setUnreadCount(result.unreadCount || 0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load notifications."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markAsRead = async (notification: Notification) => {
    try {
      if (!notification.isRead) {
        await adminRequest(
          `/notifications/${notification.id}/read`,
          { method: "PATCH" }
        );
        await refreshUnreadCount();

        setNotifications((current) =>
          current.map((item) =>
            item.id === notification.id
              ? { ...item, isRead: true }
              : item
          )
        );

        setUnreadCount((count) => Math.max(0, count - 1));
      }

      const destination = notification.targetUrl;

      if (destination?.startsWith("/admin/")) {
        navigate(destination);
      } else {
        navigate("/admin");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to open notification."
      );
    }
  };

  const markAllAsRead = async () => {
    try {
      setSaving(true);
      setError("");

      await adminRequest("/notifications/read-all", {
        method: "PATCH",
      });
      await refreshUnreadCount();

      setNotifications((current) =>
        current.map((item) => ({
          ...item,
          isRead: true,
        }))
      );

      setUnreadCount(0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to mark notifications as read."
      );
    } finally {
      setSaving(false);
    }
  };

  const formatDate = (date: string) => {
    return new Intl.DateTimeFormat("en-GH", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(date));
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "new_order":
        return "ri-shopping-bag-3-line";
      case "successful_payment":
        return "ri-bank-card-line";
      case "low_stock":
        return "ri-archive-line";
      default:
        return "ri-notification-3-line";
    }
  };

  const filterCounts: Record<ReadFilter, number> = {
    all: notifications.length,
    unread: notifications.filter((item) => !item.isRead).length,
    read: notifications.filter((item) => item.isRead).length,
  };

  const filteredNotifications = notifications.filter(
    (item) => filter === "all" || item.isRead === (filter === "read")
  );

  return (
    <div className="-m-5 min-h-[calc(100vh-76px)] space-y-7 bg-white p-5 sm:-m-8 sm:p-8">
      {/* Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-(--black)">
            <span className="h-px w-8 bg-(--navy)" aria-hidden="true" />
            Business management
          </span>

          <h1 className="mt-3 text-[28px] font-semibold uppercase leading-none tracking-[0.01em] text-(--black) sm:text-[34px]">
            Notifications
          </h1>

          <p className="mt-3 text-[15px] text-(--grey)">
            Stay updated on orders, payments and inventory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void loadNotifications()}
            disabled={loading}
            className="flex h-11 cursor-pointer items-center gap-2 rounded-md border-[1.5px] border-(--navy) px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-(--navy) transition-colors duration-200 hover:bg-(--navy) hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            <i
              className={`ri-refresh-line text-[16px] ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => void markAllAsRead()}
            disabled={loading || saving || unreadCount === 0}
            className="flex h-11 cursor-pointer items-center gap-2 rounded-md border-[1.5px] border-(--navy) bg-(--navy) px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-white transition-opacity duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <i className="ri-check-double-line text-[16px]" aria-hidden="true" />
            {saving ? "Updating..." : "Mark all as read"}
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-md border border-red-700/30 bg-red-50 p-4 text-[14px] leading-normal text-red-700"
        >
          <i className="ri-error-warning-line mt-0.5 text-[18px]" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
        <NotificationStat
          label="Notifications"
          value={filterCounts.all}
          icon="ri-notification-3-line"
          tone="navy"
        />
        <NotificationStat
          label="Unread"
          value={unreadCount}
          icon="ri-mail-unread-line"
          tone="amber"
        />
        <NotificationStat
          label="Read"
          value={filterCounts.read}
          icon="ri-checkbox-circle-line"
          tone="emerald"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-(--border) bg-white p-4">
        {filterOptions.map((option) => {
          const isActive = filter === option.value;

          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={isActive}
              onClick={() => setFilter(option.value)}
              className={`flex h-9 cursor-pointer items-center gap-2 rounded-md border px-3.5 text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors duration-200 ${
                isActive
                  ? "border-(--navy) bg-(--navy) text-white"
                  : "border-(--border) bg-white text-(--grey) hover:border-(--navy) hover:text-(--navy)"
              }`}
            >
              {option.label}
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] ${
                  isActive ? "bg-white/20 text-white" : "bg-white text-(--grey)"
                }`}
              >
                {filterCounts[option.value]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Notification list */}
      <div className="overflow-hidden rounded-xl border border-(--border) bg-white">
        <div className="border-b border-(--border) px-5 py-5">
          <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
            Recent Activity
          </h2>
          <p className="mt-1 text-[13px] text-(--grey)">
            {filteredNotifications.length} notification(s) found
          </p>
        </div>

        {loading ? (
          <div className="p-12 text-center">
            <i
              className="ri-loader-4-line block animate-spin text-[32px] text-(--navy)"
              aria-hidden="true"
            />
            <p className="mt-3 text-[15px] text-(--grey)">
              Loading notifications...
            </p>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="p-12 text-center">
            <i
              className="ri-notification-off-line block text-[40px] text-(--navy)"
              aria-hidden="true"
            />
            <p className="mt-3 text-[16px] font-semibold uppercase tracking-[0.02em] text-(--black)">
              {notifications.length === 0
                ? "No notifications yet"
                : "No matching notifications"}
            </p>
            <p className="mt-1 text-[14px] text-(--grey)">
              {notifications.length === 0
                ? "New order, payment and low-stock alerts will appear here."
                : "Try another notification filter."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-(--border)">
            {filteredNotifications.map((notification) => (
              <button
                key={notification.id}
                type="button"
                onClick={() => void markAsRead(notification)}
                className={`group flex w-full cursor-pointer items-start gap-4 border-l-2 bg-white px-5 py-5 text-left ${
                  notification.isRead ? "border-l-transparent" : "border-l-(--navy)"
                }`}
              >
                <span className="flex size-10 shrink-0 items-center justify-center text-(--navy)">
                  <i
                    className={`${getIcon(notification.type)} text-[20px]`}
                    aria-hidden="true"
                  />
                </span>

                <span className="block min-w-0 flex-1">
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[15px] font-semibold text-(--black) group-hover:text-(--navy) group-hover:underline">
                      {notification.title}
                    </span>

                    {!notification.isRead && (
                      <span className="rounded-md border border-amber-700/30 bg-amber-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-amber-700">
                        New
                      </span>
                    )}
                  </span>

                  <span className="mt-1 block text-[14px] leading-6 text-(--grey)">
                    {notification.message}
                  </span>

                  <span className="mt-2 block text-[12px] text-(--grey)">
                    {formatDate(notification.createdAt)}
                  </span>
                </span>

                <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-(--border) bg-white text-(--navy) transition-colors group-hover:border-(--navy)">
                  <i className="ri-arrow-right-s-line text-[20px]" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

type NotificationStatProps = {
  label: string;
  value: string | number;
  icon: string;
  tone: "navy" | "amber" | "emerald";
};

const toneClasses: Record<NotificationStatProps["tone"], { icon: string; value: string }> = {
  navy: { icon: "text-(--navy)", value: "text-(--navy)" },
  amber: { icon: "text-amber-700", value: "text-amber-700" },
  emerald: { icon: "text-emerald-800", value: "text-emerald-800" },
};

const NotificationStat = ({ label, value, icon, tone }: NotificationStatProps) => (
  <div className="rounded-xl border border-(--border) bg-white p-5 transition-colors duration-300 hover:border-(--navy)/35 sm:p-6">
    <div className="flex items-center justify-between gap-3">
      <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
        {label}
      </p>
      <span
        className={`flex size-10 shrink-0 items-center justify-center ${toneClasses[tone].icon}`}
      >
        <i className={`${icon} text-[20px]`} aria-hidden="true" />
      </span>
    </div>

    <h2
      className={`mt-4 wrap-break-word font-display text-[28px] font-black leading-none tracking-[-0.03em] sm:text-[32px] ${toneClasses[tone].value}`}
    >
      {value}
    </h2>
  </div>
);