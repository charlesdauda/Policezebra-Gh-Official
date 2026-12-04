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
      <div className="flex min-h-dvh items-center justify-center bg-(--ivory)">
        <div className="text-center">
          <i
            className="ri-loader-4-line block animate-spin text-[32px] text-(--navy)"
            aria-hidden="true"
          />
          <p className="mt-3 text-[15px] text-(--grey)">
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

  const inputClass =
    "h-11 w-full rounded-md border border-(--border) bg-(--white) pl-11 text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)";

  return (
    <main className="grid min-h-dvh bg-(--white) lg:grid-cols-[1fr_1.1fr]">
      {/* Brand panel (desktop only), fixed to the screen height */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-(--navy) p-12 text-(--white) lg:sticky lg:top-0 lg:flex lg:h-dvh xl:p-16">
        <span
          className="pointer-events-none absolute -right-24 -top-24 size-120 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.12),transparent_70%)]"
          aria-hidden="true"
        />
        <span
          className="pointer-events-none absolute -bottom-40 left-1/4 size-120 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.06),transparent_70%)]"
          aria-hidden="true"
        />

        <div className="relative">
          <p className="text-[14px] font-bold uppercase tracking-[0.25em]">
            Police Zebra
          </p>
          <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.28em] text-white/60">
            Store management
          </p>
        </div>

        <div className="relative pb-10 xl:pb-16">
          <h1 className="flex flex-col font-display text-[clamp(40px,4.2vw,64px)] leading-[0.95] tracking-[-0.045em] lowercase">
            <span className="font-extrabold text-transparent [-webkit-text-stroke:2px_var(--white)]">
              manage your
            </span>
            <span className="font-extrabold text-(--white)">store your way</span>
          </h1>

          <p className="mt-5 max-w-md text-lg leading-normal text-white/75">
            Your central workspace for managing products, inventory, orders,
            customers and the entire Police Zebra shopping experience.
          </p>
        </div>

        <div className="relative flex items-center justify-between border-t border-white/15 pt-6 text-[12px] font-semibold uppercase tracking-widest text-white/60">
          <span>Police Zebra</span>
          <span>Store management portal</span>
        </div>
      </section>

      {/* Login panel */}
      <section className="flex min-h-dvh items-center justify-center px-5 py-8 sm:px-10">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="mb-6 flex justify-center">
            <img
              src={logo}
              alt="Police Zebra"
              className="h-16 w-auto object-contain sm:h-20"
            />
          </div>

          <div className="mb-7 text-center">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-(--black)">
              <span className="h-px w-8 bg-(--navy)" aria-hidden="true" />
              Administrator access
              <span className="h-px w-8 bg-(--navy)" aria-hidden="true" />
            </span>

            <h2 className="mt-3 text-[28px] font-semibold uppercase leading-none tracking-[0.01em] text-(--black) sm:text-[34px]">
              Welcome back
            </h2>

            <p className="mt-3 text-[15px] leading-normal text-(--grey)">
              Sign in to access your Police Zebra management dashboard.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="text-[14px] font-medium text-(--black)"
              >
                Email address
              </label>

              <div className="relative mt-1.5">
                <i
                  className="ri-mail-line pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[18px] text-(--grey)"
                  aria-hidden="true"
                />

                <input
                  id="admin-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Enter administrator email"
                  className={`${inputClass} pr-4`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="text-[14px] font-medium text-(--black)"
              >
                Password
              </label>

              <div className="relative mt-1.5">
                <i
                  className="ri-lock-line pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[18px] text-(--grey)"
                  aria-hidden="true"
                />

                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className={`${inputClass} pr-12`}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((previous) => !previous)}
                  className="absolute right-1 top-1/2 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center text-[20px] text-(--grey) transition-colors hover:text-(--navy)"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  <i
                    className={showPassword ? "ri-eye-off-line" : "ri-eye-line"}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-md border border-red-700/30 bg-red-50 p-4 text-[14px] leading-normal text-red-700"
              >
                <i
                  className="ri-error-warning-line mt-0.5 text-[18px]"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="group flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-md bg-(--navy) px-4 text-[15px] font-semibold uppercase tracking-[0.06em] text-(--white) transition-colors hover:bg-[#061a33] disabled:cursor-wait disabled:opacity-70"
            >
              {submitting ? (
                <>
                  <i
                    className="ri-loader-4-line animate-spin text-xl"
                    aria-hidden="true"
                  />
                  Signing in...
                </>
              ) : (
                <>
                  Sign in to dashboard
                  <i
                    className="ri-arrow-right-line transition-transform duration-200 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </>
              )}
            </button>
          </form>

          <div className="mt-7 border-t border-(--border) pt-5 text-center">
            <a
              href="/"
              className="inline-flex items-center gap-2 text-[14px] font-semibold text-(--grey) transition-colors hover:text-(--navy)"
            >
              <i className="ri-arrow-left-line" aria-hidden="true" />
              Return to Police Zebra store
            </a>

            <p className="mt-4 text-[12px] text-(--grey)">
              © {new Date().getFullYear()} Police Zebra. All rights reserved.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
};

export default AdminLogin;