// Live Quran Translator: alleen meelezen. Tilawa luistert via de microfoon, volg.mjs bepaalt welk vers er op het scherm komt,
// deze module toont de vertaling. Er wordt niets afgespeeld en niets verstuurd.
import { createTilawa, startMicrophone } from "@tilawa/core/web";
import { Spoor, Volger } from "./volg.mjs";
import { SAJDA, SCHOOLS, label as sajdaLabel, explain } from "./sadjda.mjs";
import { LATIN, ARABIC, QUARTER_END } from "./soeras.mjs";

const $ = (id) => document.getElementById(id);
const TESTS = [["luhaidan-qiyamah", "Al-Qiyamah (4 min)"], ["witr-muawwidhat", "witr + du'a"], ["taraweeh-maryam", "tarawih (34 min)"]];
const LOOKS = ["stilte", "atlas", "paper", "night"], DAY = 864e5;
const RESTART_MS = 20_000, SILENT_MS = 20 * 60_000; // herkenning opnieuw beginnen; vanzelf afronden

const T = {
  nl: {
    subtitle: "Lees live mee met de imam.", start: "Start met luisteren", stop: "Stop met luisteren", language: "Taal", tongue: "Nederlands", quran: "Koran",
    settings: "Instellingen", homeLook: "Startscherm", listenLook: "Tijdens het luisteren", looks: { stilte: "Stilte", atlas: "Atlas", paper: "Papier", night: "Nacht" }, swap: "Dag of nacht",
    textSize: "Lettergrootte", smaller: "Kleinere letters", larger: "Grotere letters", input: "Microfoon", model: "Model", tierFull: "Nauwkeurig (68 MB)", tierLite: "Licht (25 MB)",
    keep: "Gebeden bewaren", keeps: ["Altijd", "3 maanden", "30 dagen", "14 dagen"], school: "Rechtsschool", noSchool: "Niet gekozen", hear: "Testopname laten horen",
    waitTitle: "Luisteren…", waitText: "De vertaling verschijnt zodra het vers is herkend.", retry: "Opnieuw proberen", brokenTitle: "Audio onderbroken",
    broken: { gone: "De microfoon levert geen geluid meer.", muted: "Een andere app gebruikt de microfoon. Is die klaar, dan gaat het vanzelf verder.", denied: "De microfoon is niet toegestaan. Sta hem toe in de instellingen van je browser." },
    askStop: "Stoppen met luisteren?", askStopText: "Je kunt daarna teruglezen wat er is gereciteerd.", yesStop: "Ja, stoppen", noStop: "Nee, verder luisteren",
    wipe: "Alles wissen", askWipe: "Alle gebeden wissen?", askWipeText: "Dit is niet terug te halen.", yesWipe: "Ja, wissen", noWipe: "Nee, bewaren",
    readBack: "Teruglezen", empty: "Nog niets om terug te lezen.", outside: "Buiten Ramadan", verses: (n) => `${n} ${n === 1 ? "vers" : "verzen"}`, unheard: "niet gehoord", back: "Terug", close: "Sluiten",
    toLive: "Naar nu", quarter: "Einde van een hizb-kwart", until: "tot", autoStop: "Vanzelf gestopt na 20 minuten zonder recitatie.",
    readNote: "Herkend door de app, kan fouten bevatten. Alleen versnummers en tijden worden bewaard, en alleen op dit toestel. De maand komt uit de kalender en kan een dag verschillen.",
    sources: "Hizb-kwarten: Tanzil.net (CC BY), telling Hafs. Versherkenning: Tilawa (MIT). Lettertypen: Literata, Inter en Bouazzi Maghribi (SIL OFL).", defaultMic: "Standaardmicrofoon", test: "Testopname",
    note: "Alles gebeurt op dit toestel: er wordt geen geluid opgeslagen of verstuurd. Houd het scherm aan; een browser stopt de microfoon zodra het scherm uitgaat. Een du'a of gewone spraak kan ten onrechte als vers worden herkend. De lichtere tekst is nog niet gereciteerd; die grens is een schatting naar rato van de Arabische woorden.",
    loading: "Model laden…", live: "Live", silent: "Hoort niets", seeking: "Zoekt", interrupted: "Onderbroken", none: "(geen vertaling)",
    error: "Fout", translation: "Vertaling", unchanged: "tekst ongewijzigd", version: "versie",
  },
  en: {
    subtitle: "Read along live with the imam.", start: "Start listening", stop: "Stop listening", language: "Language", tongue: "English", quran: "Quran",
    settings: "Settings", homeLook: "Start screen", listenLook: "While listening", looks: { stilte: "Stillness", atlas: "Atlas", paper: "Paper", night: "Night" }, swap: "Day or night",
    textSize: "Text size", smaller: "Smaller text", larger: "Larger text", input: "Microphone", model: "Model", tierFull: "Accurate (68 MB)", tierLite: "Light (25 MB)",
    keep: "Keep prayers", keeps: ["Always", "3 months", "30 days", "14 days"], school: "School of law", noSchool: "Not chosen", hear: "Play test recording aloud",
    waitTitle: "Listening…", waitText: "The translation appears as soon as the verse is recognised.", retry: "Try again", brokenTitle: "Audio interrupted",
    broken: { gone: "The microphone no longer delivers sound.", muted: "Another app is using the microphone. Once it is done, this continues by itself.", denied: "The microphone is not allowed. Allow it in the settings of your browser." },
    askStop: "Stop listening?", askStopText: "You can read back what was recited afterwards.", yesStop: "Yes, stop", noStop: "No, keep listening",
    wipe: "Erase everything", askWipe: "Erase all prayers?", askWipeText: "This cannot be undone.", yesWipe: "Yes, erase", noWipe: "No, keep them",
    readBack: "Read back", empty: "Nothing to read back yet.", outside: "Outside Ramadan", verses: (n) => `${n} ${n === 1 ? "verse" : "verses"}`, unheard: "not heard", back: "Back", close: "Close",
    toLive: "Back to now", quarter: "End of a hizb quarter", until: "to", autoStop: "Stopped by itself after 20 minutes without recitation.",
    readNote: "Recognised by the app and may contain mistakes. Only verse numbers and times are kept, and only on this device. The month comes from the calendar and may differ by a day.",
    sources: "Hizb quarters: Tanzil.net (CC BY), Hafs numbering. Verse recognition: Tilawa (MIT). Typefaces: Literata, Inter and Bouazzi Maghribi (SIL OFL).", defaultMic: "Default microphone", test: "Test recording",
    note: "Everything happens on this device: no sound is stored or sent. Keep the screen on; a browser stops the microphone when the screen turns off. A du'a or ordinary speech can be mistaken for a verse. The fainter text has not been recited yet; that boundary is an estimate in proportion to the Arabic words.",
    loading: "Loading model…", live: "Live", silent: "Hears nothing", seeking: "Finding the place", interrupted: "Interrupted", none: "(no translation)",
    error: "Error", translation: "Translation", unchanged: "text unchanged", version: "version",
  },
};
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const get = (k, d) => { try { return localStorage.getItem("lqt." + k) ?? d; } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem("lqt." + k, v); return true; } catch { return false; } };

