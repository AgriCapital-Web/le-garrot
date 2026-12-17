import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { neon, backendConfigured } from "@/integrations/neon/client";

type User = { id: string; email?: string; name?: string; user_metadata?: Record<string, unknown> };
type PermissionRpcClient = {
  rpc<T>(name: string, args: Record<string, never>): Promise<{ data: T | null; error: { message: string } | null }>;
};
type Ctx = { user: User | null; roles: string[]; permissions: string[]; pret: boolean; forcePasswordChange: boolean };
const C = createContext<Ctx>({ user: null, roles: [], permissions: [], pret: false, forcePasswordChange: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Ctx>({ user: null, roles: [], permissions: [], pret: false, forcePasswordChange: false });
  useEffect(() => {
    let active = true;
    let eventReceived = false;
    let revision = 0;
    if (!backendConfigured) {
      setS({ user: null, roles: [], permissions: [], pret: true, forcePasswordChange: false });
      return () => { active = false; };
    }
    const maj = async (user: User | null) => {
      const currentRevision = ++revision;
      setS((current) => ({ ...current, user, roles: [], permissions: [], pret: false, forcePasswordChange: false }));
      try {
        const [result, permissionResult] = user ? await Promise.all([
          neon.from("user_roles").select("role,force_password_change").eq("user_id", user.id),
          (neon as unknown as PermissionRpcClient).rpc<string[]>("mes_permissions", {}),
        ]) : [{ data: [], error: null }, { data: [], error: null }];
        if (!active || currentRevision !== revision) return;
        setS({
          user,
          roles: result.error ? [] : (result.data ?? []).map((r) => String(r.role)),
          permissions: permissionResult.error || !Array.isArray(permissionResult.data) ? [] : permissionResult.data.map((p: string) => String(p)),
          forcePasswordChange: !result.error && !(result.data ?? []).some((r) => String(r.role) === "super_admin") && (result.data ?? []).some((r) => Boolean(r.force_password_change)),
          pret: true,
        });
      } catch {
        if (active && currentRevision === revision) setS({ user, roles: [], permissions: [], pret: true, forcePasswordChange: false });
      }
    };
    const { data } = neon.auth.onAuthStateChange((_event, session) => {
      eventReceived = true;
      const nextUser = (session?.user as User | undefined) ?? null;
      setS((current) => ({ ...current, user: nextUser, roles: [], permissions: [], pret: false, forcePasswordChange: false }));
      queueMicrotask(() => { if (active) void maj(nextUser); });
    });
    void neon.auth.getSession()
      .then(({ data }) => { if (!eventReceived) void maj((data.session?.user as User | undefined) ?? null); })
      .catch(() => { if (active && !eventReceived) setS({ user: null, roles: [], permissions: [], pret: true, forcePasswordChange: false }); });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);
  return <C.Provider value={s}>{children}</C.Provider>;
}

export const useAuth = () => {
  const c = useContext(C);
  const estAdmin = c.roles.includes("super_admin") || (c.roles.includes("admin") && c.permissions.length > 0);
  const estBureau = (estAdmin || c.roles.includes("bureau")) && (c.roles.includes("super_admin") || c.permissions.length > 0);
  return { ...c, estBureau, estAdmin, hasPermission: (permission: string) => c.roles.includes("super_admin") || c.permissions.includes(permission) };
};

export function Protege({ children, bureau = false, membre = false, permission }: { children: ReactNode; bureau?: boolean; membre?: boolean; permission?: string }) {
  const { user, roles, pret, estBureau, forcePasswordChange, hasPermission } = useAuth();
  const loc = useLocation();
  if (!backendConfigured) return <p className="p-10 text-center text-destructive">Service d’authentification indisponible. Réessayez ultérieurement.</p>;
  if (!pret) return <p className="p-10 text-center text-muted-foreground">Chargement…</p>;
  if (!user) return <Navigate to={(bureau ? "/be/login" : "/login") + "?suite=" + encodeURIComponent(loc.pathname)} replace />;
  if (forcePasswordChange && loc.pathname !== "/be/activation" && loc.pathname !== "/reset") return <Navigate to="/be/activation" replace />;
  const compteBureauEnActivation = forcePasswordChange && roles.some((role) => ["bureau","admin","super_admin"].includes(role));
  if (bureau && !estBureau && !compteBureauEnActivation) return <Navigate to="/be/login" replace />;
  if (membre && estBureau) return <Navigate to="/be" replace />;
  if (permission && !hasPermission(permission)) return <p className="p-10 text-center text-destructive">Accès non autorisé pour votre rôle.</p>;
  return <>{children}</>;
}
