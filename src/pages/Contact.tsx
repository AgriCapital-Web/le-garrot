import { useState } from "react";
import { Phone, MessageCircle, Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";
import { CONTACTS, WHATSAPP } from "@/lib/mutuelle";

export default function Contact() {
  const [f, setF] = useState({ nom: "", message: "" });
  const lien = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Bonjour LE GARROT, je suis ${f.nom.trim().slice(0, 100)}. ${f.message.trim().slice(0, 1000)}`)}`;
  return (
    <SiteLayout>
      <PageTitre titre="Restons en contact" sous="La Mutuelle est à votre écoute pour répondre à vos questions sur l’adhésion, les prestations et le suivi de votre dossier." />
      <section className="container grid gap-6 py-10 md:py-14 lg:grid-cols-[.9fr_1.1fr]">
        <div className="space-y-6">
          <img src="/1797287425961.png" alt="Locaux de la Mutuelle d’Assistance LE GARROT" className="h-56 sm:h-64 w-full rounded-2xl object-cover" loading="lazy" />
          <div className="rounded-2xl bg-[#10275a] p-5 sm:p-7 text-white">
            <p className="text-xs font-extrabold uppercase tracking-[.18em] text-orange-300">Permanence</p>
            <h2 className="mt-3 text-2xl font-bold">Nous sommes disponibles pour vous renseigner.</h2>
            <div className="mt-6 space-y-4">{CONTACTS.map((c) => <a key={c} href={`tel:${c.replace(/\s/g, "")}`} className="flex items-center gap-3 font-semibold"><Phone className="h-5 w-5 text-orange-300" />{c}</a>)}</div>
            <div className="mt-5 flex items-center gap-3 text-sm text-white/70"><Clock3 className="h-4 w-4 text-orange-300" />Contactez la mutuelle pour connaître les horaires d’accueil.</div>
            <Button asChild className="mt-7 bg-[#25D366] font-bold text-white hover:bg-[#1eb85a]"><a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer"><MessageCircle className="mr-2 h-4 w-4" />Écrire sur WhatsApp</a></Button>
          </div>
        </div>
        <form className="h-fit space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7" onSubmit={(e) => { e.preventDefault(); window.open(lien, "_blank", "noopener,noreferrer"); }}>
          <div><p className="text-xs font-extrabold uppercase tracking-[.18em] text-orange-600">Votre message</p><h2 className="mt-2 text-2xl font-extrabold text-[#10275a]">Comment pouvons-nous vous aider ?</h2><p className="mt-2 text-sm leading-6 text-slate-600">Renseignez ces quelques informations. Votre message sera préparé dans WhatsApp.</p></div>
          <div className="space-y-2"><label htmlFor="contact-nom" className="text-sm font-bold">Votre nom</label><Input id="contact-nom" required maxLength={100} placeholder="Nom et prénoms" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></div>
          <div className="space-y-2"><label htmlFor="contact-message" className="text-sm font-bold">Votre message</label><Textarea id="contact-message" required maxLength={1000} rows={5} placeholder="Écrivez votre message…" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></div>
          <Button type="submit" className="h-11 w-full bg-orange-500 font-bold text-white hover:bg-orange-600"><MessageCircle className="mr-2 h-4 w-4" />Continuer sur WhatsApp</Button>
        </form>
      </section>
    </SiteLayout>
  );
}
