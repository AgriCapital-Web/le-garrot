export const REGIONS_MEMBRES = [
  "AGNEBY-TIASSA", "BAFING", "BAGOUE", "BELIER", "BERE", "BOUNKANI", "CAVALLY",
  "DISTRICT AUTONOME D'ABIDJAN", "DISTRICT AUTONOME DE YAMOUSSOUKRO", "FOLON",
  "GBEKE", "GBÔKLE", "GÔH", "GONTOUGO", "GRANDS-PONTS", "GUEMON", "HAMBOL",
  "HAUT-SASSANDRA", "IFFOU", "INDENIE-DJUABLIN", "KABADOUGOU", "LA ME",
  "LOH-DJIBOUA", "MARAHOUE", "MORONOU", "NAWA", "N'ZI", "PORO", "SAN-PEDRO",
  "SUD-COMOE", "TCHOLOGO", "TONKPI", "WORODOUGOU", "DIASPORA",
] as const;

export type ZoneMembre = (typeof REGIONS_MEMBRES)[number];
const normaliser = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

const ZONE_PAR_DEPARTEMENT: Record<string, ZoneMembre> = {
  agboville: "AGNEBY-TIASSA", tiassale: "AGNEBY-TIASSA", sikensi: "AGNEBY-TIASSA", taabo: "AGNEBY-TIASSA",
  koro: "BAFING", ouaninou: "BAFING", touba: "BAFING",
  boundiali: "BAGOUE", kouto: "BAGOUE", tengrela: "BAGOUE",
  didievi: "BELIER", djekanou: "BELIER", tiebissou: "BELIER", toumodi: "BELIER",
  dianra: "BERE", kounahiri: "BERE", mankono: "BERE",
  bouna: "BOUNKANI", doropo: "BOUNKANI", nassian: "BOUNKANI", tehini: "BOUNKANI",
  blolequin: "CAVALLY", guiglo: "CAVALLY", tai: "CAVALLY", toulepleu: "CAVALLY",
  abidjan: "DISTRICT AUTONOME D'ABIDJAN",
  attiegouakro: "DISTRICT AUTONOME DE YAMOUSSOUKRO", yamoussoukro: "DISTRICT AUTONOME DE YAMOUSSOUKRO",
  kaniasso: "FOLON", minignan: "FOLON",
  beoumi: "GBEKE", botro: "GBEKE", bouake: "GBEKE", sakassou: "GBEKE",
  fresco: "GBÔKLE", sassandra: "GBÔKLE",
  gagnoa: "GÔH", oume: "GÔH",
  bondoukou: "GONTOUGO", kounfao: "GONTOUGO", sandegue: "GONTOUGO", tanda: "GONTOUGO", transua: "GONTOUGO",
  dabou: "GRANDS-PONTS", grandlahou: "GRANDS-PONTS", jacqueville: "GRANDS-PONTS",
  bangolo: "GUEMON", duekoue: "GUEMON", facobly: "GUEMON", kouibly: "GUEMON",
  dabakala: "HAMBOL", katiola: "HAMBOL", niakaramadougou: "HAMBOL",
  daloa: "HAUT-SASSANDRA", issia: "HAUT-SASSANDRA", vavoua: "HAUT-SASSANDRA", zoukougbeu: "HAUT-SASSANDRA",
  daoukro: "IFFOU", mbahiakro: "IFFOU", ouelle: "IFFOU", prikro: "IFFOU",
  abengourou: "INDENIE-DJUABLIN", agnibilekrou: "INDENIE-DJUABLIN", bettie: "INDENIE-DJUABLIN",
  gbeleban: "KABADOUGOU", madinani: "KABADOUGOU", odienne: "KABADOUGOU", samatiguila: "KABADOUGOU", seguelon: "KABADOUGOU",
  adzope: "LA ME", akoupe: "LA ME", alepe: "LA ME", yakasseattobrou: "LA ME",
  divo: "LOH-DJIBOUA", guitry: "LOH-DJIBOUA", lakota: "LOH-DJIBOUA",
  bonon: "MARAHOUE", bouafle: "MARAHOUE", gohitafla: "MARAHOUE", sinfra: "MARAHOUE", zuenoula: "MARAHOUE",
  arrah: "MORONOU", bongouanou: "MORONOU", mbatto: "MORONOU",
  buyo: "NAWA", gueyo: "NAWA", meagui: "NAWA", soubre: "NAWA",
  bocanda: "N'ZI", dimbokro: "N'ZI", kouassikouassikro: "N'ZI",
  dikodougou: "PORO", korhogo: "PORO", mbengue: "PORO", sinematiali: "PORO",
  sanpedro: "SAN-PEDRO", tabou: "SAN-PEDRO",
  aboisso: "SUD-COMOE", adiake: "SUD-COMOE", grandbassam: "SUD-COMOE", tiapoum: "SUD-COMOE",
  ferkessedougou: "TCHOLOGO", kong: "TCHOLOGO", ouangolodougou: "TCHOLOGO",
  biankouma: "TONKPI", danane: "TONKPI", man: "TONKPI", sipilou: "TONKPI", zouanhounien: "TONKPI",
  kani: "WORODOUGOU", seguela: "WORODOUGOU",
};

export function zoneAdhesion(residenceType?: string | null, departement?: string | null): ZoneMembre | null {
  if (residenceType === "diaspora") return "DIASPORA";
  const key = normaliser(departement || "");
  if (!key) return null;
  const zoneDirecte = REGIONS_MEMBRES.find((zone) => normaliser(zone) === key);
  return zoneDirecte ?? ZONE_PAR_DEPARTEMENT[key] ?? null;
}
