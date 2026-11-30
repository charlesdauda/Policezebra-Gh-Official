import { Navigate, Route, Routes } from "react-router-dom";

import { AdminAuthProvider } from "./context/AdminAuthContext";
import AdminLogin from "./pages/AdminLogin";
import AdminOverview from "./pages/AdminOverview";
import AdminProducts from "./pages/AdminProducts";
import AdminAddProduct from "./pages/AdminAddProduct";
import AdminEditProduct from "./pages/AdminEditProduct";
import AdminInventory from "./pages/AdminInventory";
import AdminOrders from "./pages/AdminOrders";
import AdminOrderDetails from "./pages/AdminOrderDetails";
import AdminCustomers from "./pages/AdminCustomers";
import AdminPayments from "./pages/AdminPayments";
import AdminAnalytics from "./pages/AdminAnalytics";
import AdminSettings from "./pages/AdminSettings";
import ProtectedAdmin from "./components/ProtectedAdmin";
import AdminLayout from "./layouts/AdminLayout";
import AdminNotifications from "./pages/AdminNotifications";

const AdminApp = () => {
  return (
    <AdminAuthProvider>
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
    </AdminAuthProvider>
  );
};

export default AdminApp;
