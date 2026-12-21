import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowUp, Eye, FilePlus2, ImagePlus, List, Newspaper, Quote, Video, Save, Send, Trash2, Type } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BureauAppLayout } from "@/components/app/AppLayout";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

type Bloc = { type: "paragraph" | "heading" | "quote" | "list" | "image" | "video"; text?: string; items?: string[]; src?: string; alt?: string };
type Article = { media_diaporama: { type: "image" | "video"; src: string; alt: string }[]; id: string; titre: string; slug: string; chapeau: string; categorie: string; contenu: Bloc[]; image_couverture: string; image_alt: string; auteur: string; meta_titre: string; meta_description: string; statut: string; a_la_une: boolean; publie_le: string | null; temps_lecture: number };
const categories = ["Vie de la mutuelle", "Communiqués", "Actions et événements", "Solidarité et assistance", "Conseils pratiques", "Partenariats", "Éducation et prévention"];
const mediaHistorique = (file: string) => supabase.storage.from("actualites").getPublicUrl("historique/" + file).data.publicUrl;
const imagesCouverture = ["1797414042488.jpg", "1797414047953.jpg", "1797414054853.jpg", "1797414063009.jpg"].map(mediaHistorique);
const imagesDepot = [
  "1797287425961.png", "1797287460073.png", "1797287466519.png", "1797287501145.png",
  "1797287526727.png", "1797287532997.png", "1797287538719.png",
  "1797414042488.jpg", "1797414047953.jpg", "1797414054853.jpg", "1797414063009.jpg",
  "1797377199433.jpg", "1797408175784.jpg", "1797408190436.jpg", "1797408204116.png",
  "1797408209930.png", "1797408214629.png", "1797408223969.png", "1797408228582.png",
  "1797408249772.png", "1797408275942.png", "1797408324672.png", "1797408330004.png",
].map(mediaHistorique);
const normaliserTexte = (value?: string) => (value ?? "").replace(/\\r\\n|\\n|\\r/g, "\n").replace(/\r\n?/g, "\n").replace(/[ \t]*\n[ \t]*(?:\n[ \t]*)+/g, "\n\n").trim();
const normaliserLigne = (value?: string) => normaliserTexte(value).replace(/\s*\n\s*/g, " ").replace(/\s{2,}/g, " ").trim();
const table = () => supabase.from("actualites");
const slugifier = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const lecture = (blocks: Bloc[]) => Math.max(1, Math.ceil(blocks.reduce((n, b) => n + (b.text?.length ?? b.items?.join(" ").length ?? 0), 0) / 900));
async function televerserMedia(blob: Blob, fileName: string): Promise<string> {
  const allowed = ["image/webp", "image/jpeg", "image/png", "image/avif", "image/gif", "video/mp4", "video/webm"];
  if (!allowed.includes(blob.type)) throw new Error("Format média non accepté.");
  const safeName = fileName.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 90) || "media";
  const path = "articles/" + crypto.randomUUID() + "-" + safeName;
  const { data, error } = await supabase.storage.from("actualites").upload(path, blob, { contentType: blob.type, upsert: false, cacheControl: "31536000" });
  if (error || !data?.path) throw new Error(error?.message ?? "Téléversement du média impossible.");
  return supabase.storage.from("actualites").getPublicUrl(data.path).data.publicUrl;
}
async function imageTelechargee(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Sélectionnez un fichier image.");
  if (file.size > 12 * 1024 * 1024) throw new Error("L’image dépasse 12 Mo.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("Image illisible.")); });
    const ratio = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Préparation de l’image impossible.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/webp", 0.82);
    if (data.length > 3_500_000) throw new Error("L’image optimisée reste trop volumineuse.");
    const optimized = await fetch(data).then((response) => response.blob());
    return await televerserMedia(optimized, file.name.replace(/\.[^.]+$/, "") + ".webp");
  } finally { URL.revokeObjectURL(url); }
}
async function videoTelechargee(file: File): Promise<string> {
  if (!file.type.startsWith("video/")) throw new Error("Sélectionnez une vidéo.");
  if (!["video/mp4", "video/webm"].includes(file.type)) throw new Error("Utilisez une vidéo MP4 ou WebM.");
  if (file.size > 95 * 1024 * 1024) throw new Error("La vidéo dépasse 95 Mo.");
  return televerserMedia(file, file.name);
}
const vide = (): Article => ({ id: "", titre: "", slug: "", chapeau: "", categorie: categories[0], contenu: [{ type: "paragraph", text: "" }], media_diaporama: [], image_couverture: "", image_alt: "", auteur: "LE GARROT", meta_titre: "", meta_description: "", statut: "brouillon", a_la_une: false, publie_le: null, temps_lecture: 1 });

