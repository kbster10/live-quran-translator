// Live Quran Translator: alleen meelezen. Tilawa luistert via de microfoon, policy.mjs (gedeeld met de tarawih-volger,
// hier met audio uit) bevestigt het vers, deze module toont de vertaling. Er wordt niets afgespeeld en niets verstuurd.
import { createTilawa } from "@tilawa/core/web";
import { Policy } from "./policy.mjs";

const $ = (id) => document.getElementById(id);
const SURAHS = "Al-Fatiha,Al-Baqarah,Ali 'Imran,An-Nisa,Al-Ma'idah,Al-An'am,Al-A'raf,Al-Anfal,At-Tawbah,Yunus,Hud,Yusuf,Ar-Ra'd,Ibrahim,Al-Hijr,An-Nahl,Al-Isra,Al-Kahf,Maryam,Ta-Ha,Al-Anbiya,Al-Hajj,Al-Mu'minun,An-Nur,Al-Furqan,Ash-Shu'ara,An-Naml,Al-Qasas,Al-'Ankabut,Ar-Rum,Luqman,As-Sajdah,Al-Ahzab,Saba,Fatir,Ya-Sin,As-Saffat,Sad,Az-Zumar,Ghafir,Fussilat,Ash-Shura,Az-Zukhruf,Ad-Dukhan,Al-Jathiyah,Al-Ahqaf,Muhammad,Al-Fath,Al-Hujurat,Qaf,Adh-Dhariyat,At-Tur,An-Najm,Al-Qamar,Ar-Rahman,Al-Waqi'ah,Al-Hadid,Al-Mujadila,Al-Hashr,Al-Mumtahanah,As-Saff,Al-Jumu'ah,Al-Munafiqun,At-Taghabun,At-Talaq,At-Tahrim,Al-Mulk,Al-Qalam,Al-Haqqah,Al-Ma'arij,Nuh,Al-Jinn,Al-Muzzammil,Al-Muddaththir,Al-Qiyamah,Al-Insan,Al-Mursalat,An-Naba,An-Nazi'at,'Abasa,At-Takwir,Al-Infitar,Al-Mutaffifin,Al-Inshiqaq,Al-Buruj,At-Tariq,Al-A'la,Al-Ghashiyah,Al-Fajr,Al-Balad,Ash-Shams,Al-Layl,Ad-Duha,Ash-Sharh,At-Tin,Al-'Alaq,Al-Qadr,Al-Bayyinah,Az-Zalzalah,Al-'Adiyat,Al-Qari'ah,At-Takathur,Al-'Asr,Al-Humazah,Al-Fil,Quraysh,Al-Ma'un,Al-Kawthar,Al-Kafirun,An-Nasr,Al-Masad,Al-Ikhlas,Al-Falaq,An-Nas".split(",");
const TESTS = [["luhaidan-qiyamah", "Al-Qiyamah (4 min)"], ["witr-muawwidhat", "witr + du'a"], ["taraweeh-maryam", "tarawih (34 min)"]];

