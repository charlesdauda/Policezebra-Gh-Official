import { lazy, Suspense, useEffect, useState } from "react";
import { Outlet, Route, Routes } from "react-router-dom";

import ScrollToTop from "./components/ScrollToTop";
import { CartProvider } from "./context/CartProvider";

import { ProductCatalogProvider } from "./admin/context/ProductCatalogContext";
import { API_BASE } from "./admin/services/api";

import policeLogo from "./assets/images/policelogo.png";

const Header = lazy(() => import("./components/Header"));
const Footer = lazy(() => import("./components/Footer"));
const Home = lazy(() => import("./Pages/Home"));
const Shop = lazy(() => import("./Pages/Shop"));
const Contact = lazy(() => import("./Pages/Contact"));
const Cart = lazy(() => import("./Pages/Cart"));
const ProductPage = lazy(() => import("./Pages/ProductPage"));
const Checkout = lazy(() => import("./Pages/Checkout"));
const AdminApp = lazy(() => import("./admin/AdminApp"));

type StorefrontSettings = {
  storeOpen: boolean;
  maintenanceMode: boolean;
};

const StorefrontLayout = () => {
  const [settings, setSettings] = useState<StorefrontSettings>({
    storeOpen: true,
    maintenanceMode: false,
  });

  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    const loadSettings = async () => {
      try {
        const response = await fetch(
          `${API_BASE}/api/products/settings`
        );

        if (!response.ok) {
          throw new Error("Unable to load storefront settings.");
        }

        const result = await response.json();

        if (active) {
          setSettings(result.settings);
        }
      } catch (error) {
        console.error("Storefront settings error:", error);
      } finally {
        if (active) {
          setSettingsLoaded(true);
        }
      }
    };

    loadSettings();

    return () => {
      active = false;
    };
  }, []);

  if (!settingsLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-sm text-gray-500">
          Loading store...
        </div>
      </div>
    );
  }

  if (settings.maintenanceMode) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f5f0] px-5">
        <div className="max-w-lg text-center">

          <img
            src={policeLogo}
            alt="Police Zebra"
            className="mx-auto h-28 w-auto object-contain"
          />

          <h1 className="mt-6 text-3xl font-bold text-[#0b294d]">
            We'll Be Back Soon
          </h1>

          <p className="mt-3 text-sm leading-7 text-gray-600">
            Police Zebra is currently undergoing maintenance.
            We're making improvements to serve you better.
            Please check back shortly.
          </p>

        </div>
      </div>
    );
  }

  return (
    <>
      {!settings.storeOpen && (
        <div className="bg-amber-50 px-4 py-3 text-center text-sm font-medium text-amber-800">
          Our store is temporarily closed. You can browse our collections,
          but new orders are currently unavailable.
        </div>
      )}

      <Header />

      <main>
        <Outlet />
      </main>

      <Footer />
    </>
  );
};

const App = () => {
  return (
    <ProductCatalogProvider>
      <CartProvider>
        <ScrollToTop />

        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center text-sm text-gray-500">
              Loading page...
            </div>
          }
        >
          <Routes>
            <Route path="/admin/*" element={<AdminApp />} />

            <Route element={<StorefrontLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/shop" element={<Shop />} />
              <Route path="/shop/:id" element={<ProductPage />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/checkout" element={<Checkout />} />
            </Route>
          </Routes>
        </Suspense>
      </CartProvider>
    </ProductCatalogProvider>
  );
};

export default App;