let lang = get("lang", navigator.language?.startsWith("nl") ? "nl" : "en");
const look = { home: get("home", "atlas"), listen: get("listen", "night") };
const t = () => T[lang];
const data = {};
let tilawa = null, tilawaTier = null, loadingModel = null, words = {}, screen = "home", viewing = null;
/** Alles van één keer luisteren; null als er niet geluisterd wordt. */
let run = null;
let current = null, pos = null, follow = true, lastInput = 0, wake = null, testEl = null;
const refOf = (v) => `${v.surah}:${v.ayah}`;
const text = (v) => data[lang]?.verses[refOf(v)] ?? t().none;
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const icon = (id, small) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), u = document.createElementNS("http://www.w3.org/2000/svg", "use"); s.setAttribute("class", small ? "ic s" : "ic"); u.setAttribute("href", "#i-" + id); s.append(u); return s; };

// ---------------------------------------------------------------- bewaarde gebeden: { start, end, verses: [[soera, vers, gehoord]] }
let nights = [];
try {
  nights = JSON.parse(get("nights", "[]"));
  const old = JSON.parse(get("last", "null")); // tot nu toe werd alleen de laatste keer bewaard
  if (old?.verses?.length && !nights.some((n) => n.start === old.start)) nights.unshift({ ...old, verses: old.verses.map(([s, a]) => [s, a, 1]) });
  localStorage.removeItem("lqt.last");
} catch { nights = []; }
function saveNights() {
  const days = [0, 92, 30, 14][+get("keep", 0)] ?? 0;
  if (days) nights = nights.filter((n) => Date.now() - n.end <= days * DAY);
  if (!put("nights", JSON.stringify(nights)) && screen === "home") $("err").textContent = `${t().error}: localStorage`;
}

