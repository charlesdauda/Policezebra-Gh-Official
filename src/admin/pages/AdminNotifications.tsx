
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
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

export default function AdminNotifications() {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadNotifications = useCallback(async () => {
    try {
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

  if (loading) {
    return (
      <div className="flex min-h-75 items-center justify-center">
        <p className="text-sm text-gray-500">
          Loading notifications...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0b294d]">
            Notifications
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Stay updated on orders, payments and inventory.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="rounded-full bg-blue-50 px-3 py-2 text-xs font-semibold text-[#0b294d]">
            {unreadCount} unread
          </span>

          <button
            type="button"
            onClick={loadNotifications}
            className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#0b294d] hover:bg-gray-50"
          >
            <i className="ri-refresh-line" />
            Refresh
          </button>

          <button
            type="button"
            onClick={markAllAsRead}
            disabled={saving || unreadCount === 0}
            className="rounded-lg bg-[#0b294d] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#153b68] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Updating..." : "Mark all as read"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        {notifications.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 text-gray-400">
              <i className="ri-notification-off-line text-2xl" />
            </div>

            <h2 className="font-semibold text-[#0b294d]">
              No notifications yet
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              New order, payment and low-stock alerts will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {notifications.map((notification) => (
              <button
                key={notification.id}
                type="button"
                onClick={() => markAsRead(notification)}
                className={`flex w-full items-start gap-4 px-5 py-5 text-left transition hover:bg-gray-50 ${
                  !notification.isRead ? "bg-blue-50/40" : "bg-white"
                }`}
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0b294d]/5 text-[#0b294d]">
                  <i className={`${getIcon(notification.type)} text-xl`} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#0b294d]">
                      {notification.title}
                    </p>

                    {!notification.isRead && (
                      <span className="rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-bold text-blue-700">
                        NEW
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-sm leading-6 text-gray-600">
                    {notification.message}
                  </p>

                  <p className="mt-2 text-xs text-gray-400">
                    {formatDate(notification.createdAt)}
                  </p>
                </div>

                <i className="ri-arrow-right-s-line mt-2 text-lg text-gray-400" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
