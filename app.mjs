// Live Quran Translator: alleen meelezen. Tilawa luistert via de microfoon, policy.mjs (gedeeld met de tarawih-volger,
// hier met audio uit) bevestigt het vers, deze module toont de vertaling. Er wordt niets afgespeeld en niets verstuurd.
import { createTilawa } from "@tilawa/core/web";
import { Policy } from "./policy.mjs";
import { LATIN, ARABIC, QUARTER_END } from "./soeras.mjs";

const $ = (id) => document.getElementById(id);
const TESTS = [["luhaidan-qiyamah", "Al-Qiyamah (4 min)"], ["witr-muawwidhat", "witr + du'a"], ["taraweeh-maryam", "tarawih (34 min)"]];

const T = {
  nl: {
    subtitle: "Lees de vertaling mee terwijl de Koran wordt gereciteerd.", start: "Start met luisteren", stop: "Stoppen", language: "Taal",
    textSize: "Tekstgrootte", placeholder: "Hier verschijnt de vertaling van het vers dat wordt gereciteerd.", settings: "Instellingen",
    input: "Microfoon", theme: "Thema", dark: "Donker", light: "Licht", model: "Model", tierFull: "nauwkeurig (68 MB)", tierLite: "licht (25 MB)",
    hear: "Testopname laten horen", quran: "Koran", askStop: "Stoppen met luisteren?", yesStop: "Ja, stoppen", noStop: "Nee, verder luisteren", readBack: "Vorige keer teruglezen", verses: (n) => `${n} ${n === 1 ? "vers" : "verzen"}`, back: "Terug", close: "Sluiten", toLive: "Naar nu", quarter: "Einde van een hizb-kwart", until: "tot",
    readNote: "Herkend door de app, kan fouten bevatten. Alleen de versnummers van de laatste keer worden op dit toestel bewaard.",
    sources: "Neerbuigingsverzen en hizb-kwarten: Tanzil.net (CC BY), telling Hafs. Versherkenning: Tilawa (MIT). Lettertypen: Literata, Inter en Bouazzi Maghribi (SIL OFL).", defaultMic: "Standaardmicrofoon", test: "Testopname",
    note: "Alles gebeurt op dit toestel: er wordt geen geluid opgeslagen of verstuurd. Houd het scherm aan; een browser stopt de microfoon zodra het scherm uitgaat. Een du'a of gewone spraak kan ten onrechte als vers worden herkend. De lichtere tekst is nog niet gereciteerd; die grens is een schatting naar rato van de Arabische woorden.",
    idle: "", loading: "Model laden…", listening: "Luistert", silent: "Hoort niets", stopped: "Gestopt", unconfirmed: "Nog niet zeker", none: "(geen vertaling)",
    states: { acquiring: "Zoekt de plek", locked: "Hoort de recitatie", ambiguous: "Twijfelt over de plek", lost: "Plek kwijt" },
    sajda: "Neerbuigingsvers · volg de imam",
    error: "Fout", translation: "Vertaling", unchanged: "tekst ongewijzigd", version: "versie",
    offline: "klaar voor gebruik zonder internet",
  },
  en: {
    subtitle: "Read the translation while the Quran is being recited.", start: "Start listening", stop: "Stop", language: "Language",
    textSize: "Text size", placeholder: "The translation of the verse being recited appears here.", settings: "Settings",
    input: "Microphone", theme: "Theme", dark: "Dark", light: "Light", model: "Model", tierFull: "accurate (68 MB)", tierLite: "light (25 MB)",
    hear: "Play test recording aloud", quran: "Quran", askStop: "Stop listening?", yesStop: "Yes, stop", noStop: "No, keep listening", readBack: "Read back last session", verses: (n) => `${n} ${n === 1 ? "verse" : "verses"}`, back: "Back", close: "Close", toLive: "Back to now", quarter: "End of a hizb quarter", until: "to",
    readNote: "Recognised by the app and may contain mistakes. Only the verse numbers of the last session are kept on this device.",
    sources: "Verses of prostration and hizb quarters: Tanzil.net (CC BY), Hafs numbering. Verse recognition: Tilawa (MIT). Typefaces: Literata, Inter and Bouazzi Maghribi (SIL OFL).", defaultMic: "Default microphone", test: "Test recording",
    note: "Everything happens on this device: no sound is stored or sent. Keep the screen on; a browser stops the microphone when the screen turns off. A du'a or ordinary speech can be mistaken for a verse. The fainter text has not been recited yet; that boundary is an estimate in proportion to the Arabic words.",
    idle: "", loading: "Loading model…", listening: "Listening", silent: "Hears nothing", stopped: "Stopped", unconfirmed: "Not yet certain", none: "(no translation)",
    states: { acquiring: "Finding the place", locked: "Hears the recitation", ambiguous: "Unsure of the place", lost: "Lost the place" },
    sajda: "Verse of prostration · follow the imam",
    error: "Error", translation: "Translation", unchanged: "text unchanged", version: "version",
    offline: "ready for use without internet",
  },
};
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const lang = () => $("lang").value;
const t = () => T[lang()];

