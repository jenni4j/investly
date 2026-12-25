import { useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";
import { AuthContext } from "./useAuth";

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => setUser(data.session?.user?.email ?? null))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));

    const { data: listener } = supabase.auth.onAuthStateChange((_, session) => {
      setUser(session?.user?.email ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const login = (email: string, password: string) =>
    supabase.auth.signInWithPassword({ email, password });

  const logout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
