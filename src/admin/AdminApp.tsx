import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import { AdminAuthProvider } from "./context/AdminAuthContext";
import { useAdminAuth } from "./context/useAdminAuth";
import ProtectedAdmin from "./components/ProtectedAdmin";
import { AdminShellSkeleton } from "./components/AdminSkeleton";
import AdminLayout from "./layouts/AdminLayout";

const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminOverview = lazy(() => import("./pages/AdminOverview"));
const AdminProducts = lazy(() => import("./pages/AdminProducts"));
const AdminAddProduct = lazy(() => import("./pages/AdminAddProduct"));
const AdminEditProduct = lazy(() => import("./pages/AdminEditProduct"));
const AdminInventory = lazy(() => import("./pages/AdminInventory"));
const AdminOrders = lazy(() => import("./pages/AdminOrders"));
const AdminOrderDetails = lazy(() => import("./pages/AdminOrderDetails"));
const AdminCustomers = lazy(() => import("./pages/AdminCustomers"));
const AdminPayments = lazy(() => import("./pages/AdminPayments"));
const AdminAnalytics = lazy(() => import("./pages/AdminAnalytics"));
const AdminSettings = lazy(() => import("./pages/AdminSettings"));
const AdminNotifications = lazy(() => import("./pages/AdminNotifications"));

const AdminLoadingFallback = () => {
  const { isAuthenticated, loading } = useAdminAuth();
  const { pathname } = useLocation();

  if (loading || !isAuthenticated || pathname.endsWith("/login")) {
    return null;
  }

  return <AdminShellSkeleton />;
};

const AdminApp = () => {
  return (
    <AdminAuthProvider>
      <Suspense fallback={<AdminLoadingFallback />}>
        <Routes>
        {/* Public administrator login */}
        <Route path="login" element={<AdminLogin />} />

        {/* Protected administrator pages */}
        <Route element={<ProtectedAdmin />}>
          <Route element={<AdminLayout />}>
            <Route index element={<AdminOverview />} />

            <Route path="products/new" element={<AdminAddProduct />} />
            <Route
              path="products/:id/edit"
              element={<AdminEditProduct />}
            />
            <Route path="products" element={<AdminProducts />} />

            <Route path="inventory" element={<AdminInventory />} />

            <Route path="orders/:id" element={<AdminOrderDetails />} />
            <Route path="orders" element={<AdminOrders />} />

            <Route path="customers" element={<AdminCustomers />} />

            <Route path="payments" element={<AdminPayments />} />

            <Route path="analytics" element={<AdminAnalytics />} />
            <Route path="notifications" element={<AdminNotifications />}/>

            <Route path="settings" element={<AdminSettings />} />
          </Route>
        </Route>

        {/* Unknown admin URLs */}
        <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </Suspense>
    </AdminAuthProvider>
  );
};

export default AdminApp;