export default function GestionActualites() {
  const { user } = useAuth();
  const [items, setItems] = useState<Article[]>([]);
  const [article, setArticle] = useState<Article>(vide);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<"edition" | "liste">("liste");
  const [preview, setPreview] = useState(false);
  const [recherche, setRecherche] = useState("");
  const charger = async () => { const { data, error } = await table().select("*").order("updated_at", { ascending: false }); if (error) throw error; setItems((data ?? []) as unknown as Article[]); };
  useEffect(() => { void charger().catch((e) => setMessage(e.message)); }, []);
  const filtres = useMemo(() => items.filter((x) => (x.titre + x.categorie + x.statut).toLowerCase().includes(recherche.toLowerCase())), [items, recherche]);
  const patch = (p: Partial<Article>) => setArticle((a) => ({ ...a, ...p }));
  const ajouter = (type: Bloc["type"]) => patch({ contenu: [...article.contenu, type === "list" ? { type, items: [""] } : { type, text: "", ...(type === "image" ? { src: "", alt: "" } : {}) }] });
  const modifierBloc = (i: number, b: Bloc) => patch({ contenu: article.contenu.map((x, n) => n === i ? b : x) });
  const retirerBloc = (i: number) => patch({ contenu: article.contenu.filter((_, n) => n !== i) });
  const deplacerBloc = (i: number, delta: number) => { const a = [...article.contenu]; const j = i + delta; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; patch({ contenu: a }); };
  const enregistrer = async (publier: boolean) => {
    setMessage(""); if (article.titre.trim().length < 5) { setMessage("Le titre doit contenir au moins 5 caractères."); return; }
    if (!article.contenu.length) { setMessage("Ajoutez au moins un bloc de contenu."); return; }
    if (article.contenu.some((b) => (b.type === "image" || b.type === "video") && !b.src?.trim())) { setMessage("Sélectionnez un média pour chaque bloc image ou vidéo."); return; }
    setBusy(true);
    try {
      const now = new Date().toISOString();
      const payload = { titre: normaliserLigne(article.titre), slug: slugifier(article.slug || article.titre), chapeau: normaliserLigne(article.chapeau), categorie: article.categorie, contenu: article.contenu.map((b) => ({ ...b, text: normaliserTexte(b.text), items: b.items?.map((item) => normaliserTexte(item)) })), media_diaporama: article.media_diaporama ?? [], image_couverture: article.image_couverture.trim() || null, image_alt: normaliserLigne(article.image_alt), auteur: normaliserLigne(article.auteur) || "LE GARROT", meta_titre: normaliserLigne(article.meta_titre) || null, meta_description: normaliserLigne(article.meta_description) || null, statut: publier ? "publie" : article.statut === "archive" ? "archive" : "brouillon", a_la_une: article.a_la_une, temps_lecture: lecture(article.contenu), publie_le: publier ? (article.publie_le || now) : article.publie_le, modifie_par: user?.id };
      const result = article.id ? await table().update(payload).eq("id", article.id).select().single() : await table().insert({ ...payload, cree_par: user?.id }).select().single();
      if (result.error) throw result.error;
      setArticle(result.data as unknown as Article); await charger(); setMessage(publier ? "Publication mise en ligne." : "Brouillon enregistré."); setMode("liste");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Enregistrement impossible."); }
    finally { setBusy(false); }
  };
  const changerStatut = async (a: Article, statut: string) => { const { error } = await table().update({ statut, publie_le: statut === "publie" ? new Date().toISOString() : a.publie_le, modifie_par: user?.id }).eq("id", a.id); if (error) setMessage(error.message); else { await charger(); setMessage("Statut mis à jour."); } };
  const supprimer = async (a: Article) => { if (!window.confirm("Supprimer définitivement cette actualité ?")) return; const { error } = await table().delete().eq("id", a.id); if (error) setMessage(error.message); else { await charger(); setMessage("Actualité supprimée."); } };
  const commencer = (a?: Article) => { setArticle(a ? { ...a, contenu: a.contenu ?? [] } : vide()); setMode("edition"); setPreview(false); setMessage(""); };
  const previewBloc = (b: Bloc, i: number) => b.type === "heading" ? <h3 key={i} className="my-5 text-2xl font-bold text-[#10275a]">{normaliserTexte(b.text)}</h3> : b.type === "quote" ? <blockquote key={i} className="my-5 border-l-4 border-orange-500 bg-orange-50 p-4 font-semibold">{normaliserTexte(b.text)}</blockquote> : b.type === "list" ? <ul key={i} className="my-4 list-disc pl-6">{(b.items ?? []).map((v, j) => <li key={j}>{normaliserTexte(v)}</li>)}</ul> : b.type === "image" ? <figure key={i} className="my-5"><img src={b.src} alt={b.alt} className="max-h-80 w-full rounded-xl object-cover" /><figcaption className="text-center text-xs text-slate-500">{normaliserTexte(b.alt)}</figcaption></figure> : b.type === "video" ? <figure key={i} className="my-5 overflow-hidden rounded-xl bg-slate-950"><video src={b.src} controls playsInline className="max-h-80 w-full" /><figcaption className="p-2 text-center text-xs text-slate-300">{normaliserTexte(b.alt)}</figcaption></figure> : <p key={i} className="my-4 whitespace-pre-line leading-8">{normaliserTexte(b.text)}</p>;
  return <BureauAppLayout><div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><Link to="/be" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500"><ArrowLeft className="h-4 w-4" /> Tableau de bord</Link><h1 className="mt-3 text-3xl font-extrabold text-[#10275a]">Gestion des actualités</h1></div><Button onClick={() => commencer()}><FilePlus2 className="mr-2 h-4 w-4" />Nouvelle actualité</Button></div>
    {message && <p role="status" className="rounded-xl border bg-white p-3 text-sm">{message}</p>}
    {mode === "liste" ? <section className="rounded-2xl border bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-bold">Publications et brouillons ({items.length})</h2><Input className="max-w-xs" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher…" /></div><div className="mt-4 divide-y">{filtres.map((a) => <article key={a.id} className="flex flex-wrap items-center gap-4 py-4"><div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-100">{a.image_couverture && <img src={a.image_couverture} alt="" className="h-full w-full object-cover" />}</div><div className="min-w-0 flex-1"><p className="font-bold text-[#10275a]">{a.titre}</p><p className="mt-1 text-xs text-slate-500">{a.categorie} · {a.statut} · {a.temps_lecture} min</p></div><Button size="sm" variant="outline" onClick={() => commencer(a)}>Modifier</Button>{a.statut === "publie" ? <Button size="sm" variant="outline" onClick={() => void changerStatut(a, "brouillon")}>Dépublier</Button> : a.statut === "archive" ? <Button size="sm" onClick={() => void changerStatut(a, "brouillon")}>Restaurer</Button> : <Button size="sm" onClick={() => void changerStatut(a, "publie")}>Publier</Button>}{a.statut !== "archive" && <Button size="sm" variant="outline" onClick={() => void changerStatut(a, "archive")}>Archiver</Button>}<Button size="icon" variant="ghost" onClick={() => void supprimer(a)} aria-label="Supprimer"><Trash2 className="h-4 w-4" /></Button></article>)}</div></section> :
    <div className="grid items-start gap-6"><section className="space-y-5 rounded-2xl border bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">Éditeur de publication</h2><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => setPreview(!preview)}><Eye className="mr-2 h-4 w-4" />{preview ? "Édition" : "Aperçu"}</Button><Button size="sm" variant="outline" onClick={() => setMode("liste")}>Fermer</Button></div></div>
      {!preview ? <><div className="grid gap-4 sm:grid-cols-2"><label className="space-y-1 text-sm font-semibold sm:col-span-2">Titre de l’actualité<Input value={article.titre} onChange={(e) => patch({ titre: e.target.value, slug: article.id ? article.slug : slugifier(e.target.value) })} placeholder="Un titre clair et précis" maxLength={180} /></label><label className="space-y-1 text-sm font-semibold sm:col-span-2">Chapô / résumé court<Textarea rows={3} value={article.chapeau} onChange={(e) => patch({ chapeau: e.target.value })} placeholder="Présentez l’information en quelques phrases." /></label><label className="space-y-1 text-sm font-semibold">Famille de publication<select className="h-10 w-full rounded-md border bg-white px-3 text-sm" value={article.categorie} onChange={(e) => patch({ categorie: e.target.value })}>{categories.map((c) => <option key={c}>{c}</option>)}</select></label><label className="space-y-1 text-sm font-semibold">Auteur<Input value={article.auteur} onChange={(e) => patch({ auteur: e.target.value })} /></label><div className="space-y-2 text-sm font-semibold sm:col-span-2"><label className="block">Image de couverture<input type="file" accept="image/*" className="mt-2 block w-full rounded-lg border p-2 text-sm font-normal" onChange={async (e) => { const input = e.currentTarget; const file = input.files?.[0]; if (!file) return; try { patch({ image_couverture: await imageTelechargee(file) }); } catch (error) { setMessage(error instanceof Error ? error.message : "Téléversement impossible."); } input.value = ""; }} /></label>{article.image_couverture && <img src={article.image_couverture} alt={article.image_alt} className="max-h-48 rounded-xl object-cover" />}<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{imagesCouverture.map((src) => <button key={src} type="button" onClick={() => patch({ image_couverture: src, image_alt: "Photographie de la Mutuelle d’Assistance LE GARROT" })} aria-pressed={article.image_couverture === src} className={"overflow-hidden rounded-lg border text-left " + (article.image_couverture === src ? "border-orange-500 ring-2 ring-orange-200" : "border-slate-200")}><img src={src} alt="" className="h-20 w-full object-cover" loading="lazy" /><span className="block px-2 py-1 text-[10px] font-semibold">Utiliser</span></button>)}</div></div><div className="space-y-2 text-sm font-semibold sm:col-span-2"><p>Images et vidéos du diaporama</p>
<input type="file" multiple accept="image/*,video/mp4,video/webm" className="block w-full rounded-lg border p-2 text-sm font-normal" onChange={async (e) => { const input = e.currentTarget; const files = Array.from(input.files ?? []); if (!files.length) return; const current = [...(article.media_diaporama ?? [])]; if (current.length + files.length > 10) { setMessage("Une publication peut contenir au maximum 10 médias complémentaires."); input.value = ""; return; } try { setBusy(true); for (const file of files) { const video = file.type.startsWith("video/"); const src = video ? await videoTelechargee(file) : await imageTelechargee(file); current.push({ type: video ? "video" : "image", src, alt: file.name }); } patch({ media_diaporama: current }); setMessage(files.length + " média(s) ajouté(s)."); } catch (error) { setMessage(error instanceof Error ? error.message : "Téléversement impossible."); } finally { setBusy(false); input.value = ""; } }} />

<div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
  {imagesDepot.map((src) => <button key={src} type="button" disabled={(article.media_diaporama ?? []).some((media) => media.src === src) || (article.media_diaporama ?? []).length >= 10} onClick={() => { const current = article.media_diaporama ?? []; if (current.length >= 10 || current.some((media) => media.src === src)) return; patch({ media_diaporama: [...current, { type: "image", src, alt: "Photographie de la Mutuelle d’Assistance LE GARROT" }] }); }} className="overflow-hidden rounded-lg border border-slate-200 text-left transition hover:border-orange-400 disabled:opacity-40">
    <img src={src} alt="Image disponible dans le dépôt" className="h-20 w-full object-cover" loading="lazy" />
    <span className="block truncate px-2 py-1 text-[10px] font-semibold text-slate-600">Ajouter</span>
  </button>)}
</div>
{(article.media_diaporama ?? []).length > 0 && <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{(article.media_diaporama ?? []).map((media, index) => <div key={media.src} className="relative overflow-hidden rounded-xl border bg-slate-100">{media.type === "video" ? <video src={media.src} muted controls className="h-28 w-full object-cover" /> : <img src={media.src} alt={media.alt} className="h-28 w-full object-cover" />}<div className="flex items-center justify-between gap-2 p-2"><span className="truncate text-[11px] font-medium text-slate-600">{media.alt || (media.type === "video" ? "Vidéo" : "Image")}</span><button type="button" onClick={() => patch({ media_diaporama: (article.media_diaporama ?? []).filter((_, i) => i !== index) })} aria-label="Retirer ce média" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button></div></div>)}</div>}</div><label className="space-y-1 text-sm font-semibold sm:col-span-2">Texte alternatif de la couverture<Input value={article.image_alt} onChange={(e) => patch({ image_alt: e.target.value })} placeholder="Décrivez brièvement l’image" /></label><label className="space-y-1 text-sm font-semibold sm:col-span-2">Adresse de la publication<Input value={article.slug} onChange={(e) => patch({ slug: slugifier(e.target.value) })} /></label><label className="space-y-1 text-sm font-semibold">Titre pour les moteurs de recherche<Input value={article.meta_titre} onChange={(e) => patch({ meta_titre: e.target.value })} maxLength={180} placeholder="Facultatif" /></label><label className="space-y-1 text-sm font-semibold">Description pour les moteurs de recherche<Input value={article.meta_description} onChange={(e) => patch({ meta_description: e.target.value })} maxLength={300} placeholder="Résumé pour les résultats de recherche" /></label></div>
      <div className="rounded-xl border bg-slate-50 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold text-[#10275a]">Corps de l’article</h3></div><div className="flex flex-wrap gap-1"><Button size="sm" variant="outline" onClick={() => ajouter("paragraph")}><Type className="mr-1 h-4 w-4" />Texte</Button><Button size="sm" variant="outline" onClick={() => ajouter("heading")}>Titre</Button><Button size="sm" variant="outline" onClick={() => ajouter("quote")}><Quote className="mr-1 h-4 w-4" />Citation</Button><Button size="sm" variant="outline" onClick={() => ajouter("list")}><List className="mr-1 h-4 w-4" />Liste</Button><Button size="sm" variant="outline" onClick={() => ajouter("image")}><ImagePlus className="mr-1 h-4 w-4" />Image</Button><Button size="sm" variant="outline" onClick={() => ajouter("video")}><Video className="mr-1 h-4 w-4" />Vidéo</Button></div></div>
      <div className="mt-4 space-y-3">{article.contenu.map((b, i) => <div key={i} className="rounded-xl border bg-white p-3"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">{({ paragraph: "Paragraphe", heading: "Intertitre", quote: "Citation", list: "Liste", image: "Image", video: "Vidéo" } as Record<string,string>)[b.type]}</span><div className="flex gap-1"><Button size="icon" variant="ghost" onClick={() => deplacerBloc(i, -1)} aria-label="Monter"><ArrowUp className="h-4 w-4" /></Button><Button size="icon" variant="ghost" onClick={() => deplacerBloc(i, 1)} aria-label="Descendre"><ArrowDown className="h-4 w-4" /></Button><Button size="icon" variant="ghost" onClick={() => retirerBloc(i)} aria-label="Supprimer"><Trash2 className="h-4 w-4" /></Button></div></div>{b.type === "list" ? <Textarea rows={Math.max(2, (b.items?.length ?? 1))} value={(b.items ?? []).join("\n")} onChange={(e) => modifierBloc(i, { ...b, items: e.target.value.split("\n") })} placeholder="Un élément par ligne" /> : (b.type === "image" || b.type === "video") ? <div className="grid gap-2"><input type="file" accept={b.type === "video" ? "video/mp4,video/webm,video/ogg" : "image/*"} className="block w-full rounded-lg border p-2 text-sm" onChange={async (e) => { const input = e.currentTarget; const file = input.files?.[0]; if (!file) return; try { modifierBloc(i, { ...b, src: b.type === "video" ? await videoTelechargee(file) : await imageTelechargee(file) }); } catch (error) { setMessage(error instanceof Error ? error.message : "Téléversement impossible."); } input.value = ""; }} /><Input value={b.alt ?? ""} onChange={(e) => modifierBloc(i, { ...b, alt: e.target.value })} placeholder="Légende et description" />{b.src && (b.type === "video" ? <video src={b.src} controls playsInline className="max-h-56 rounded-lg" /> : <img src={b.src} alt={b.alt ?? ""} className="max-h-56 rounded-lg object-cover" />)}</div> : <Textarea rows={Math.min(12, Math.max(b.type === "paragraph" ? 4 : 2, Math.ceil((b.text?.length ?? 0) / 85) + 1))} value={normaliserTexte(b.text)} onChange={(e) => modifierBloc(i, { ...b, text: e.target.value })} placeholder={b.type === "heading" ? "Intertitre" : "Rédigez votre texte…"} className={b.type === "heading" ? "font-bold" : ""} />}</div>)}</div></div>
      <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={article.a_la_une} onChange={(e) => patch({ a_la_une: e.target.checked })} />Mettre à la une</label></> : <div className="mx-auto max-w-3xl py-4"><p className="text-xs font-bold uppercase text-orange-600">{article.categorie}</p><h1 className="mt-3 text-3xl font-extrabold leading-tight text-[#10275a]">{article.titre || "Titre de l’actualité"}</h1><p className="mt-4 text-lg leading-8 text-slate-600">{article.chapeau}</p>{article.image_couverture && <img src={article.image_couverture} alt={article.image_alt} className="mt-6 max-h-80 w-full rounded-xl object-cover" />}{article.contenu.map(previewBloc)}</div>}
      <div className="flex flex-wrap justify-end gap-2 border-t pt-4"><Button variant="outline" disabled={busy} onClick={() => void enregistrer(false)}><Save className="mr-2 h-4 w-4" />Enregistrer le brouillon</Button><Button disabled={busy} onClick={() => void enregistrer(true)}><Send className="mr-2 h-4 w-4" />{busy ? "Enregistrement…" : "Publier"}</Button></div>
    </section></div>}
  </div></BureauAppLayout>;
}