const data = {};
let tilawa = null, tilawaTier = null, mic = null, policy = null, ticker = null, wake = null, testEl = null, stateKey = "idle", current = null, words = null, pos = null;
let session = null, follow = true, lastInput = 0, loudAt = 0, reading = false;
const refOf = (v) => `${v.surah}:${v.ayah}`;
let last = null; // { start, end, verses: [[soera, vers, zeker]] } van de laatste keer
try { last = JSON.parse(localStorage.getItem("lqt.last")); } catch {}

/** Eén scherm tegelijk: home, listen of read. */
function show(id) {
  for (const s of ["home", "listen", "read"]) $(s).hidden = s !== id;
  reading = id === "read";
  if (id === "read") renderRead();
  scrollTo(0, 0);
}

function setState(key) {
  stateKey = key;
  const busy = policy && !["idle", "stopped", "loading"].includes(key);
  const word = busy && performance.now() - loudAt > 10000 ? t().silent : (t()[key] ?? t().states[key] ?? key);
  if ($("state").textContent !== word) $("state").textContent = word;
}

/** Zet alle vaste teksten in de gekozen taal; de verzen op het scherm wisselen mee. */
function applyLang() {
  document.documentElement.lang = lang();
  for (const el of document.querySelectorAll("[data-t]")) el.textContent = t()[el.dataset.t];
  showLast();
  if (reading) renderRead();
  setState(stateKey);
  listInputs();
  if (current) showVerse(current.verse, current.certain);
  else $("nowText").textContent = t().placeholder;
  for (const li of $("log").children) li.lastChild.textContent = text(JSON.parse(li.dataset.v));
}

async function loadLang() {
  const l = lang();
  if (!data[l]) data[l] = await (await fetch(`data/${l}.json`)).json();
  const m = data[l].meta ?? {};
  $("credit").textContent = `${t().translation}: ${m.title ?? data[l].source}, ${m.source ?? "QuranEnc.com"}${m.version ? ` ${t().version} ${m.version}` : ""}${m.url ? " (" + m.url + ")" : ""}, ${t().unchanged}.`;
  applyLang();
}
$("lang").value = localStorage.getItem("lqt.lang") ?? (navigator.language?.startsWith("nl") ? "nl" : "en");
$("lang").addEventListener("change", () => { localStorage.setItem("lqt.lang", lang()); loadLang().catch(fail); });

const bar = () => (document.querySelector("meta[name=theme-color]").content = getComputedStyle(document.documentElement).getPropertyValue("--canvas").trim());
bar();
$("theme").value = document.documentElement.dataset.theme;
$("theme").addEventListener("change", () => {
  document.documentElement.dataset.theme = $("theme").value;
  localStorage.setItem("theme", $("theme").value);
  bar();
});
$("tier").value = localStorage.getItem("lqt.tier") ?? "full";
$("tier").addEventListener("change", () => localStorage.setItem("lqt.tier", $("tier").value));

