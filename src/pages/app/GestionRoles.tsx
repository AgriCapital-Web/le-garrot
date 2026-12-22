import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Plus, RefreshCw, Save, ShieldCheck, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BureauAppLayout } from "@/components/app/AppLayout";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { creerCompteBureau, reactiverMotDePasseBureau } from "@/lib/bureau-accounts";

type Permission = { permission_key: string; module: string; label: string; description: string };
type Role = { id: string; role_key: string; name: string; description: string; system_role: boolean; active: boolean; permissions: string[] };
type Account = { user_id: string; email: string; username: string; roles: string[]; force_password_change: boolean; is_active: boolean; temporary_password_expires_at: string | null; activated_at: string | null; first_name: string | null; last_name: string | null; phone: string | null; avatar_url: string | null; residence_address: string | null };
type RoleManagementApi = {
  from(table: "app_permissions"): {
    select(columns: string): {
      order(column: string): {
        order(column: string): Promise<{ data: Permission[] | null; error: { message: string } | null }>;
      };
    };
  };
  rpc<T>(name: string, args: Record<string, unknown>): Promise<{ data: T | null; error: { message: string } | null }>;
};

const MODULES: Record<string,string> = {
  dashboard:"Tableau de bord", adhesions:"Adhésions", members:"Adhérents", payments:"Paiements",
  contributions:"Cotisations", deaths:"Décès et assistance", loans:"Prêts", communication:"Communication",
  reports:"Rapports", users:"Utilisateurs", roles:"Rôles et permissions", audit:"Journal d’activité"
};

