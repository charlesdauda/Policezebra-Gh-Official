
import { createContext } from "react";

export interface AdminUser {
  id: string;
  email: string;
  role: string;
}

export interface AdminAuthContextType {
  admin: AdminUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  checkSession: () => Promise<void>;
}

export const AdminAuthContext =
  createContext<AdminAuthContextType | undefined>(undefined);
