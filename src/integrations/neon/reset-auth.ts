import { createAuthClient } from "@neondatabase/neon-js/auth";

const authUrl = (import.meta.env.VITE_NEON_AUTH_URL as string | undefined)?.replace(/\/$/, "");

export const resetAuth = authUrl ? createAuthClient(authUrl) : null;
