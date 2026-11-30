import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { adminRequest } from "../services/api";
import { AdminAuthContext, type AdminUser } from "./AdminAuthTypes";

const INACTIVITY_LIMIT = 30 * 60 * 1000; // 30 minutes
const HEARTBEAT_INTERVAL = 5 * 60 * 1000; // 5 minutes

export const AdminAuthProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  const inactivityTimer = useRef<number | null>(null);
  const heartbeatTimer = useRef<number | null>(null);
  const lastActivity = useRef(Date.now());
  const loggingOut = useRef(false);

  const checkSession = useCallback(async () => {
    try {
      const response = await adminRequest<{ admin: AdminUser }>("/me");
      setAdmin(response.admin);
      lastActivity.current = Date.now();
    } catch {
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const login = async (email: string, password: string) => {
    const response = await adminRequest<{ admin: AdminUser }>("/login", {
      method: "POST",
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password,
      }),
    });

    lastActivity.current = Date.now();
    loggingOut.current = false;
    setAdmin(response.admin);
  };

  const logout = useCallback(async () => {
    if (loggingOut.current) return;

    loggingOut.current = true;

    if (inactivityTimer.current !== null) {
      window.clearTimeout(inactivityTimer.current);
      inactivityTimer.current = null;
    }

    if (heartbeatTimer.current !== null) {
      window.clearInterval(heartbeatTimer.current);
      heartbeatTimer.current = null;
    }

    try {
      await adminRequest("/logout", {
        method: "POST",
      });
    } finally {
      setAdmin(null);
      loggingOut.current = false;
    }
  }, []);

  // Automatically log out after 30 minutes without activity.
  useEffect(() => {
    if (!admin) return;

    const expireSession = async () => {
      try {
        await logout();
      } catch {
        setAdmin(null);
      }
    };

    const resetInactivityTimer = () => {
      lastActivity.current = Date.now();

      if (inactivityTimer.current !== null) {
        window.clearTimeout(inactivityTimer.current);
      }

      inactivityTimer.current = window.setTimeout(() => {
        void expireSession();
      }, INACTIVITY_LIMIT);
    };

    const activityEvents = [
      "pointerdown",
      "pointermove",
      "keydown",
      "scroll",
      "touchstart",
    ] as const;

    activityEvents.forEach((event) => {
      window.addEventListener(event, resetInactivityTimer, {
        passive: true,
      });
    });

    resetInactivityTimer();

    return () => {
      activityEvents.forEach((event) => {
        window.removeEventListener(event, resetInactivityTimer);
      });

      if (inactivityTimer.current !== null) {
        window.clearTimeout(inactivityTimer.current);
        inactivityTimer.current = null;
      }
    };
  }, [admin, logout]);

  // Keep the backend session alive while the administrator is active.
  useEffect(() => {
    if (!admin) return;

    heartbeatTimer.current = window.setInterval(async () => {
      const inactiveFor = Date.now() - lastActivity.current;

      if (inactiveFor >= INACTIVITY_LIMIT) {
        return;
      }

      try {
        await adminRequest<{ admin: AdminUser }>("/me");
      } catch {
        setAdmin(null);
      }
    }, HEARTBEAT_INTERVAL);

    return () => {
      if (heartbeatTimer.current !== null) {
        window.clearInterval(heartbeatTimer.current);
        heartbeatTimer.current = null;
      }
    };
  }, [admin]);

  return (
    <AdminAuthContext.Provider
      value={{
        admin,
        loading,
        isAuthenticated: Boolean(admin),
        login,
        logout,
        checkSession,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};
