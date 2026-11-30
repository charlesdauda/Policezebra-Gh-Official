
import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAdminAuth } from "../context/useAdminAuth";
import logo from "../../assets/images/policelogo.png";

const AdminLogin = () => {
  const { login, isAuthenticated, loading } = useAdminAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Admin Login | Police Zebra";
  }, []);

  if (loading) {
    return (
      <div className="flex h-dvh items-center justify-center overflow-hidden bg-[#f7f5f0]">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#0b294d] border-t-transparent" />
          <p className="mt-4 text-sm text-gray-500">
            Checking administrator session...
          </p>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await login(email, password);
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="grid h-dvh grid-cols-1 overflow-hidden bg-[#f7f5f0] lg:grid-cols-2">
      {/* Brand panel */}
      <section className="relative hidden h-full min-h-0 flex-col justify-between overflow-hidden bg-[#0b294d] p-12 text-white lg:flex xl:p-16">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full border border-white/10" />
        <div className="absolute -bottom-40 -left-32 h-125 w-125 rounded-full border border-white/10" />

        <div className="relative z-10">
          <p className="text-sm font-bold tracking-[0.25em]">
            POLICE ZEBRA
          </p>
          <p className="mt-1 text-[10px] tracking-[0.28em] text-[#b9a98a]">
            STORE MANAGEMENT
          </p>
        </div>

        <div className="relative z-10 max-w-lg">
          <h1 className="text-5xl font-semibold leading-tight tracking-tight xl:text-6xl">
            Manage your store.
            <span className="mt-2 block text-[#b9a98a]">
              Your way.
            </span>
          </h1>

          <p className="mt-7 max-w-md text-base leading-8 text-white/65">
            Your central workspace for managing products, inventory,
            orders, customers and the entire Police Zebra shopping
            experience.
          </p>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-6 text-xs text-white/45">
          <span>POLICE ZEBRA</span>
          <span>STORE MANAGEMENT PORTAL</span>
        </div>
      </section>

      {/* Login panel */}
      <section className="flex h-full min-h-0 items-center justify-center overflow-hidden px-6 py-4 sm:px-12 sm:py-6">
        <div className="w-full max-w-107.5">

          {/* Centered Police Zebra logo */}
          <div className="mb-4 flex justify-center">
            <img
              src={logo}
              alt="Police Zebra"
              className="h-20 w-auto object-contain sm:h-24"
            />
          </div>

          <div className="mb-6 text-center">
            <p className="mb-2 text-xs font-semibold tracking-[0.25em] text-[#080808]">
              ADMINISTRATOR ACCESS
            </p>

            <h2 className="text-2xl font-semibold tracking-tight text-[#0b294d] sm:text-3xl">
              Welcome back
            </h2>

            <p className="mt-2 text-sm leading-5 text-gray-500">
              Sign in to access your Police Zebra management dashboard.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="mb-1 block text-sm font-medium text-[#0b294d]"
              >
                Email address
              </label>

              <div className="relative">
                <i className="ri-mail-line absolute left-4 top-1/2 -translate-y-1/2 text-lg text-gray-400" />

                <input
                  id="admin-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Enter administrator email"
                  className="h-12 w-full rounded-lg border border-gray-200 bg-white pl-12 pr-4 text-sm outline-none transition focus:border-[#0b294d] focus:ring-2 focus:ring-[#0b294d]/10"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1 block text-sm font-medium text-[#0b294d]"
              >
                Password
              </label>

              <div className="relative">
                <i className="ri-lock-line absolute left-4 top-1/2 -translate-y-1/2 text-lg text-gray-400" />

                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="h-12 w-full rounded-lg border border-gray-200 bg-white pl-12 pr-12 text-sm outline-none transition focus:border-[#0b294d] focus:ring-2 focus:ring-[#0b294d]/10"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((previous) => !previous)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-lg text-gray-400 hover:text-[#0b294d]"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  <i className={showPassword ? "ri-eye-off-line" : "ri-eye-line"} />
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                <i className="ri-error-warning-line mt-0.5 text-lg" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-12 w-full items-center justify-center gap-3 rounded-lg bg-[#0b294d] px-5 text-sm font-semibold text-white transition hover:bg-[#123b68] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign in to dashboard
                  <i className="ri-arrow-right-line text-lg" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-gray-200 pt-4 text-center">
            <a
              href="/"
              className="text-sm text-gray-500 transition hover:text-[#0b294d]"
            >
              <i className="ri-arrow-left-line mr-2" />
              Return to Police Zebra store
            </a>

            <p className="mt-4 text-[11px] tracking-wide text-gray-400">
              © {new Date().getFullYear()} Police Zebra. All rights reserved.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
};

export default AdminLogin;