export default function GestionRoles() {
  const { roles: authRoles, user } = useAuth();
  const isSuperAdmin = authRoles.includes("super_admin");
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selected, setSelected] = useState("");
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [assignUser, setAssignUser] = useState("");
  const [assignRole, setAssignRole] = useState("");
  const [notice, setNotice] = useState("");
  const [accessLink, setAccessLink] = useState("");
  const [accessLinkKind, setAccessLinkKind] = useState<"creation" | "reinitialisation" | null>(null);
  const [copyNotice, setCopyNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState("");
  const [tab, setTab] = useState<"comptes" | "roles">("comptes");

  const selectedRole = roles.find(r => r.id === selected);
  const grouped = useMemo(() => permissions.reduce<Record<string,Permission[]>>((acc,p) => {
    (acc[p.module] ??= []).push(p); return acc;
  },{}),[permissions]);

  const load = async () => {
    const [pr, rr, ar] = await Promise.all([
      (supabase as unknown as RoleManagementApi).from("app_permissions").select("permission_key,module,label,description").order("module").order("label"),
      (supabase as unknown as RoleManagementApi).rpc<Role[]>("lister_roles_autorises", {}),
      (supabase as unknown as RoleManagementApi).rpc<Account[]>("lister_comptes_bureau", {})
    ]);
    if (pr.error) throw pr.error;
    if (rr.error) throw rr.error;
    if (ar.error) throw ar.error;
    setPermissions(pr.data ?? []);
    setRoles(rr.data ?? []);
    setAccounts(ar.data ?? []);
  };

  useEffect(() => { if (isSuperAdmin) void load().catch(e => setError(e.message)); }, [isSuperAdmin]);

  const chooseRole = (id: string) => {
    setSelected(id);
    const role = roles.find(r => r.id === id);
    setName(role?.name ?? "");
    setKey(role?.role_key ?? "");
    setDescription(role?.description ?? "");
    setSelectedPermissions(role?.permissions ?? []);
    setError(""); setNotice("");
  };

  const saveRole = async () => {
    const editing = Boolean(selected);
    setBusy(true); setError(""); setNotice("");
    try {
      const normalized = key.trim().toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"");
      const { error: e } = await (supabase as unknown as RoleManagementApi).rpc<null>("enregistrer_role", {
        _role_key: normalized, _name: name.trim(), _description: description.trim(), _permissions: selectedPermissions
      });
      if (e) throw e;
      await load();
      setNotice("Rôle enregistré. Les permissions sont immédiatement prises en compte.");
      if (!editing) { setSelected(""); setName(""); setKey(""); setDescription(""); setSelectedPermissions([]); }
    } catch (e) { setError(e instanceof Error ? e.message : "Enregistrement impossible."); }
    finally { setBusy(false); }
  };

  const assign = async () => {
    if (!assignUser || !assignRole) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: e } = await (supabase as unknown as RoleManagementApi).rpc<null>("attribuer_role_personnalise", { _user_id: assignUser, _role_id: assignRole });
      if (e) throw e;
      await load();
      setNotice("Rôle attribué au compte.");
    } catch (e) { setError(e instanceof Error ? e.message : "Attribution impossible."); }
    finally { setBusy(false); }
  };

  const remove = async (userId: string, roleId: string) => {
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: e } = await (supabase as unknown as RoleManagementApi).rpc<null>("retirer_role_personnalise", { _user_id: userId, _role_id: roleId });
      if (e) throw e;
      await load(); setNotice("Rôle retiré.");
    } catch (e) { setError(e instanceof Error ? e.message : "Retrait impossible."); }
    finally { setBusy(false); }
  };

  const deleteAccount = async (account: Account) => {
    if (!window.confirm("Révoquer les accès du compte de " + (account.username || account.email) + " ? Son identité Supabase Auth sera conservée pour préserver l’historique, mais ses rôles seront retirés.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: e } = await (supabase as unknown as RoleManagementApi).rpc<null>("supprimer_compte_bureau", { _user_id: account.user_id });
      if (e) throw e;
      await load();
      setNotice("Accès du compte révoqués. L’identité d’authentification est conservée pour préserver l’historique.");
    } catch (e) { setError(e instanceof Error ? e.message : "Suppression impossible."); }
    finally { setBusy(false); }
  };

  const createAccount = async () => {
    if (!newUsername.trim() || !newEmail.trim() || !newRole) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await creerCompteBureau(newUsername.trim().toLowerCase(), newEmail.trim().toLowerCase(), newRole);
      await load(); setNewUsername(""); setNewEmail(""); setNewRole("");
      setAccessLink(result.actionLink || ""); setAccessLinkKind("creation"); setCopyNotice("");
      setNotice(result.emailSent ? "Compte créé. Le lien sécurisé a été envoyé par e-mail et reste disponible ci-dessous pour être copié." : "Compte créé. L’envoi e-mail n’a pas abouti ; copiez le lien sécurisé ci-dessous et transmettez-le au membre par un canal sûr.");
    } catch (e) { setError(e instanceof Error ? e.message : "Création du compte impossible."); }
    finally { setBusy(false); }
  };

  const reactivate = async (account: Account) => {
    if (!window.confirm("Envoyer un code de réinitialisation à l’adresse associée au compte de " + (account.username || account.email) + " ?")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await reactiverMotDePasseBureau(account.user_id);
      await load();
      if (!result.actionLink) throw new Error("Le lien sécurisé de réinitialisation n’a pas été généré.");
      setAccessLink(result.actionLink); setAccessLinkKind("reinitialisation"); setCopyNotice("");
      setNotice(result.emailSent ? "Lien de réinitialisation envoyé par e-mail. Vous pouvez également le copier ci-dessous pour le transmettre au membre." : "Lien généré, mais l’e-mail n’a pas pu être envoyé. Copiez le lien ci-dessous et transmettez-le au membre.");
    } catch (e) { setError(e instanceof Error ? e.message : "Réactivation impossible."); }
    finally { setBusy(false); }
  };

  if (!isSuperAdmin) return <BureauAppLayout><div className="mx-auto max-w-2xl p-8"><h1 className="text-xl font-bold">Accès non autorisé</h1><p className="mt-2 text-sm text-slate-600">La gestion des rôles est réservée au super administrateur.</p></div></BureauAppLayout>;

  return <BureauAppLayout>
    <div className="border-b bg-white px-5 py-6 sm:px-8">
      <Link to="/be" className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#10275a]"><ArrowLeft className="h-4 w-4"/> Retour au tableau de bord</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-[.16em] text-orange-600">Administration des accès</p><h1 className="mt-1 text-2xl font-extrabold text-[#10275a]">Comptes et accès</h1></div>
        <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-2 text-xs font-semibold text-[#10275a]"><ShieldCheck className="h-4 w-4"/> Super administrateur</span>
      </div>
    </div>
    <div className="mx-auto max-w-[1400px] space-y-4 p-3 sm:p-5">
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {accessLink && <section className="rounded-xl border border-blue-200 bg-white p-4 shadow-sm" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-bold text-[#10275a]">{accessLinkKind === "creation" ? "Lien d’activation du nouveau membre" : "Lien de réinitialisation du mot de passe"}</h2><p className="mt-1 text-xs text-slate-500">Le nom d’utilisateur est automatiquement renseigné à l’ouverture. Le membre définit lui-même son mot de passe.</p></div><Button type="button" size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(accessLink).then(() => setCopyNotice("Lien copié."), () => setCopyNotice("Copie automatique indisponible. Sélectionnez le lien pour le copier.")); }}>Copier le lien</Button></div>
        <Input className="mt-3" readOnly value={accessLink} onFocus={e => e.currentTarget.select()} aria-label="Lien sécurisé à transmettre au membre" />
        {copyNotice && <p role="status" className="mt-2 text-xs font-semibold text-[#10275a]">{copyNotice}</p>}
        <p className="mt-2 text-[11px] text-slate-500">Ce lien est personnel : transmettez-le uniquement au membre concerné.</p>
      </section>}
      <div className="flex flex-wrap gap-2 rounded-xl border bg-white p-2"><Button type="button" size="sm" variant={tab==="comptes"?"default":"outline"} onClick={()=>setTab("comptes")}>Comptes du Bureau Exécutif</Button><Button type="button" size="sm" variant={tab==="roles"?"default":"outline"} onClick={()=>setTab("roles")}>Rôles et permissions</Button></div>
      {tab === "roles" && <div className="grid gap-4 xl:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.8fr)]">
        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2"><div><h2 className="font-bold text-[#10275a]">Rôles disponibles</h2><p className="mt-1 text-xs text-slate-500">{roles.length} rôles configurés</p></div><Button size="sm" variant="outline" onClick={() => {setSelected("");setName("");setKey("");setDescription("");setSelectedPermissions([]);}}><Plus className="mr-1 h-4 w-4"/> Nouveau</Button></div>
          <div className="mt-4 space-y-2">{roles.map(role=><button key={role.id} type="button" onClick={()=>chooseRole(role.id)} className={"w-full rounded-xl border p-3 text-left transition "+(selected===role.id?"border-[#10275a] bg-blue-50":"border-slate-200 hover:border-slate-300 hover:bg-slate-50")}><span className="flex items-center justify-between gap-2"><b className="text-sm text-slate-800">{role.name}</b>{role.system_role&&<span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] text-slate-500">Prédéfini</span>}</span><span className="mt-1 block text-xs text-slate-500">{role.permissions.length} permission(s)</span></button>)}</div>
        </section>
        <section className="rounded-2xl border bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2"><div><h2 className="font-bold text-[#10275a]">{selected?"Configurer le rôle":"Créer un rôle"}</h2></div></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block text-xs font-semibold text-slate-600">Nom du rôle</label><Input value={name} onChange={e=>setName(e.target.value)} placeholder="Ex. Responsable accueil" disabled={!!selectedRole?.system_role}/></div>
            <div><label className="mb-1 block text-xs font-semibold text-slate-600">Identifiant technique</label><Input value={key} onChange={e=>setKey(e.target.value)} placeholder="responsable_accueil" disabled={!!selectedRole?.system_role}/></div>
            <div className="sm:col-span-2"><label className="mb-1 block text-xs font-semibold text-slate-600">Description</label><Input value={description} onChange={e=>setDescription(e.target.value)} placeholder="Responsabilités de ce rôle"/></div>
          </div>
          <div className="mt-5 space-y-4">{Object.entries(grouped).map(([module,items])=><div key={module} className="rounded-xl border border-slate-100 p-3"><h3 className="mb-2 text-sm font-bold text-[#10275a]">{MODULES[module]??module}</h3><div className="grid gap-2 sm:grid-cols-2">{items.map(p=><label key={p.permission_key} className="flex cursor-pointer items-start gap-2 rounded-lg p-2 hover:bg-slate-50"><input type="checkbox" className="mt-0.5 accent-[#10275a]" checked={selectedPermissions.includes(p.permission_key)} onChange={e=>setSelectedPermissions(v=>e.target.checked?[...v,p.permission_key]:v.filter(x=>x!==p.permission_key))} disabled={!!selectedRole?.system_role}/><span><span className="block text-xs font-semibold text-slate-700">{p.label}</span><span className="block text-[11px] text-slate-400">{p.description}</span></span></label>)}</div></div>)}</div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4"><span className="text-xs text-slate-500">{selectedPermissions.length} permission(s) sélectionnée(s)</span><Button onClick={()=>void saveRole()} disabled={busy||!name.trim()||!key.trim()} className="bg-[#10275a] hover:bg-[#183a79]"><Save className="mr-2 h-4 w-4"/>{busy?"Enregistrement…":"Enregistrer le rôle"}</Button></div>
        </section>
      </div>}
      {tab === "comptes" && <div className="space-y-4"><section className="rounded-2xl border bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold text-[#10275a]">Créer un compte du Bureau Exécutif</h2></div></div>
        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_1.2fr_1.2fr_1fr_auto]">
          <Input value={newUsername} onChange={e=>setNewUsername(e.target.value.toLowerCase())} placeholder="Nom d’utilisateur" autoComplete="off"/>
          <Input type="email" autoComplete="email" value={newEmail} onChange={e=>setNewEmail(e.target.value.toLowerCase())} placeholder="Adresse e-mail"/>
          <select value={newRole} onChange={e=>setNewRole(e.target.value)} className="h-10 min-w-0 rounded-md border border-input bg-background px-3 text-sm"><option value="">Attribuer un rôle</option>{roles.filter(r=>r.role_key!=="super_admin"&&r.active).map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select>
          <span className="flex items-center text-xs text-slate-500">Accès immédiat</span>
          <Button onClick={()=>void createAccount()} disabled={busy||newUsername.trim().length<3||!newEmail.includes("@")||!newRole} className="bg-[#10275a] hover:bg-[#193b7e]">{busy?"Création…":"Créer le compte"}</Button>
        </div>
        
      </section>
      <section className="rounded-2xl border bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2"><Users className="h-5 w-5 text-[#10275a]"/><div><h2 className="font-bold text-[#10275a]">Attribution des rôles</h2><p className="text-xs text-slate-500">Attribuez un rôle métier à chaque compte. Une nouvelle attribution remplace le rôle précédent.</p></div></div>
        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <select value={assignUser} onChange={e=>setAssignUser(e.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">Choisir un compte</option>{accounts.map(a=><option key={a.user_id} value={a.user_id}>{a.username||a.email} — {a.email}</option>)}</select>
          <select value={assignRole} onChange={e=>setAssignRole(e.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">Choisir un rôle</option>{roles.filter(r=>r.role_key!=="super_admin").map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select>
          <Button onClick={()=>void assign()} disabled={busy||!assignUser||!assignRole}><Check className="mr-2 h-4 w-4"/>Attribuer</Button>
        </div>
        <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[900px] table-auto text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="w-[30%] py-2 pr-3 whitespace-nowrap">Compte</th><th className="w-[22%] py-2 pr-3 whitespace-nowrap">Rôles</th><th className="min-w-[420px] py-2 text-right whitespace-nowrap">Actions</th></tr></thead><tbody>{accounts.map(a=><tr key={a.user_id} className="border-b last:border-0"><td className="min-w-[220px] py-3 pr-3 align-top"><b className="block break-words [overflow-wrap:anywhere]">{a.username||"Sans nom d’utilisateur"}</b><span className="block text-xs text-slate-500">{a.email}</span><span className={"mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold "+(a.is_active?"bg-emerald-50 text-emerald-700":"bg-amber-50 text-amber-700")}>{a.is_active?"Actif":"Changement du mot de passe requis"}</span>{!a.is_active&&a.temporary_password_expires_at&&<span className="mt-1 block text-[10px] text-slate-400">Échéance : {new Date(a.temporary_password_expires_at).toLocaleString("fr-FR")}</span>}</td><td className="min-w-[180px] py-3 pr-3 align-top"><div className="flex flex-wrap gap-1">{roles.filter(r=>a.roles.includes(r.role_key)).map(r=><span key={r.id} className="rounded-full bg-slate-100 px-2 py-1 text-xs">{r.name}</span>)}{a.roles.length===0&&<span className="text-xs text-slate-400">Aucun rôle métier</span>}</div></td><td className="min-w-[420px] py-3 text-right align-top"><div className="flex flex-nowrap justify-end gap-1">{roles.filter(r=>a.roles.includes(r.role_key)&&r.role_key!=="super_admin").map(r=><Button key={r.id} size="sm" variant="ghost" className="h-8 shrink-0 whitespace-nowrap text-xs text-red-600" onClick={()=>void remove(a.user_id,r.id)} disabled={busy}>Retirer {r.name}</Button>)}{a.user_id !== user?.id && a.roles.length>0 && <Button size="sm" variant="outline" className="h-8 shrink-0 whitespace-nowrap text-xs" onClick={()=>void reactivate(a)} disabled={busy}><RefreshCw className="mr-1 h-3.5 w-3.5"/>Réinitialiser le mot de passe</Button>}{a.user_id !== user?.id && !a.roles.includes("super_admin") && <Button size="sm" variant="ghost" className="h-8 shrink-0 whitespace-nowrap text-xs text-red-700" onClick={()=>void deleteAccount(a)} disabled={busy}><Trash2 className="mr-1 h-3.5 w-3.5"/>Révoquer l’accès</Button>}</div></td></tr>)}</tbody></table></div>
      </section></div>}
    </div>
  </BureauAppLayout>;
}
