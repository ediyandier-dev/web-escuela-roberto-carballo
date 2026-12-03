import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { sb } from "../lib/supabase";

export const AUTH_QUERY_KEY = ["auth", "user"] as const;

export type AppUser = { id: string; email: string; displayName: string };
export type AuthState =
  | { type: "loading" }
  | { type: "unauthenticated" }
  | { type: "authenticated"; user: AppUser };

export const toAppUser = (u: User): AppUser => ({
  id: u.id,
  email: u.email ?? "",
  displayName: (u.user_metadata?.display_name as string | undefined) || (u.email ?? "").split("@")[0],
});

let listening = false;

export function useAuth() {
  const qc = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: async () => {
      const { data } = await sb.auth.getSession();
      return data.session ? toAppUser(data.session.user) : null;
    },
    staleTime: Infinity,
  });

  useEffect(() => {
    if (listening) return;
    listening = true;
    sb.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") window.dispatchEvent(new Event("rc-password-recovery"));
      qc.setQueryData(AUTH_QUERY_KEY, session ? toAppUser(session.user) : null);
    });
  }, [qc]);

  const authState: AuthState = isPending
    ? { type: "loading" }
    : data
      ? { type: "authenticated", user: data }
      : { type: "unauthenticated" };

  return {
    authState,
    onLogin: (u: AppUser) => qc.setQueryData(AUTH_QUERY_KEY, u),
    logout: async () => {
      await sb.auth.signOut();
      qc.clear();
      qc.setQueryData(AUTH_QUERY_KEY, null);
    },
  };
}