// ---------------------------------------------------------------- schermen, taal en weergave
function theme() {
  document.documentElement.dataset.theme = screen === "listen" ? look.listen : look.home;
  document.querySelector("meta[name=theme-color]").content = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
  $("shine").hidden = !["paper", "night"].includes(look.listen);
  $("shineIcon").setAttribute("href", look.listen === "night" ? "#i-sun" : "#i-moon");
}
function show(id) {
  screen = id;
  for (const s of ["home", "listen", "nights", "read"]) $(s).hidden = s !== id;
  if (id === "nights") renderNights();
  if (id === "read") renderRead();
  theme();
  scrollTo(0, 0);
}
function renderLooks() {
  for (const box of document.querySelectorAll("[data-look]")) {
    const area = box.dataset.look;
    box.replaceChildren(...LOOKS.map((k) => {
      const s = el("span", "swatch"), b = el("button", "", s, t().looks[k], icon("check"));
      s.dataset.theme = k; b.setAttribute("aria-pressed", look[area] === k);
      b.onclick = () => { look[area] = k; put(area, k); theme(); renderLooks(); };
      return b;
    }));
  }
}
const fill = (id, names, value) => $(id).replaceChildren(...names.map(([v, n]) => new Option(n, v, false, String(v) === String(value))));
/** Zet alle vaste teksten in de gekozen taal; de verzen op het scherm wisselen mee. */
function applyLang() {
  document.documentElement.lang = lang;
  for (const e of document.querySelectorAll("[data-t]")) e.textContent = t()[e.dataset.t];
  for (const e of document.querySelectorAll("[data-label]")) e.setAttribute("aria-label", t()[e.dataset.label]);
  for (const b of $("lang").children) b.setAttribute("aria-pressed", b.value === lang);
  fill("keep", t().keeps.map((n, i) => [i, n]), get("keep", 0));
  fill("school", [[-1, t().noSchool], ...SCHOOLS.map((n, i) => [i, n])], get("school", -1));
  fill("tier", [["full", t().tierFull], ["lite", t().tierLite]], get("tier", "full"));
  renderLooks();
  listInputs();
  if (screen === "nights") renderNights();
  if (screen === "read") renderRead();
  renderState();
  if (current) showVerse(current);
  for (const li of $("log").children) li.lastChild.textContent = text(JSON.parse(li.dataset.v));
}
async function loadLang() {
  const l = lang;
  if (!data[l]) data[l] = await (await fetch(`data/${l}.json`)).json();
  if (l !== lang) return;
  const m = data[l].meta ?? {};
  $("credit").textContent = `${t().translation}: ${m.title ?? data[l].source}, ${m.source ?? "QuranEnc.com"}${m.version ? ` ${t().version} ${m.version}` : ""}${m.url ? " (" + m.url + ")" : ""}, ${t().unchanged}.`;
  applyLang();
}
let size = +get("size", 26);
function setSize(px) {
  size = Math.max(18, Math.min(48, px || 26));
  document.documentElement.style.setProperty("--read", size + "px");
  put("size", size);
  for (const b of document.querySelectorAll("[data-size]")) b.disabled = b.dataset.size < 0 ? size <= 18 : size >= 48;
  keepInView(true);
}
async function listInputs() {
  const sel = $("input"), keep = sel.value, options = [new Option(t().defaultMic, "mic:")];
  try { for (const d of await navigator.mediaDevices.enumerateDevices()) if (d.kind === "audioinput" && d.deviceId && d.deviceId !== "default" && d.label) options.push(new Option(d.label, "mic:" + d.deviceId)); } catch {}
  // Testopnames staan alleen op de eigen computer, niet in de gepubliceerde app.
  if (LOCAL) for (const [id, name] of TESTS) options.push(new Option(`${t().test}: ${name}`, "test:" + id));
  sel.replaceChildren(...options);
  if (options.some((o) => o.value === keep)) sel.value = keep;
  $("micName").textContent = sel.selectedOptions[0].text;
}

