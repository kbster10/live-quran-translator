// Afspeelbeleid (stap 5). Pure logica zonder browser- of audio-API's, zodat dezelfde regels in de webpagina,
// in een Node-simulatie en later in de app draaien. De aanroeper levert de klok (ms) en voert de acties uit.
//
//   const p = new Policy(settings, (action) => ...);
//   p.onPosition(nowMs, state, surah, ayah)   bij elk position-event van Tilawa
//   p.tick(nowMs)                             regelmatig (bijv. elke 100 ms)
//   p.onClipEnded(nowMs)                      als de speler klaar is met een clip
//
// Acties: {type:"show", verse, certain}   tekst tonen (certain=false: nog niet bevestigd door een vervolgvers)
//         {type:"play", verse, rate}      clip starten (er speelt er nooit meer dan één)
//         {type:"rate", rate}             snelheid van de lopende clip aanpassen
//         {type:"skip", verse, reason}    vers krijgt geen audio (reason: stale | jump | fatiha | off)
//         {type:"status", text}
//
// De vertaaltekst wordt nooit ingekort: bijhouden gaat alleen via snelheid en overslaan (besluit 3).

export const DEFAULTS = {
  audio: true,
  debounceNextMs: 400, // volgend vers in de reeks: zo lang stabiel voordat het telt
  debounceJumpMs: 1500, // elk ander vers (sprong): langer, tegen flikkeringen naar verkeerde verzen
  catchUpRate: 1.2, // snelheid zodra er een volgend vers klaarstaat (1,15 tot 1,25)
  staleMs: 5000, // een wachtend vers waarvan de opvolger al zo lang bevestigd is, wordt overgeslagen
  jumpAudio: "wait", // "wait": na een sprong pas audio als een vervolgvers de reeks bevestigt (regel voor du'a)
  //                    "now": direct audio, ook na een sprong
  fatihaAudio: true, // Al-Fatiha uitspreken of alleen tonen
};

const AYAHS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];

const key = (v) => `${v.surah}:${v.ayah}`;
const same = (a, b) => a && b && a.surah === b.surah && a.ayah === b.ayah;
/** b volgt direct op a: volgend vers, of vers 1 van de volgende soera na het laatste vers. */
export function follows(a, b) {
  if (!a || !b) return false;
  if (a.surah === b.surah) return b.ayah === a.ayah + 1;
  return b.surah === a.surah + 1 && b.ayah === 1 && a.ayah === AYAHS[a.surah - 1];
}

export class Policy {
  constructor(settings, emit) {
    this.s = { ...DEFAULTS, ...settings };
    this.emit = emit;
    this.candidate = null; // {verse, since}
    this.current = null; // laatst bevestigde vers
    this.inSequence = false; // current is bevestigd door een vervolgvers
    this.queue = []; // [{verse, at}] wachtend op audio
    this.playing = null; // {verse}
    this.stats = { confirmed: 0, played: 0, skipped: { stale: 0, jump: 0, fatiha: 0, off: 0 } };
  }

  set(settings) {
    Object.assign(this.s, settings);
    if (!this.s.audio) this.queue = [];
  }

  onPosition(now, state, surah, ayah) {
    if (state !== "locked" || !surah) {
      this.candidate = null;
      return;
    }
    const verse = { surah, ayah };
    if (same(verse, this.current)) {
      this.candidate = null;
      return;
    }
    if (!same(verse, this.candidate?.verse)) this.candidate = { verse, since: now };
    this.tick(now);
  }

  tick(now) {
    const c = this.candidate;
    if (c) {
      const need = follows(this.current, c.verse) ? this.s.debounceNextMs : this.s.debounceJumpMs;
      if (now - c.since >= need) {
        this.candidate = null;
        this.#confirm(now, c.verse);
      }
    }
    this.#pump(now);
  }

  onClipEnded(now) {
    this.playing = null;
    this.#pump(now);
  }

  #confirm(now, verse) {
    const seq = follows(this.current, verse);
    this.current = verse;
    this.inSequence = seq;
    this.stats.confirmed++;
    this.emit({ type: "show", verse, certain: seq });
    if (!this.s.audio) return this.#skip(verse, "off");
    if (verse.surah === 1 && !this.s.fatihaAudio) return this.#skip(verse, "fatiha");
    if (!seq && this.s.jumpAudio === "wait") return this.#skip(verse, "jump");
    this.queue.push({ verse, at: now });
  }

  #skip(verse, reason) {
    this.stats.skipped[reason]++;
    this.emit({ type: "skip", verse, reason });
  }

  #pump(now) {
    // Verouderd: er staat al een opvolger klaar die zelf langer dan staleMs wacht.
    while (this.queue.length > 1 && now - this.queue[1].at > this.s.staleMs) this.#skip(this.queue.shift().verse, "stale");
    if (this.playing) {
      const rate = this.queue.length ? this.s.catchUpRate : 1;
      if (rate !== this.playing.rate) {
        this.playing.rate = rate;
        this.emit({ type: "rate", rate });
      }
      return;
    }
    const next = this.queue.shift();
    if (!next) return;
    const rate = this.queue.length ? this.s.catchUpRate : 1;
    this.playing = { verse: next.verse, rate };
    this.stats.played++;
    this.emit({ type: "play", verse: next.verse, rate });
  }
}

export { key as verseKey };
