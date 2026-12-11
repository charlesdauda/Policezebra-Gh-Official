import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAdminAuth } from "../context/useAdminAuth";
import { adminRequest } from "../services/api";

const navigation = [
  {
    title: "MAIN MENU",
    items: [
      { label: "Overview", path: "/admin", icon: "ri-dashboard-line", end: true },
      { label: "Products", path: "/admin/products", icon: "ri-shopping-bag-3-line" },
      { label: "Inventory", path: "/admin/inventory", icon: "ri-archive-line" },
      { label: "Orders", path: "/admin/orders", icon: "ri-shopping-cart-2-line" },
    ],
  },
  {
    title: "BUSINESS MANAGEMENT",
    items: [
      { label: "Customers", path: "/admin/customers", icon: "ri-user-3-line" },
      { label: "Payments", path: "/admin/payments", icon: "ri-bank-card-line" },
      { label: "Notifications", path: "/admin/notifications", icon: "ri-notification-3-line" },
      { label: "Analytics", path: "/admin/analytics", icon: "ri-bar-chart-box-line" },
    ],
  },
  {
    title: "PREFERENCES",
    items: [
      { label: "Settings", path: "/admin/settings", icon: "ri-settings-3-line" },
    ],
  },
];

const AdminLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const result = await adminRequest<{
        unreadCount: number;
      }>("/notifications/unread-count");

      setUnreadCount(result.unreadCount || 0);
    } catch (error) {
      console.error("Could not refresh notification count:", error);
    }
  }, []);

  useEffect(() => {
    refreshUnreadCount();

    const interval = window.setInterval(refreshUnreadCount, 30000);

    const handleFocus = () => {
      refreshUnreadCount();
    };

    window.addEventListener("focus", handleFocus);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, [refreshUnreadCount]);

  const { logout } = useAdminAuth();
  const navigate = useNavigate();

  const closeSidebar = () => setSidebarOpen(false);

  const handleLogout = async () => {
    if (loggingOut) return;

    try {
      setLoggingOut(true);
      await logout();
      navigate("/admin/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
      navigate("/admin/login", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="min-h-dvh bg-(--ivory) text-(--black)">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={closeSidebar}
          className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[3px] lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-67.5 flex-col overflow-hidden bg-(--navy) text-(--white) transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Soft glows, same as the login panel */}
        <span
          className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.1),transparent_70%)]"
          aria-hidden="true"
        />
        <span
          className="pointer-events-none absolute -bottom-32 -left-16 size-72 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.05),transparent_70%)]"
          aria-hidden="true"
        />

        {/* Brand */}
        <div className="relative flex h-20 shrink-0 items-center justify-between border-b border-white/15 px-5">
          <div>
            <h1 className="text-[16px] font-bold uppercase tracking-[0.2em]">
              Police Zebra
            </h1>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-white/60">
              Administration
            </p>
          </div>

          <button
            type="button"
            onClick={closeSidebar}
            className="flex size-9 cursor-pointer items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/10 hover:text-(--white) lg:hidden"
            aria-label="Close sidebar"
          >
            <i className="ri-close-line text-[22px]" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="relative flex min-h-0 flex-1 flex-col justify-evenly overflow-hidden px-3 py-3">
          {navigation.map((section) => (
            <div key={section.title}>
              <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/50">
                {section.title}
              </p>

              <div className="space-y-0.5">
                {section.items.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    onClick={closeSidebar}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] font-semibold uppercase tracking-[0.06em] transition-colors duration-200 ${
                        isActive
                          ? "text-[#b9a98a]"
                          : "text-white/75 hover:bg-white/10 hover:text-(--white)"
                      }`
                    }
                  >
                    <i className={`${item.icon} text-[18px]`} aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Sidebar footer */}
        <div className="relative shrink-0 border-t border-white/15 px-4 py-3">
          <div className="mb-3 flex items-center gap-3 px-1">
            <div className="min-w-0">
              <p className="text-[12px] font-bold uppercase tracking-[0.12em]">
                Police Zebra
              </p>
              <p className="mt-0.5 text-[11px] text-white/60">
                Store Administration
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-[13px] font-semibold uppercase tracking-[0.06em] text-white/75 transition-colors duration-200 hover:bg-white/10 hover:text-(--white) disabled:cursor-wait disabled:opacity-60"
          >
            <i className="ri-logout-box-r-line text-[18px]" aria-hidden="true" />
            {loggingOut ? "Logging out..." : "Logout"}
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="min-h-dvh lg:pl-67.5">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-19 items-center justify-between border-b border-(--border) bg-(--white) px-5 sm:px-8">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="flex size-10 cursor-pointer items-center justify-center rounded-md border border-(--border) text-(--navy) transition-colors hover:bg-(--ivory) lg:hidden"
              aria-label="Open navigation menu"
            >
              <i className="ri-menu-2-line text-[22px]" aria-hidden="true" />
            </button>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--grey)">
                Police Zebra / Admin
              </p>
              <p className="mt-1 text-[16px] font-semibold uppercase tracking-[0.04em] text-(--navy)">
                Store Management
              </p>
            </div>
          </div>

          <div className="flex items-center">
            <button
              type="button"
              onClick={() => navigate("/admin/notifications")}
              aria-label={`Notifications, ${unreadCount} unread`}
              className="relative flex size-10 cursor-pointer items-center justify-center text-[22px] text-(--navy)"
            >
              <i className="ri-notification-3-line" aria-hidden="true" />

              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-[9px] bg-(--navy) px-1.25 text-[11px] font-bold text-(--white)">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>

          </div>
        </header>

        {/* Page content */}
        <main className="min-h-[calc(100vh-76px)] p-5 sm:p-8">
          <Outlet context={{ refreshUnreadCount }} />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;