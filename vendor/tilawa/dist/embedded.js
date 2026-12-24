import { MicrophoneError } from "./errors.js";
import { MEMORIZATION_CLASSES } from "./runtime/capabilities.js";
import { createWordVerifier } from "./runtime/word-verifier.js";
import { createTilawaWith, infoFor, tierKey, verifierKey } from "./tilawa.js";
import { SDK_VERSION } from "./version.js";
export const version = SDK_VERSION;
// Reporting (docs/reporting.md): `createRecorder(session, options)` and `encodeReport(report)` as in
// `@tilawa/core/report`. The host uploads the files itself. A recorder needs the host's `setTimeout` and `clearTimeout`.
export { createRecorder } from "./report/recorder.js";
export { encodeReport } from "./report/artifact.js";
// The session rethrows a subscriber's error on a microtask; QuickJS has no `queueMicrotask`.
globalThis.queueMicrotask ??= (f) => void Promise.resolve().then(f);
/** `createTilawa` on the host: the same `Tilawa`, sessions and events as `@tilawa/core`. */
export async function create(options, host) {
    const tilawa = await createTilawaWith(platform(host), withHostTelemetry(options ?? {}, host));
    // The first session builds the engine's whole-Quran tables: 1.5 s (JavaScriptCore without a JIT) to 2.5 s (QuickJS)
    // on an M4. Reading the capabilities starts a session, so that wait lands here, while the app shows loading.
    void tilawa.capabilities;
    return tilawa;
}
function platform(host) {
    return {
        // Contract §2: mobile without WebGPU runs the lite tier. A desktop host passes `tier: "full"`.
        autoTier: () => "lite",
        telemetry: () => ({ platform: host.platform ?? "embedded", app: host.app ?? "unknown" }),
        async loadModel(o, ctx) {
            const tier = o.manifest ? undefined : ctx.registry.tiers.find((t) => t.tier === ctx.tier);
            const manifest = o.manifest ?? tier?.manifest;
            if (!manifest)
                throw new Error(`No ${ctx.tier} tier in the model registry`);
            const key = tier ? tierKey(tier) : `${manifest.id}/${manifest.file}`;
            const file = { url: tier ? tier.base + manifest.file : ctx.assetBase + key, key, bytes: manifest.bytes, sha256: manifest.sha256 };
            if (o.threads !== undefined)
                file.threads = o.threads;
            if (o.providers)
                file.providers = o.providers;
            const backend = hostBackend(host, await host.loadModel(file));
            const model = { manifest, backend, supported: tier?.supported ?? o.manifest?.supported ?? MEMORIZATION_CLASSES };
            const vSpec = !o.manifest && o.wordVerifier === undefined ? ctx.registry.verifier : undefined;
            if (vSpec && vSpec.inventory === manifest.inventory) {
                try {
                    const vFile = {
                        url: vSpec.base + vSpec.file,
                        key: verifierKey(vSpec),
                        bytes: vSpec.bytes,
                        sha256: vSpec.sha256,
                        ...(o.threads !== undefined && { threads: o.threads }),
                        ...(o.providers && { providers: o.providers }),
                    };
                    model.wordVerifier = createWordVerifier(vSpec, hostBackend(host, await host.loadModel(vFile)));
                }
                catch {
                    // Optional on mirrors/tests that do not serve the v5 word verifier yet.
                }
            }
            return { model, info: infoFor(model, ctx.registry) };
        },
        loadReference: async (_o, ctx, ref) => JSON.parse(await host.loadText({ url: ctx.assetBase + ref.path, key: ref.path, bytes: ref.bytes, sha256: ref.sha256 })),
        async listen() {
            throw new MicrophoneError("unavailable", "The host records audio: push it with session.pushAudio(samples, sampleRate)");
        },
    };
}
const ARRAYS = {
    float32: Float32Array,
    int64: BigInt64Array,
};
/** The elements' own bytes: the whole buffer when the array spans it (every tensor the listener makes does). */
const bytesOf = (a) => a.byteOffset === 0 && a.byteLength === a.buffer.byteLength ? a.buffer : a.buffer.slice(a.byteOffset, a.byteOffset + a.byteLength);
function hostBackend(host, model) {
    return {
        name: host.backend ?? "onnxruntime-native",
        async run(feeds) {
            const out = await host.run(model, Object.entries(feeds).map(([name, t]) => ({ name, type: t.type, dims: [...t.dims], data: bytesOf(t.data) })));
            const res = {};
            // An element type the engine doesn't read yet (a later model's extra head) arrives as raw bytes.
            for (const t of out)
                res[t.name] = { type: t.type, dims: t.dims, data: new (ARRAYS[t.type] ?? Uint8Array)(t.data) };
            return res;
        },
        release: async () => void (await host.release(model)),
    };
}
/** Puts the host's telemetry functions into `options.telemetry`, unless telemetry is turned off with a non-object. */
function withHostTelemetry(o, host) {
    const extra = { ...(host.store !== undefined && { store: host.store }), ...(host.fetch && { fetch: fetchVia(host.fetch) }) };
    const t = o.telemetry;
    if (!Object.keys(extra).length || (t !== undefined && (typeof t !== "object" || t === null)))
        return o;
    return { ...o, telemetry: { ...t, ...extra } };
}
/** A `fetch` (the subset telemetry uses) over the host's HTTP function. */
function fetchVia(send) {
    return async (url, init = {}) => {
        const body = init.body === undefined || init.body === null ? null : typeof init.body === "string" ? init.body : JSON.stringify(init.body);
        const r = await send({ url, method: init.method ?? "GET", headers: { ...init.headers }, body });
        const text = r.body ?? "";
        return { ok: r.status >= 200 && r.status < 300, status: r.status, text: async () => text, json: async () => JSON.parse(text) };
    };
}