let size = Number(localStorage.getItem("lqt.size")) || 25;
function setSize(px) {
  size = Math.max(17, Math.min(48, px));
  document.documentElement.style.setProperty("--verse-size", size + "px");
  localStorage.setItem("lqt.size", size);
  keepInView(true);
}
setSize(size);
$("smaller").addEventListener("click", () => setSize(size - 3));
$("larger").addEventListener("click", () => setSize(size + 3));

async function listInputs() {
  const sel = $("input"), keep = sel.value;
  sel.innerHTML = "";
  sel.add(new Option(t().defaultMic, "mic:"));
  // Testopnames staan alleen op de eigen computer, niet in de gepubliceerde app.
  if (LOCAL) for (const [id, label] of TESTS) sel.add(new Option(`${t().test}: ${label}`, "test:" + id));
  try {
    const first = sel.options[1];
    for (const d of await navigator.mediaDevices.enumerateDevices())
      if (d.kind === "audioinput" && d.deviceId && d.deviceId !== "default" && d.label) sel.add(new Option(d.label, "mic:" + d.deviceId), first);
  } catch {}
  if ([...sel.options].some((o) => o.value === keep)) sel.value = keep;
}

const text = (v) => data[lang()]?.verses[`${v.surah}:${v.ayah}`] ?? t().none;

/** De 15 neerbuigingsverzen (Tanzil.net, CC BY). Alleen ter informatie: of er een sujud volgt, bepaalt de imam. */
const SAJDA = new Set(["7:206", "13:15", "16:50", "17:109", "19:58", "22:18", "22:77", "25:60", "27:26", "32:15", "38:24", "41:38", "53:62", "84:21", "96:19"]);

function verseRef(v, name) {
  const el = document.createElement("div");
  el.className = "ref";
  el.append((name ? LATIN[v.surah - 1] + " " : "") + refOf(v));
  if (QUARTER_END.has(refOf(v))) { const r = $("rubNow").cloneNode(true); r.removeAttribute("id"); r.hidden = false; el.append(r); }
  return el;
}

function showVerse(verse, certain) {
  $("listen").classList.remove("empty");
  $("nowRef").textContent = LATIN[verse.surah - 1] + " " + refOf(verse);
  $("rubNow").toggleAttribute("hidden", !QUARTER_END.has(refOf(verse)));
  $("unsure").hidden = certain;
  $("sajda").hidden = !SAJDA.has(refOf(verse));
  renderNow();
}

/** Toont het vers; wat nog niet gereciteerd is staat lichter. De grens is naar rato van de Arabische woorden (schatting). */
function renderNow() {
  if (!current) return;
  const key = `${current.verse.surah}:${current.verse.ayah}`, full = text(current.verse), n = words?.[key];
  const el = $("nowText");
  if (!n || pos?.key !== key) { el.textContent = full; keepInView(); return; }
  const parts = full.split(" "), k = Math.max(0, Math.min(parts.length, Math.round((parts.length * pos.word) / n)));
  const done = document.createElement("span"), rest = document.createElement("span");
  done.textContent = parts.slice(0, k).join(" ");
  rest.textContent = (k ? " " : "") + parts.slice(k).join(" ");
  rest.className = "ahead";
  el.replaceChildren(done, rest);
  keepInView();
}

/** Houdt de regel waar de recitatie is op 45% van het leesvlak, zodat de eerdere tekst erboven leesbaar blijft. Schuift alleen
 *  mee zolang de lezer niet zelf heeft gescrold; de knop "Naar nu" zet het meeschuiven weer aan. */
