// Volgregels voor alleen meelezen: welke melding van Tilawa telt, en welk vers er op het scherm komt.
// Overgezet uit de Android-app (Meelopen.kt: Spoor, Policy.kt), zonder alles wat met afspelen te maken heeft.
// Zonder browser-API's; tilawa/volg_toets.mjs vergelijkt de uitkomst op echte logboeken met die van de app.
const AYAHS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];

export const key = (v) => `${v.surah}:${v.ayah}`;
const same = (a, b) => !!a && !!b && a.surah === b.surah && a.ayah === b.ayah;
export const next = (a) => a.ayah < AYAHS[a.surah - 1] ? { surah: a.surah, ayah: a.ayah + 1 } : a.surah < 114 ? { surah: a.surah + 1, ayah: 1 } : null;
export const follows = (a, b) => !!a && !!b && same(next(a), b);
/** b ligt 1 tot max verzen na a in de volgorde van de Koran. */
export function within(a, b, max) {
  for (let x = a, i = 0; x && i < max; i++) { x = next(x); if (same(x, b)) return true; }
  return false;
}

/**
 * De rem tegen valse meldingen. words: aantal Arabische woorden van een vers (0: onbekend); stop: na dit vers stoppen imams vaak
 * (einde van een hizb-kwart, of een sadjda-vers).
 * Zwaar (na 5 s zonder nieuw woord, of na zo'n stopplaats): het volgende vers telt pas vanaf woord 3 met twee oplopende woorden.
 * Licht: een volgend vers van 5 woorden of meer dat op woord 1 begint, telt pas bij een hoger woord binnen 4 s.
 */
export class Spoor {
  constructor(words, stop) {
    this.words = words; this.stop = stop;
    this.verse = null; this.word = 0; this.lastNewAt = 0; this.brakes = 0;
    this.held = ""; this.heldWord = 0; this.heldAt = 0; this.heldLight = false;
  }
  /** Mag het beleid deze melding zien? sure: het laatste bevestigde vers. */
  see(now, v, w, sure) {
    const k = key(v), n = this.words(k), cur = this.verse ? key(this.verse) : "";
    const from = follows(this.verse, v) ? cur : sure && key(sure) !== cur && follows(sure, v) ? key(sure) : "";
    const heavy = (from !== "" && this.stop(from)) || (this.lastNewAt > 0 && now - this.lastNewAt > 5000);
    if (this.heldLight && this.held === k && this.heldWord > 0 && now - this.heldAt > 5000) this.heldLight = false;
    let hold = false;
    if (k !== cur && (this.held === k || (from !== "" && (heavy || (w <= 1 && n >= 5))))) {
      if (this.held !== k) { this.held = k; this.heldWord = 0; this.heldLight = !heavy; this.brakes++; }
      const up = this.heldWord > 0 && w > this.heldWord && now - this.heldAt <= 4000;
      if (this.heldLight) hold = !(up && w - this.heldWord <= 3);
      else {
        const run = (n >= 3 && n <= 4 && w >= n) || (up && w - this.heldWord <= 2);
        hold = w < (n >= 1 && n <= 2 ? n : 3) || !run;
      }
      this.heldWord = w; this.heldAt = now;
    }
    if (hold) return false;
    if (k !== cur || w > this.word) this.lastNewAt = now;
    if (k !== cur) { this.held = ""; this.heldWord = 0; }
    this.verse = v; this.word = w;
    return true;
  }
}

/**
 * Welk vers er op het scherm komt. show({ verse, certain, missed }): certain=false is een sprong die pas door een vervolgvers of vijf
 * oplopende woorden is bevestigd; missed: hooguit twee verzen die niet zijn gehoord maar hier wel tussen horen. Een sprong die nooit
 * wordt bevestigd verandert niets aan het scherm.
 */
