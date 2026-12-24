/**
 * React Native entry: onnxruntime-react-native. The app supplies model storage (e.g. react-native-fs or Expo
 * FileSystem behind `ModelStorage`) and the microphone (e.g. react-native-live-audio-stream), pushing PCM into
 * `session.pushAudio` at whatever rate it records; the listener resamples.
 */
import * as ort from "onnxruntime-react-native";
import { fetchModel } from "./models.js";
import { ortBackend } from "./ort.js";
import { MODEL_REGISTRY } from "./registry.js";
export * from "./index.js";
export async function loadNativeModel(o) {
    const { tier, bytes } = await fetchModel({
        tier: o.tier ?? "full",
        registry: o.registry ?? MODEL_REGISTRY,
        storage: o.storage,
        allowOverBudget: o.allowOverBudget,
        onProgress: o.onProgress,
    });
    const key = `${tier.id}@${tier.version}/${tier.manifest.file}`;
    const backend = await ortBackend(ort, o.pathOf ? o.pathOf(key) : bytes, "onnxruntime-react-native", {
        executionProviders: o.providers ?? ["cpu"],
        intraOpNumThreads: o.threads ?? 1,
    });
    return { manifest: tier.manifest, backend, supported: tier.supported };
}
