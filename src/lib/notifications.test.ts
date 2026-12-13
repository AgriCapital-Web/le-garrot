import { describe, expect, it } from "vitest";
import { PAYS_INDICATIFS } from "@/data/countries";
import { choisirCanalTelephone } from "./notifications";

describe("répertoire des indicatifs téléphoniques", () => {
  it("contient les pays et territoires avec un indicatif", () => {
    expect(PAYS_INDICATIFS.length).toBeGreaterThanOrEqual(240);
  });

  it("utilise la Côte d'Ivoire comme pays par défaut du formulaire", () => {
    expect(PAYS_INDICATIFS.find((p) => p.code === "CI")?.indicatif).toBe("+225");
  });
});

describe("routage des notifications téléphoniques", () => {
  it("choisit uniquement le SMS pour les numéros ivoiriens", () => {
    expect(choisirCanalTelephone("+225 07 00 00 00 00")).toBe("sms");
    expect(choisirCanalTelephone("2250700000000")).toBe("sms");
  });

  it("choisit uniquement WhatsApp pour les numéros internationaux", () => {
    expect(choisirCanalTelephone("+33 6 00 00 00 00")).toBe("whatsapp");
    expect(choisirCanalTelephone("+1 202 555 0100")).toBe("whatsapp");
  });
});
