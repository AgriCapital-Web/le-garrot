import { supabase } from "./client";

export const resetAuth = {
  forgetPassword: {
    emailOtp: ({ email }: { email: string }) =>
      supabase.auth.resetPasswordForEmail(email, {
        redirectTo: typeof window !== "undefined" ? window.location.origin + "/reset?source=bureau" : undefined,
      }),
  },
};