// ---------------------------------------------------------------- luisterscherm
/** Wat er in de kop staat. Nooit "Live" als er geen geluid binnenkomt. */
function renderState() {
  if (!run) return;
  const now = performance.now();
  const [word, pic] = run.broken ? [t().interrupted, "lost"] : now - run.loudAt > 10_000 ? [t().silent, "find"] : run.locked ? [t().live, "find"] : [t().seeking, "find"];
  if ($("state").textContent !== word) $("state").textContent = word;
  $("stateIcon").setAttribute("href", "#i-" + pic);
  $("notice").hidden = !run.broken && !!current;
  $("notice").classList.toggle("broken", !!run.broken);
  $("noticeIcon").setAttribute("href", run.broken ? "#i-lost" : "#i-wave");
  $("noticeTitle").textContent = run.broken ? t().brokenTitle : t().waitTitle;
  $("noticeText").textContent = run.broken ? t().broken[run.broken] : t().waitText;
  $("retry").hidden = !run.broken || run.broken === "muted";
}
function verseRef(v, name) {
  const e = el("span", "ref", (name ? LATIN[v.surah - 1] + " · " : "") + refOf(v));
  if (QUARTER_END.has(refOf(v))) { const r = $("rubNow").cloneNode(true); r.removeAttribute("id"); r.removeAttribute("hidden"); e.append(" ", r); }
  return e;
}
function showVerse(v) {
  $("nowRef").textContent = `${LATIN[v.surah - 1]} · ${refOf(v)}`;
  $("nowAr").textContent = ARABIC[v.surah - 1];
  $("rubNow").toggleAttribute("hidden", !QUARTER_END.has(refOf(v)));
  $("sajda").textContent = sajdaLabel(refOf(v), lang);
  $("sajda").hidden = !SAJDA.has(refOf(v));
  renderNow();
}
/** Toont het vers; wat nog niet gereciteerd is staat lichter. De grens is naar rato van de Arabische woorden (schatting). */
function renderNow() {
  if (!current) return;
  const key = refOf(current), full = text(current), n = words[key], box = $("nowText");
  box.classList.toggle("long", full.length > 220);
  const parts = full.split(" "), k = n && pos?.key === key ? Math.max(0, Math.min(parts.length, Math.round((parts.length * pos.word) / n))) : 0;
  box.replaceChildren(el("span", "", parts.slice(0, k).join(" ")), el("span", "ahead", (k ? " " : "") + parts.slice(k).join(" ")));
  keepInView();
}
/** Houdt de regel waar de recitatie is op 45% van het leesvlak, zodat de eerdere tekst erboven leesbaar blijft. Schuift alleen
 *  mee zolang de lezer niet zelf heeft gescrold; de knop "Naar nu" zet het meeschuiven weer aan. */