function keepInView(direct) {
  if (!follow || !current || $("listen").hidden) return;
  const box = $("scroll"), el = $("nowText"), ahead = el.querySelector(".ahead"), b = box.getBoundingClientRect();
  const going = ahead && ahead.textContent.trim();
  const r = (going ? ahead.getClientRects()[0] : null) ?? el.getBoundingClientRect();
  const y = going ? r.top : r.top + 24, d = y - b.top - b.height * 0.45;
  if (Math.abs(d) > size * 0.7) box.scrollBy({ top: d, behavior: direct || matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}
for (const ev of ["wheel", "touchstart", "touchmove", "pointerdown", "keydown"]) $("scroll").addEventListener(ev, () => (lastInput = performance.now()), { passive: true });
$("scroll").addEventListener("scroll", () => {
  if (!current || performance.now() - lastInput > 1200) return;
  follow = false;
  $("live").hidden = false;
});
$("live").addEventListener("click", () => { follow = true; lastInput = 0; $("live").hidden = true; keepInView(); });
addEventListener("resize", () => keepInView(true));

/** De verzen van de laatste keer: alleen nummers, op dit toestel. */
function remember(v, certain) {
  if (!session) return;
  const l = session.verses, p = l.at(-1);
  if (p && p[0] === v.surah && p[1] === v.ayah) p[2] ||= certain ? 1 : 0;
  else l.push([v.surah, v.ayah, certain ? 1 : 0]);
  session.end = Date.now();
  last = session;
  try { localStorage.setItem("lqt.last", JSON.stringify(last)); } catch {}
}
function showLast() {
  $("toRead").hidden = !last?.verses?.length;
  if (last?.verses?.length) $("readCount").textContent = t().verses(last.verses.length);
}
/** Teruglezen: opeenvolgende verzen uit dezelfde soera vormen samen een passage. */
function renderRead() {
  const loc = lang() === "nl" ? "nl-NL" : "en-GB", time = (ms) => new Date(ms).toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
  $("readTitle").textContent = new Date(last.start).toLocaleDateString(loc, { day: "numeric", month: "long", year: "numeric" });
  $("readInfo").textContent = `${time(last.start)} ${t().until} ${time(last.end)} · ${t().verses(last.verses.length)}`;
  const groups = [];
  for (const v of last.verses) {
    const g = groups.at(-1), p = g?.at(-1);
    if (p && p[0] === v[0] && v[1] > p[1] && v[1] - p[1] <= 3) g.push(v); else groups.push([v]);
  }
  $("readList").replaceChildren(...groups.map((g) => {
    const box = document.createElement("section"), ar = document.createElement("p"), h = document.createElement("h3");
    box.className = "passage";
    ar.className = "arabisch"; ar.lang = "ar"; ar.textContent = ARABIC[g[0][0] - 1];
    const a = g[0][1], b = g.at(-1)[1];
    h.textContent = `${LATIN[g[0][0] - 1]} ${g[0][0]}:${a}${b > a ? "-" + b : ""}`;
    box.append(ar, h);
    for (const [surah, ayah, sure] of g) {
      const p = document.createElement("div"), v = { surah, ayah }, ref = verseRef(v);
      p.className = "lees";
      if (!sure) ref.append(" · " + t().unconfirmed);
      if (SAJDA.has(refOf(v))) ref.append(" · " + t().sajda);
      p.append(ref, text(v));
      box.append(p);
    }
    return box;
  }));
}

function act(a) {
  if (a.type !== "show") return;
  // Het vorige vers schuift naar de lijst zodra er een nieuw vers verschijnt.
  if (current && (current.verse.surah !== a.verse.surah || current.verse.ayah !== a.verse.ayah)) {
    const li = document.createElement("li"), span = document.createElement("span");
    li.dataset.v = JSON.stringify(current.verse);
    span.textContent = text(current.verse);
    li.append(verseRef(current.verse, true), span);
    $("log").append(li);
    while ($("log").children.length > 300) $("log").firstChild.remove();
  }
  current = { verse: a.verse, certain: a.certain };
  remember(a.verse, a.certain);
  showVerse(a.verse, a.certain);
}

function fail(e) {
  console.error(e);
  $("err").textContent = `${t().error}: ${e?.reason ? e.reason + " – " : ""}${e?.message ?? e}`;
}

async function start() {
  $("err").textContent = "";
  $("info").textContent = t().loading;
  $("start").disabled = true;
  // Audiocontext en microfoon binnen de klik openen (nodig op iOS).
  const context = new AudioContext();
  const choice = $("input").value;
  let stream;
  if (choice.startsWith("test:")) {
    testEl = new Audio(`test/${choice.slice(5)}.mp3`);
    const src = context.createMediaElementSource(testEl);
    const dest = context.createMediaStreamDestination();
    src.connect(dest);
    if ($("hear").checked) src.connect(context.destination);
    stream = Promise.resolve(dest.stream);
  } else {
    const deviceId = choice.slice(4);
    stream = navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false,
      autoGainControl: false, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) } });
  }
  const prepared = { context, stream, release() { stream.then((s) => s.getTracks().forEach((x) => x.stop()), () => {}); context.close().catch(() => {}); } };
  try {
    await loadLang();
    const tier = $("tier").value;
    if (!tilawa || tilawaTier !== tier) {
      await tilawa?.dispose();
      setState("loading");
      tilawa = await createTilawa({ tier, assetBase: new URL("tilawa/v3/", location.href).href, telemetry: false,
        onProgress: (p) => ($("info").textContent = t().loading + (p.total ? ` ${Math.round((100 * p.loaded) / p.total)}%` : "")) });
      tilawaTier = tier;
    }
    $("info").textContent = "";
    policy = new Policy({ audio: false }, act);
    pos = null; current = null; follow = true; loudAt = performance.now();
    session = { start: Date.now(), end: Date.now(), verses: [] };
    $("log").replaceChildren(); $("listen").classList.add("empty"); $("nowRef").textContent = ""; $("nowText").textContent = t().placeholder;
    for (const id of ["rubNow", "unsure", "sajda", "live"]) $(id).toggleAttribute("hidden", true);
    if (!words) words = await (await fetch("data/words.json")).json().catch(() => null);
    const recitation = tilawa.startFreeRecitation();
    recitation.subscribe((e) => {
      if (e.type !== "position") return;
      setState(e.state);
      const w = e.observed?.[0]?.word;
      policy.onPosition(performance.now(), e.state, w?.surah, w?.ayah);
      if (w && e.state === "locked") { pos = { key: `${w.surah}:${w.ayah}`, word: w.word }; renderNow(); }
    });
    mic = await tilawa.listen(recitation, { prepared, onLevel: (db) => { if (db > -75) loudAt = performance.now(); } });
    if (testEl) { testEl.addEventListener("ended", stop); await testEl.play(); }
    else listInputs();
    ticker = setInterval(() => { policy.tick(performance.now()); setState(stateKey); }, 100);
    setState("listening");
    show("listen");
    $("start").disabled = false;
    await keepAwake();
  } catch (e) {
    prepared.release();
    testEl = null;
    policy = null;
    $("info").textContent = "";
    fail(e);
    $("start").disabled = false;
    setState("idle");
  }
}

