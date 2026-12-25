import { createContext, useContext } from "react";
import type { AuthTokenResponsePassword } from "@supabase/supabase-js";

export interface AuthContextType {
  user: string | null;
  /** True until the saved session has been checked, so pages don't redirect too early. */
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthTokenResponsePassword>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => useContext(AuthContext)!;