function keepInView(direct) {
  if (!follow || !current || $("listen").hidden) return;
  const box = $("scroll"), e = $("nowText"), ahead = e.querySelector(".ahead"), b = box.getBoundingClientRect();
  const going = ahead?.textContent.trim(), first = e.firstChild.textContent ? ahead : e.firstChild.nextSibling;
  const y = (going ? first : e.firstChild).getClientRects()[0]?.top ?? e.getBoundingClientRect().top + 26, d = y - b.top - b.height * 0.45;
  if (Math.abs(d) > size * 0.7) box.scrollBy({ top: d, behavior: direct || matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}
/** Een vers komt in beeld. missed: verzen die niet zijn gehoord maar hier wel tussen horen; die staan erboven. */
function onShow({ verse, missed }) {
  const toLog = (v, heard) => {
    const li = el("li", "reading" + (text(v).length > 220 ? " long" : ""), verseRef(v, true), el("span", "", text(v)));
    if (!heard) li.firstChild.append(" · " + t().unheard);
    li.dataset.v = JSON.stringify(v);
    $("log").append(li);
    while ($("log").children.length > 300) $("log").firstChild.remove();
  };
  if (current) toLog(current, true);
  for (const m of missed) { toLog(m, false); run.night.verses.push([m.surah, m.ayah, 0]); }
  run.night.verses.push([verse.surah, verse.ayah, 1]);
  run.night.end = Date.now();
  if (!nights.includes(run.night)) nights.unshift(run.night);
  saveNights();
  current = verse;
  showVerse(verse);
  renderState();
}

// ---------------------------------------------------------------- herkenning
async function getModel() {
  const tier = get("tier", "full");
  if (tilawa && tilawaTier === tier) return tilawa;
  if (loadingModel?.tier !== tier) {
    loadingModel = { tier, job: (async () => {
      await tilawa?.dispose(); tilawa = null;
      const m = await createTilawa({ tier, assetBase: new URL("tilawa/v3/", location.href).href, telemetry: false,
        onProgress: (p) => { if ($("start").disabled) $("info").textContent = t().loading + (p.total ? ` ${Math.round((100 * p.loaded) / p.total)}%` : ""); } });
      tilawa = m; tilawaTier = tier; put("ready", tier);
      return m;
    })() };
    loadingModel.job.catch(() => {}).then(() => { if (loadingModel?.tier === tier) loadingModel = null; });
  }
  return loadingModel.job;
}
/** Een nieuwe sessie op hetzelfde model. Alleen zo raakt Tilawa een oude plek kwijt; de microfoon loopt door. */
function newSession(r) {
  const old = r.session, s = tilawa.startFreeRecitation();
  s.subscribe((e) => {
    if (e.type !== "position" || r !== run || s !== r.session) return;
    const w = e.observed?.[0]?.word, now = performance.now();
    r.locked = e.state === "locked";
    let state = e.state;
    if (w && r.locked) {
      const v = { surah: w.surah, ayah: w.ayah };
      if (!r.spoor.see(now, v, w.word, r.volger.current)) state = "rem"; else pos = { key: refOf(v), word: w.word };
    }
    r.volger.onPosition(now, state, w ? { surah: w.surah, ayah: w.ayah } : null, w?.word);
    if (current && pos?.key === refOf(current)) renderNow();
    renderState();
  });
  r.session = s; r.pending = 0; r.locked = false;
  old?.dispose();
}
/** Wat de microfoonhulp van Tilawa als sessie ziet: geeft het geluid door aan de sessie van dat moment. */
const relay = (r) => ({
  state: "active",
  pushAudio(pcm, rate) {
    const s = r.session, sec = pcm.length / rate;
    r.pending += sec;
    return s.pushAudio(pcm, rate).finally(() => { if (s === r.session) r.pending -= sec; });
  },
  end: async () => [],
});
/** Opent de microfoon. Moet de eerste keer binnen de klik gebeuren (nodig op iOS). */
function openMic(choice) {
  const context = new AudioContext();
  context.resume().catch(() => {});
  let stream;
  if (choice.startsWith("test:")) {
    testEl ??= new Audio(`test/${choice.slice(5)}.mp3`);
    const src = context.createMediaElementSource(testEl), dest = context.createMediaStreamDestination();
    src.connect(dest);
    if ($("hear").checked) src.connect(context.destination);
    stream = Promise.resolve(dest.stream);
  } else {
    const id = choice.slice(4);
    stream = navigator.mediaDevices?.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false, ...(id ? { deviceId: { exact: id } } : {}) } })
      ?? Promise.reject(new Error("getUserMedia"));
  }
  stream.catch(() => {});
  return { context, stream, release() { stream.then((s) => s.getTracks().forEach((x) => x.stop()), () => {}); context.close().catch(() => {}); } };
}
async function listen(r, prepared) {
  const track = (await prepared.stream).getAudioTracks()[0];
  const mic = await startMicrophone(relay(r), { prepared, onLevel: (db) => { const now = performance.now(); r.levelAt = now; if (db > -75) r.loudAt = now; if (r.broken && !track.muted) setBroken(r, null); } });
  if (r !== run) { await mic.stop(); return; }
  r.mic = mic; r.track = track; r.levelAt = performance.now();
  track.addEventListener("ended", () => { if (r === run && r.mic === mic) setBroken(r, "gone"); });
  setBroken(r, null);
}
function setBroken(r, why) {
  if (r.broken === why) return;
  r.broken = why;
  r.locked = false;
  renderState();
}
async function reopen() {
  const r = run;
  if (!r || r.reopening) return;
  r.reopening = true;
  const prepared = openMic(r.choice);
  try {
    await prepared.stream; // eerst zeker weten dat de nieuwe er is
    await r.mic?.stop().catch(() => {});
    newSession(r);
    await listen(r, prepared);
    keepAwake();
  } catch (e) {
    console.warn(e);
    prepared.release();
    if (r === run) setBroken(r, e?.name === "NotAllowedError" || e?.reason === "denied" ? "denied" : "gone");
  } finally { r.reopening = false; }
}
/** Tien keer per seconde: bevestigen, uitval zien, opnieuw beginnen na stilte en vanzelf afronden. */
function beat() {
  const r = run, now = performance.now();
  if (!r) return;
  r.volger.tick(now);
  if (!testEl) {
    if (r.track.muted) setBroken(r, "muted");
    else if (!r.broken && now - r.levelAt > 5000 && !document.hidden) setBroken(r, "gone");
  }
  const newest = r.spoor.lastNewAt;
  if (newest && now - newest >= RESTART_MS && r.restedFor !== newest) { r.restedFor = newest; r.restarts++; newSession(r); }
  // Loopt de herkenning ruim 6 s achter, dan de achterstand overslaan in plaats van achter de imam aan te lopen.
  if (r.pending > 6 && now - r.skippedAt > 60_000) { r.skippedAt = now; r.restarts++; newSession(r); }
  if (now - Math.max(r.startedAt, newest) > SILENT_MS) { stop(t().autoStop); return; }
  renderState();
}
function fail(e) {
  console.error(e);
  $("err").textContent = `${t().error}: ${e?.name === "NotAllowedError" || e?.reason === "denied" ? t().broken.denied : e?.message ?? e}`;
}
async function start() {
  $("err").textContent = "";
  $("info").textContent = t().loading;
  $("start").disabled = true;
  const choice = $("input").value, prepared = openMic(choice);
  try {
    await prepared.stream;
    await loadLang();
    if (!Object.keys(words).length) words = await (await fetch("data/words.json")).json().catch(() => ({}));
    await getModel();
    const nw = (k) => words[k] ?? 0, now = performance.now();
    current = null; pos = null; follow = true;
    run = { choice, spoor: new Spoor(nw, (k) => QUARTER_END.has(k) || SAJDA.has(k)), volger: new Volger(nw, onShow), session: null, pending: 0, locked: false, broken: null,
      startedAt: now, loudAt: now, levelAt: now, skippedAt: -1e6, restarts: 0, night: { start: Date.now(), end: Date.now(), verses: [] } };
    $("log").replaceChildren(); $("nowText").replaceChildren(); $("nowRef").textContent = $("nowAr").textContent = "";
    for (const id of ["rubNow", "sajda", "live"]) $(id).toggleAttribute("hidden", true);
    newSession(run);
    await listen(run, prepared);
    if (testEl) { testEl.addEventListener("ended", () => stop()); await testEl.play(); } else listInputs();
    run.ticker = setInterval(beat, 100);
    $("info").textContent = "";
    show("listen");
    renderState();
    keepAwake();
  } catch (e) {
    prepared.release();
    testEl = null; run?.session?.dispose(); run = null;
    $("info").textContent = "";
    fail(e);
  }
  $("start").disabled = false;
}
async function keepAwake() { try { wake = await navigator.wakeLock?.request("screen"); } catch {} }
// De schermvergrendeling vervalt als de pagina even uit beeld is, en de microfoon kan dan zijn gestopt: bij terugkomst herstellen.
document.addEventListener("visibilitychange", () => {
  if (document.hidden || !run) return;
  keepAwake();
  setTimeout(() => { if (run && !testEl && !run.track.muted && performance.now() - run.levelAt > 1500) reopen(); }, 1600);
});
async function stop(why = "") {
  const r = run;
  if (!r) return;
  run = null;
  clearInterval(r.ticker);
  testEl?.pause(); testEl = null;
  if ($("ask").open) $("ask").close();
  show("home");
  $("info").textContent = why;
  wake?.release().catch(() => {});
  try { await r.mic?.stop(); } catch (e) { console.warn(e); }
  r.session.dispose();
}

