import { validateReport } from "./validate.js";
/**
 * A report's audio travels beside it, not inside the JSON: the recorder and `decodeReport` attach the canonical WAV
 * to the report object they return. Copies of the object (spread, structuredClone, JSON round trip) lose it.
 */
const audioOf = new WeakMap();
/** @internal Pairs a report object with its WAV bytes. */
export function attachAudio(report, wav) {
    audioOf.set(report, wav);
    return report;
}
/** The attached WAV bytes, or undefined for a report object the recorder or `decodeReport` did not return. */
export function reportAudio(report) {
    return audioOf.get(report);
}
/** The portable artifact. Throws when `report` has no attached audio (see `reportAudio`). */
export function encodeReport(report) {
    const wav = audioOf.get(report);
    if (!wav)
        throw new TypeError("This report has no audio attached; use the object createRecorder or decodeReport returned");
    return { json: JSON.stringify(report), wav };
}
export class ReportValidationError extends Error {
    errors;
    constructor(errors) {
        super(`Invalid Tilawa report: ${errors.join("; ")}`);
        this.errors = errors;
        this.name = "ReportValidationError";
    }
}
/** Parses and validates an artifact; the returned report has the audio attached, so it can be re-encoded or sent. */
export async function decodeReport(json, wav) {
    const result = await validateReport(json, wav);
    if (!result.ok || !result.report)
        throw new ReportValidationError(result.errors);
    return attachAudio(result.report, wav);
}