async function keepAwake() {
  try { wake = await navigator.wakeLock?.request("screen"); } catch {}
}
// De schermvergrendeling vervalt als de pagina even uit beeld is: opnieuw aanvragen bij terugkomst.
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && mic) keepAwake(); });

async function stop() {
  clearInterval(ticker);
  testEl?.pause();
  testEl = null;
  try { await mic?.stop(); } catch (e) { console.warn(e); }
  mic = null;
  wake?.release().catch(() => {});
  policy = null;
  setState("stopped");
  showLast();
  show("home");
}

$("start").addEventListener("click", start);
$("stop").addEventListener("click", () => $("ask").showModal());
$("yes").addEventListener("click", () => { $("ask").close(); stop(); });
$("no").addEventListener("click", () => $("ask").close());
$("toRead").addEventListener("click", () => show("read"));
$("back").addEventListener("click", () => show("home"));
for (const b of document.querySelectorAll("[data-settings]")) b.addEventListener("click", () => $("sheet").showModal());
$("close").addEventListener("click", () => $("sheet").close());
$("sheet").addEventListener("click", (e) => { if (e.target === $("sheet")) $("sheet").close(); });
window.lqt = { get policy() { return policy; }, get tilawa() { return tilawa; } };
if (!LOCAL) $("hearRow").hidden = true;
applyLang();
loadLang().catch(fail);

// Installeerbaar en offline: de service worker bewaart de app, de vertalingen en (na het eerste gebruik) het model.
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch((e) => console.warn("service worker", e));
