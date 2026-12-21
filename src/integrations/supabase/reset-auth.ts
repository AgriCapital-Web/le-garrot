import { supabase } from "./client";

export const resetAuth = {
  forgetPassword: {
    emailOtp: ({ email, source = "bureau" }: { email: string; source?: string }) =>
      supabase.auth.resetPasswordForEmail(email, {
        redirectTo: typeof window !== "undefined"
          ? window.location.origin + "/reset?recovery=1&source=" + encodeURIComponent(source)
          : undefined,
      }),
  },
  changePassword: ({ newPassword }: { currentPassword?: string; newPassword: string; revokeOtherSessions?: boolean }) =>
    supabase.auth.updateUser({ password: newPassword }),
  signOut: () => supabase.auth.signOut(),
};