const T = {
  nl: {
    subtitle: "Lees de vertaling mee terwijl de Koran wordt gereciteerd", start: "Start met luisteren", stop: "Stop", language: "Taal",
    textSize: "Tekstgrootte", placeholder: "Hier verschijnt de vertaling van het vers dat wordt gereciteerd.", settings: "Instellingen",
    input: "Microfoon", theme: "Thema", dark: "Donker", light: "Licht", model: "Model", tierFull: "nauwkeurig (68 MB)", tierLite: "licht (25 MB)",
    hear: "Testopname laten horen", earlier: "Eerdere verzen", defaultMic: "Standaardmicrofoon", test: "Testopname",
    note: "Alles gebeurt op dit toestel: er wordt geen geluid opgeslagen of verstuurd. Houd het scherm aan; een browser stopt de microfoon zodra het scherm uitgaat. Een du'a of gewone spraak kan ten onrechte als vers worden herkend. De lichtere tekst is nog niet gereciteerd; die grens is een schatting naar rato van de Arabische woorden.",
    idle: "niet gestart", loading: "model laden…", listening: "luistert", stopped: "gestopt", unconfirmed: "nog niet bevestigd", none: "(geen vertaling)",
    states: { acquiring: "zoekt positie", locked: "volgt", ambiguous: "twijfelt", lost: "kwijt" },
    sajda: "Neerbuigingsvers · volg de imam",
    summary: (min, n) => `${min} min · ${n} verzen herkend`, error: "Fout", translation: "Vertaling", unchanged: "tekst ongewijzigd", version: "versie",
    offline: "klaar voor gebruik zonder internet",
  },
  en: {
    subtitle: "Read the translation while the Quran is being recited", start: "Start listening", stop: "Stop", language: "Language",
    textSize: "Text size", placeholder: "The translation of the verse being recited appears here.", settings: "Settings",
    input: "Microphone", theme: "Theme", dark: "Dark", light: "Light", model: "Model", tierFull: "accurate (68 MB)", tierLite: "light (25 MB)",
    hear: "Play test recording aloud", earlier: "Earlier verses", defaultMic: "Default microphone", test: "Test recording",
    note: "Everything happens on this device: no sound is stored or sent. Keep the screen on; a browser stops the microphone when the screen turns off. A du'a or ordinary speech can be mistaken for a verse. The fainter text has not been recited yet; that boundary is an estimate in proportion to the Arabic words.",
    idle: "not started", loading: "loading model…", listening: "listening", stopped: "stopped", unconfirmed: "not yet confirmed", none: "(no translation)",
    states: { acquiring: "finding position", locked: "following", ambiguous: "unsure", lost: "lost" },
    sajda: "Verse of prostration · follow the imam",
    summary: (min, n) => `${min} min · ${n} verses recognised`, error: "Error", translation: "Translation", unchanged: "text unchanged", version: "version",
    offline: "ready for use without internet",
  },
};
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const lang = () => $("lang").value;
const t = () => T[lang()];

const data = {};
let tilawa = null, tilawaTier = null, mic = null, policy = null, ticker = null, wake = null, testEl = null, t0 = 0, stateKey = "idle", current = null, words = null, pos = null;

function setState(key) {
  stateKey = key;
  $("state").textContent = t()[key] ?? t().states[key] ?? key;
}

