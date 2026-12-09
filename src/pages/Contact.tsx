import { useState } from "react";
import { Phone, MessageCircle } from "lucide-react";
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
      <PageTitre titre="Contact" sous="Notre permanence vous répond par téléphone et sur WhatsApp." />
      <div className="container grid gap-6 py-12 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border bg-card p-6">
          <h2 className="text-xl font-bold">Permanence</h2>
          {CONTACTS.map((c) => <a key={c} href={`tel:${c.replace(/\s/g, "")}`} className="flex items-center gap-3 text-lg font-semibold"><Phone className="h-5 w-5 text-accent" />{c}</a>)}
          <Button asChild className="bg-[#25D366] text-white hover:bg-[#25D366]/90"><a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer"><MessageCircle className="mr-2 h-4 w-4" />Écrire sur WhatsApp</a></Button>
        </section>
        <form className="space-y-3 rounded-2xl border bg-card p-6" onSubmit={(e) => { e.preventDefault(); window.open(lien, "_blank"); }}>
          <h2 className="text-xl font-bold">Envoyer un message</h2>
          <Input required maxLength={100} placeholder="Votre nom" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} />
          <Textarea required maxLength={1000} placeholder="Votre message" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
          <Button type="submit" className="w-full bg-accent text-accent-foreground">Envoyer via WhatsApp</Button>
        </form>
      </div>
    </SiteLayout>);
}
