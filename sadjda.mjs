// De plaatsen in de Koran waar een sadjda (soedjoed at-tilawa) hoort, per rechtsschool; dezelfde tabel als in de Android-app (Sadjda.kt).
// Alleen ter informatie: of er een sadjda volgt, bepaalt de imam. Door geen imam of docent nagekeken.
export const SCHOOLS = ["Hanafi", "Maliki", "Shafi'i", "Hanbali"];
const [H, M, S, B] = [0, 1, 2, 3], ALL = [H, M, S, B];
// [verzen met de scholen die daar een sadjda rekenen, verschilt per school]. Twee verzen in een rij zijn samen één plaats.
const PLACES = [
  ...["7:206", "13:15", "16:50", "17:109", "19:58", "22:18", "25:60", "27:26", "32:15"].map((v) => [{ [v]: ALL }, false]),
  [{ "22:77": [S, B] }, true], [{ "38:24": [H, M], "38:25": [H] }, true], [{ "41:37": [M], "41:38": [H, S, B] }, false],
  ...["53:62", "84:21", "96:19"].map((v) => [{ [v]: [H, S, B] }, true]),
];
const AT = new Map(PLACES.flatMap((p) => Object.keys(p[0]).map((v) => [v, p])));
export const SAJDA = new Set(AT.keys());
const T = {
  nl: { yes: "Sadjda-vers", differs: "Sadjda · verschilt per school", what: "Neerknieling met het voorhoofd op de grond (soedjoed).", own: "Jouw school, ", no: "telt hier niet als sadjda-vers",
    must: "verplicht (wajib)", good: "aanbevolen", after: ", na ", or: " of ", follow: "In het gezamenlijke gebed volg je de imam. Deze tabel is nog niet nagekeken door een imam of docent." },
  en: { yes: "Verse of sajdah", differs: "Sajdah · differs by school", what: "A prostration with the forehead on the ground (sujud).", own: "Your school, ", no: "not counted as a verse of sajdah here",
    must: "required (wajib)", good: "recommended", after: ", after ", or: " or ", follow: "In congregational prayer you follow the imam. This table has not yet been checked by an imam or teacher." },
};
/** Label bij het vers, of leeg. */
export const label = (v, lang) => { const p = AT.get(v); return !p ? "" : p[1] ? T[lang].differs : T[lang].yes; };
/** Uitleg bij het teruglezen; de eigen school (nummer, of -1) staat bovenaan. */
export function explain(v, own, lang) {
  const p = AT.get(v), t = T[lang];
  if (!p) return [];
  const verses = Object.entries(p[0]), line = (s) => {
    const here = verses.filter(([, who]) => who.includes(s)).map(([x]) => x);
    return `${SCHOOLS[s]}: ` + (!here.length ? t.no : (s === H ? t.must : t.good) + (verses.length > 1 ? t.after + here.join(t.or) : ""));
  };
  return [t.what, ...(own >= 0 ? [t.own + line(own)] : []), ...ALL.filter((s) => s !== own).map(line), t.follow];
}