export class Volger {
  constructor(words, show) {
    this.words = words; this.show = show;
    this.nextMs = 400; this.jumpMs = 1500; this.runWords = 5; this.afterFatihaMs = 30000;
    this.fatihaEndAt = -1e6; this.run = 0; this.lastWord = 0; this.prev = null; this.prevWord = 0;
    this.beforeFatiha = null; this.candidate = null; this.jump = null; this.current = null; this.shown = new Set();
    this.confirmed = 0; this.unconfirmed = 0;
  }
  onPosition(now, state, v, word) {
    if (state !== "locked" || !v) { this.candidate = null; return; }
    if (v.surah === 1 && v.ayah >= 6) this.fatihaEndAt = now;
    this.lastWord = word || 0;
    if (same(v, this.prev)) { if (this.lastWord > this.prevWord) this.run++; } else this.run = follows(this.prev, v) ? this.run + 1 : 0;
    this.prev = v; this.prevWord = this.lastWord;
    if (same(v, this.current)) { this.candidate = null; this.#drop(); return; }
    if (same(v, this.jump?.verse)) { this.candidate = null; this.#weigh(now); return; }
    if (!same(v, this.candidate?.verse)) this.candidate = { verse: v, at: now };
    this.tick(now);
  }
  tick(now) {
    const c = this.candidate;
    if (!c) return;
    const need = follows(this.current, c.verse) || follows(this.jump?.verse, c.verse) || c.verse.surah === 1 ? this.nextMs : this.jumpMs;
    if (now - c.at >= need) { this.candidate = null; this.#confirm(now, c.verse); }
  }
  #drop() { if (this.jump) { this.jump = null; this.unconfirmed++; } }
  #weigh(now) {
    const s = this.jump;
    if (s.opening && now - s.at <= 6000 && this.run >= 2 && this.lastWord >= 3) { this.jump = null; this.#show(s.verse, true, true); }
    else if (this.run >= this.runWords) { this.jump = null; this.#show(s.verse, false, false); }
  }
  #confirm(now, v) {
    const s = this.jump, cur = this.current;
    if (s) {
      if (v.surah !== 1 && !within(cur, v, 4) && within(s.verse, v, 4)) { this.jump = null; this.#show(s.verse, false, false); } else this.#drop();
    }
    const n = this.words(key(v)), strong = this.run >= 1 && this.lastWord >= (n >= 1 && n <= 2 ? n : 3);
    const near = !!this.beforeFatiha && (same(this.beforeFatiha, v) || within(this.beforeFatiha, v, 6));
    const opening = this.current?.surah === 1 && v.surah !== 1 && now - this.fatihaEndAt <= this.afterFatihaMs;
    const afterFatiha = opening && (strong || (near && (this.lastWord >= 2 || this.run >= 1)));
    if (v.surah === 1 || afterFatiha || follows(this.current, v) || (this.current?.surah !== 1 && within(this.current, v, 4))) this.#show(v, true, afterFatiha);
    else { this.jump = { verse: v, at: now, opening }; this.#weigh(now); }
  }
  /** Na Al-Fatiha: vanaf waar de imam was gebleven, of vers 1 als het begin van een soera is gemist. Anders hooguit twee verzen ertussen. */
  #missed(v, opening) {
    if (v.surah === 1) return [];
    const exp = this.beforeFatiha && next(this.beforeFatiha), c = this.current;
    const from = opening && exp && !same(exp, v) && within(exp, v, 2) ? exp
      : opening && v.ayah >= 2 && v.ayah <= 3 ? { surah: v.surah, ayah: 1 }
      : !opening && c && c.surah !== 1 && !follows(c, v) && within(c, v, 3) ? next(c) : null;
    const out = [];
    for (let x = from; x && !same(x, v); x = next(x)) if (!this.shown.has(key(x))) out.push(x);
    return out;
  }
  #show(v, certain, opening) {
    const missed = certain ? this.#missed(v, opening) : [];
    if (v.surah === 1 && this.current?.surah !== 1) { this.beforeFatiha = this.current ?? this.beforeFatiha; this.shown.clear(); }
    this.current = v; this.confirmed++;
    for (const m of missed) this.shown.add(key(m));
    this.shown.add(key(v));
    this.show({ verse: v, certain, missed });
  }
}
