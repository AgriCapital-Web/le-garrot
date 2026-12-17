import { createAuthClient } from "@neon/neon-js/auth";
import { neonAuthUrl } from "./client";

export const resetAuth = neonAuthUrl ? createAuthClient(neonAuthUrl) : null;
