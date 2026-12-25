import type { NextFunction, Request, Response } from "express";
import { createClient } from "@supabase/supabase-js";

export interface AuthedUser {
  id: string;
  email: string | null;
  accessToken: string;
}

/** A Supabase client that acts as the signed-in user, so row-level security applies. */
export function makeSupabaseClient(accessToken: string) {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Rejects requests without a valid Supabase login. Handlers read the user with `getUser(res)`. */
export async function requireUser(req: Request, res: Response, next: NextFunction) {
  const accessToken = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? "")?.[1];
  if (!accessToken) {
    res.status(401).json({ error: "Please sign in again." });
    return;
  }

  try {
    const { data, error } = await makeSupabaseClient(accessToken).auth.getUser(accessToken);
    if (error || !data.user) {
      res.status(401).json({ error: "Please sign in again." });
      return;
    }
    res.locals.user = { id: data.user.id, email: data.user.email ?? null, accessToken } satisfies AuthedUser;
  } catch (err) {
    console.error("auth check failed", err);
    res.status(503).json({ error: "Could not check your sign-in. Please try again." });
    return;
  }
  next();
}

export function getUser(res: Response): AuthedUser {
  return res.locals.user as AuthedUser;
}