// ---------------------------------------------------------------- teruglezen
const loc = () => (lang === "nl" ? "nl-NL" : "en-GB");
const time = (ms) => new Date(ms).toLocaleTimeString(loc(), { hour: "2-digit", minute: "2-digit" });
/** "Ramadan 1448", of leeg. Na zonsondergang (hier: vanaf 16 uur) hoort de avond bij de volgende dag, zoals in de Android-app. */
function ramadan(ms) {
  const d = new Date(ms); if (d.getHours() >= 16) d.setDate(d.getDate() + 1);
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { month: "numeric", year: "numeric" }).formatToParts(d).map((x) => [x.type, x.value]));
    return p.month === "9" ? `Ramadan ${parseInt(p.year)}` : "";
  } catch { return ""; }
}
/** Opeenvolgende verzen uit dezelfde soera vormen samen een passage; Al-Fatiha tussen twee stukken breekt die niet. */
function passages(verses) {
  const out = [];
  for (const v of verses) {
    if (v[0] === 1) continue;
    const g = out.at(-1), p = g?.at(-1);
    if (p && p[0] === v[0] && v[1] > p[1] && v[1] - p[1] <= 3) g.push(v); else if (!p || p[0] !== v[0] || p[1] !== v[1]) out.push([v]);
  }
  return out;
}
const span = (g) => `${LATIN[g[0][0] - 1]} ${g[0][0]}:${g[0][1]}${g.at(-1)[1] > g[0][1] ? "-" + g.at(-1)[1] : ""}`;
function renderNights() {
  const kids = []; let month = null;
  for (const n of nights) {
    const m = ramadan(n.start) || t().outside;
    if (m !== month) { month = m; kids.push(el("h3", "", m)); }
    const what = passages(n.verses).map(span).join(", ") || "Al-Fatiha";
    const b = el("button", "night", el("span", "", el("span", "", what), el("small", "", `${new Date(n.start).toLocaleDateString(loc(), { day: "numeric", month: "long", year: "numeric" })} · ${time(n.start)} ${t().until} ${time(n.end)}`)), icon("right", true));
    b.onclick = () => { viewing = n; show("read"); };
    kids.push(b);
  }
  $("nightList").replaceChildren(...(kids.length ? kids : [el("p", "tiny", t().empty)]));
  $("wipe").hidden = !nights.length;
}
function renderRead() {
  const n = viewing;
  $("readTitle").textContent = new Date(n.start).toLocaleDateString(loc(), { day: "numeric", month: "long", year: "numeric" });
  $("readInfo").textContent = `${time(n.start)} ${t().until} ${time(n.end)} · ${t().verses(n.verses.length)}`;
  $("readList").replaceChildren(...passages(n.verses).map((g) => {
    const ar = el("p", "", ARABIC[g[0][0] - 1]);
    ar.lang = "ar"; ar.dir = "rtl"; ar.style.textAlign = "left";
    return el("section", "passage", ar, el("h3", "", span(g)), ...g.map(([surah, ayah, heard]) => {
      const v = { surah, ayah }, ref = verseRef(v), e = el("div", "reading", ref, text(v)), [what, ...rest] = explain(refOf(v), +get("school", -1), lang);
      if (!heard) ref.append(" · " + t().unheard);
      if (what) e.append(el("div", "why", el("b", "", sajdaLabel(refOf(v), lang)), ...[what, ...rest].map((x) => el("div", "", x))));
      return e;
    }));
  }));
}

