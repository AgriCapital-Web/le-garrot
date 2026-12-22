import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ScanLine } from "lucide-react";
import MemberScanner from "@/components/MemberScanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteLayout, PageTitre } from "@/components/site/SiteLayout";

export default function VerifyScan() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");

  const verifier = (value: string) => {
    if (value === "CAMERA_UNAVAILABLE") {
      setMessage("La caméra n’est pas accessible. Vérifiez les autorisations du navigateur ou saisissez l’identifiant du QR code.");
      return;
    }
    const id = value.match(/GAR-\d{5}/i)?.[0]?.toUpperCase() ?? value.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0];
    if (!id) {
      setMessage("Ce QR code ne contient pas un identifiant d’adhésion LE GARROT valide.");
      return;
    }
    navigate("/verify/" + id);
  };

  return (
    <SiteLayout>
      <PageTitre titre="Vérification d’adhérent" sous="Scannez le QR code de la carte ou saisissez son identifiant pour vérifier l’adhésion." />
      <section className="container max-w-xl space-y-5 py-10">
        <div className="rounded-2xl border bg-card p-6 text-center">
          <ScanLine className="mx-auto h-10 w-10 text-accent" />
          <h2 className="mt-3 text-lg font-bold">Scanner une carte d’adhérent</h2>
          <p className="mt-1 text-sm text-muted-foreground">Autorisez l’accès à la caméra pour lire le QR code.</p>
          <Button className="mt-4 w-full" onClick={() => { setMessage(""); setOpen(true); }}>Ouvrir le scanner</Button>
        </div>
        <form className="space-y-2 rounded-2xl border bg-card p-6" onSubmit={(e) => { e.preventDefault(); verifier(code.trim()); }}>
          <label htmlFor="verify-code" className="text-sm font-semibold">Identifiant du QR code</label>
          <Input id="verify-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="GAR-00001 ou collez le lien de vérification" />
          <Button type="submit" variant="outline" className="w-full" disabled={!code.trim()}>Vérifier l’adhérent</Button>
        </form>
        {message && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{message}</p>}
      </section>
      <MemberScanner open={open} onClose={() => setOpen(false)} onResult={(value) => { setOpen(false); verifier(value); }} />
    </SiteLayout>
  );
}