/** Zet alle vaste teksten in de gekozen taal; de verzen op het scherm wisselen mee. */
function applyLang() {
  document.documentElement.lang = lang();
  for (const el of document.querySelectorAll("[data-t]")) {
    if (el.id === "nowText" && current) continue;
    el.textContent = t()[el.dataset.t];
  }
  showSajda();
  setState(stateKey);
  listInputs();
  if (current) showVerse(current.verse, current.certain);
  for (const li of $("log").children) li.children[1].textContent = text(JSON.parse(li.dataset.v));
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

$("theme").value = document.documentElement.dataset.theme;
$("theme").addEventListener("change", () => {
  document.documentElement.dataset.theme = $("theme").value;
  localStorage.setItem("theme", $("theme").value);
});
$("tier").value = localStorage.getItem("lqt.tier") ?? "full";
$("tier").addEventListener("change", () => localStorage.setItem("lqt.tier", $("tier").value));

let size = Number(localStorage.getItem("lqt.size")) || 25;
function setSize(px) {
  size = Math.max(17, Math.min(48, px));
  document.documentElement.style.setProperty("--verse-size", size + "px");
  localStorage.setItem("lqt.size", size);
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

function showSajda() {
  const on = !!current && SAJDA.has(`${current.verse.surah}:${current.verse.ayah}`);
  $("sajda").hidden = !on;
  $("sajda").textContent = on ? t().sajda : "";
}

function showVerse(verse, certain) {
  showSajda();
  $("now").classList.remove("empty");
  $("now").classList.toggle("uncertain", !certain);
  $("nowNum").textContent = `${verse.surah}:${verse.ayah}`;
  $("nowRef").textContent = SURAHS[verse.surah - 1] + (certain ? "" : "  ·  " + t().unconfirmed);
  renderNow();
}

/** Toont het vers; wat nog niet gereciteerd is staat lichter. De grens is naar rato van de Arabische woorden (schatting). */
function renderNow() {
  if (!current) return;
  const key = `${current.verse.surah}:${current.verse.ayah}`, full = text(current.verse), n = words?.[key];
  const el = $("nowText");
  if (!n || pos?.key !== key) { el.textContent = full; keepCentred(); return; }
  const parts = full.split(" "), k = Math.max(0, Math.min(parts.length, Math.round((parts.length * pos.word) / n)));
  const done = document.createElement("span"), rest = document.createElement("span");
  done.textContent = parts.slice(0, k).join(" ");
  rest.textContent = (k ? " " : "") + parts.slice(k).join(" ");
  rest.className = "ahead";
  el.replaceChildren(done, rest);
  keepCentred();
}

/** Houdt de plek waar de recitatie is iets onder het midden van het scherm (op 60% van de hoogte), zodat de al
 *  gereciteerde tekst erboven leesbaar blijft. Alleen tijdens het luisteren; schuift vloeiend per regel mee. */
function keepCentred() {
  if (!policy || stateKey === "stopped" || stateKey === "idle") return;
  const el = $("nowText"), ahead = el.querySelector(".ahead");
  const r = (ahead && ahead.textContent.trim() ? ahead.getClientRects()[0] : null) ?? el.getBoundingClientRect();
  const y = ahead && ahead.textContent.trim() ? r.top + r.height / 2 : r.top + Math.min(r.height, innerHeight * 0.5) / 2;
  const d = y - innerHeight * 0.6;
  if (Math.abs(d) > Math.max(20, r.height * 0.6)) scrollBy({ top: d, behavior: "smooth" });
}

function act(a) {
  if (a.type !== "show") return;
  // Het vorige vers schuift naar de lijst zodra er een nieuw vers verschijnt.
  if (current && (current.verse.surah !== a.verse.surah || current.verse.ayah !== a.verse.ayah)) {
    const li = document.createElement("li");
    li.dataset.v = JSON.stringify(current.verse);
    li.innerHTML = `<span class="ref"></span><span class="t"></span>`;
    li.children[0].textContent = `${current.verse.surah}:${current.verse.ayah}`;
    li.children[1].textContent = text(current.verse);
    $("log").prepend(li);
    while ($("log").children.length > 300) $("log").lastChild.remove();
  }
  current = { verse: a.verse, certain: a.certain };
  showVerse(a.verse, a.certain);
}

function fail(e) {
  console.error(e);
  $("err").textContent = `${t().error}: ${e?.reason ? e.reason + " – " : ""}${e?.message ?? e}`;
}

async function start() {
  $("err").textContent = "";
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
        onProgress: (p) => ($("info").textContent = p.total ? `${p.stage} ${Math.round((100 * p.loaded) / p.total)}%` : p.stage) });
      tilawaTier = tier;
    }
    $("info").textContent = "";
    policy = new Policy({ audio: false }, act);
    pos = null;
    if (!words) words = await (await fetch("data/words.json")).json().catch(() => null);
    const session = tilawa.startFreeRecitation();
    session.subscribe((e) => {
      if (e.type !== "position") return;
      setState(e.state);
      const w = e.observed?.[0]?.word;
      policy.onPosition(performance.now(), e.state, w?.surah, w?.ayah);
      if (w && e.state === "locked") { pos = { key: `${w.surah}:${w.ayah}`, word: w.word }; renderNow(); }
    });
    mic = await tilawa.listen(session, { prepared, onLevel: (db) => ($("meter").firstChild.style.width = Math.max(0, Math.min(100, (db + 60) * 1.8)) + "%") });
    if (testEl) { testEl.addEventListener("ended", stop); await testEl.play(); }
    else listInputs();
    t0 = performance.now();
    ticker = setInterval(() => policy.tick(performance.now()), 100);
    setState("listening");
    $("stop").disabled = false;
    await keepAwake();
  } catch (e) {
    prepared.release();
    testEl = null;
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
  $("stop").disabled = true;
  clearInterval(ticker);
  testEl?.pause();
  testEl = null;
  try { await mic?.stop(); } catch (e) { console.warn(e); }
  mic = null;
  wake?.release().catch(() => {});
  if (policy) $("info").textContent = t().summary(((performance.now() - t0) / 60000).toFixed(1), policy.stats.confirmed);
  setState("stopped");
  $("start").disabled = false;
}

$("start").addEventListener("click", start);
$("stop").addEventListener("click", stop);
window.lqt = { get policy() { return policy; }, get tilawa() { return tilawa; } };
if (!LOCAL) $("hear").closest("label").hidden = true;
applyLang();
loadLang().catch(fail);

// Installeerbaar en offline: de service worker bewaart de app, de vertalingen en (na het eerste gebruik) het model.
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch((e) => console.warn("service worker", e));
