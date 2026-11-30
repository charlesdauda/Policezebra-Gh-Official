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
      {label: "Notifications", path: "/admin/notifications", icon: "ri-notification-3-line"},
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
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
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

  const interval = window.setInterval(
    refreshUnreadCount,
    30000
  );

  const handleFocus = () => {
    refreshUnreadCount();
  };

  window.addEventListener("focus", handleFocus);

  return () => {
    window.clearInterval(interval);
    window.removeEventListener("focus", handleFocus);
  };
}, [refreshUnreadCount]);

  const { admin, logout } = useAdminAuth();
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
      setAccountMenuOpen(false);
    }
  };

  const adminInitial = admin?.email?.charAt(0).toUpperCase() || "A";

  return (
    <div className="min-h-dvh bg-[#f7f5f0] text-[#080808]">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={closeSidebar}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-67.5 flex-col overflow-hidden bg-[#0b294d] text-white transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand */}
        <div className="flex h-20 shrink-0 items-center justify-between border-b border-white/10 px-5">
          <div>
            <h1 className="text-lg font-bold tracking-[0.18em]">
              POLICE ZEBRA
            </h1>
            <p className="mt-1 text-[9px] tracking-[0.28em] text-[#b9a98a]">
              ADMINISTRATION
            </p>
          </div>

          <button
            type="button"
            onClick={closeSidebar}
            className="rounded-lg p-2 text-white/70 hover:bg-white/10 lg:hidden"
            aria-label="Close sidebar"
          >
            <i className="ri-close-line text-xl" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex min-h-0 flex-1 flex-col justify-evenly overflow-hidden px-3 py-3">
          {navigation.map((section) => (
            <div key={section.title}>
              <p className="mb-2 px-3 text-[9px] font-semibold tracking-[0.2em] text-white/40">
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
                      `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[12px] font-medium transition-all ${
                        isActive
                          ? "bg-[#b9a98a] text-[#080808]"
                          : "text-white/75 hover:bg-white/10 hover:text-white"
                      }`
                    }
                  >
                    <i className={`${item.icon} text-base`} />
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Sidebar footer */}
        <div className="shrink-0 border-t border-white/10 px-4 py-3">
          <div className="mb-3 flex items-center gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold">Police Zebra</p>
              <p className="text-[10px] text-white/50">
                Store Administration
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium text-red-200 transition hover:bg-red-500/15 hover:text-white disabled:opacity-50"
          >
            <i className="ri-logout-box-r-line text-base" />
            {loggingOut ? "Logging out..." : "Logout"}
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="min-h-dvh lg:pl-67.5">

        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-19 items-center justify-between border-b border-black/5 bg-white px-5 sm:px-8">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-black/10 p-2 text-[#0b294d] hover:bg-gray-50 lg:hidden"
              aria-label="Open navigation menu"
            >
              <i className="ri-menu-2-line text-xl" />
            </button>

            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-gray-400">
                Police Zebra / Admin
              </p>
              <p className="mt-1 text-sm font-semibold text-[#0b294d]">
                Store Management
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
                type="button"
                onClick={() => navigate("/admin/notifications")}
                aria-label={`Notifications, ${unreadCount} unread`}
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-black/10 text-[#0b294d] transition hover:bg-gray-50"
              >
                <i className="ri-notification-3-line text-xl" />

                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-2 rounded-lg border border-black/10 px-4 py-2 text-xs font-medium text-[#0b294d] transition hover:bg-gray-50 sm:flex"
            >
              <i className="ri-external-link-line" />
              View Store
            </a>

            {/* Account menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((open) => !open)}
                aria-label="Open account menu"
                aria-expanded={accountMenuOpen}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0b294d] text-sm font-semibold text-white hover:bg-[#153b68]"
              >
                {adminInitial}
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-xl border border-gray-100 bg-white shadow-xl">
                  <div className="border-b border-gray-100 px-4 py-4">
                    <p className="text-sm font-semibold text-[#0b294d]">
                      Administrator
                    </p>
                    <p className="mt-1 truncate text-xs text-gray-500">
                      {admin?.email || "Admin account"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      navigate("/admin/settings");
                    }}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-gray-700 hover:bg-gray-50"
                  >
                    <i className="ri-settings-3-line text-lg" />
                    Account Settings
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={loggingOut}
                    className="flex w-full items-center gap-3 border-t border-gray-100 px-4 py-3 text-left text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
                  >
                    <i className="ri-logout-box-r-line text-lg" />
                    {loggingOut ? "Logging out..." : "Logout"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="min-h-[calc(100vh-76px)] p-5 sm:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;