// ---------------------------------------------------------------- knoppen
let onYes = null;
/** Vraag met "Nee" als grote knop onderaan, op de plek van de stopknop. */
function ask(kind, yes) {
  $("askTitle").textContent = t()["ask" + kind]; $("askText").textContent = t()["ask" + kind + "Text"];
  $("yes").textContent = t()["yes" + kind]; $("no").textContent = t()["no" + kind];
  onYes = yes;
  $("ask").showModal();
}
document.addEventListener("click", (e) => { if (e.target.closest("button")) navigator.vibrate?.(12); });
$("start").onclick = start;
$("stop").onclick = () => ask("Stop", () => stop());
$("wipe").onclick = () => ask("Wipe", () => { nights = []; saveNights(); renderNights(); });
$("yes").onclick = () => { $("ask").close(); onYes?.(); };
$("no").onclick = () => $("ask").close();
$("retry").onclick = reopen;
$("toRead").onclick = () => show("nights");
$("shine").onclick = () => { look.listen = look.listen === "night" ? "paper" : "night"; put("listen", look.listen); theme(); renderLooks(); };
for (const b of document.querySelectorAll("[data-back]")) b.onclick = () => show(b.dataset.back);
for (const b of document.querySelectorAll("[data-settings]")) b.onclick = () => $("sheet").showModal();
const setLang = (l) => { lang = l; put("lang", l); loadLang().catch(fail); };
for (const b of document.querySelectorAll("[data-tongue]")) b.onclick = () => setLang(lang === "nl" ? "en" : "nl");
for (const b of $("lang").children) b.onclick = () => setLang(b.value);
for (const b of document.querySelectorAll("[data-size]")) b.onclick = () => setSize(size + +b.dataset.size);
for (const d of document.querySelectorAll("dialog")) d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-close]")) d.close(); });
for (const id of ["keep", "school", "tier"]) $(id).onchange = () => { put(id, $(id).value); if (id === "keep") saveNights(); };
$("input").onchange = () => { $("micName").textContent = $("input").selectedOptions[0].text; };
for (const ev of ["wheel", "touchstart", "touchmove", "pointerdown", "keydown"]) $("scroll").addEventListener(ev, () => (lastInput = performance.now()), { passive: true });
$("scroll").addEventListener("scroll", () => { if (!current || performance.now() - lastInput > 1200) return; follow = false; $("live").hidden = false; });
$("live").onclick = () => { follow = true; lastInput = 0; $("live").hidden = true; keepInView(); };
addEventListener("resize", () => keepInView(true));

window.lqt = { get run() { return run; }, get tilawa() { return tilawa; }, reopen, setBroken: (w) => setBroken(run, w) };
$("hearRow").hidden = !LOCAL;
setSize(size);
saveNights();
applyLang();
theme();
loadLang().catch(fail);
// Sneller starten: staat het model al op dit toestel, dan alvast klaarzetten. Zonder klik wordt er nooit iets groots opgehaald.
if (get("ready") === get("tier", "full")) (window.requestIdleCallback ?? setTimeout)(() => getModel().catch((e) => console.warn(e)));

// Installeerbaar en offline: de service worker bewaart de app, de vertalingen en (na het eerste gebruik) het model.
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch((e) => console.warn("service worker", e));
