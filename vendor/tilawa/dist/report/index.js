/**
 * `@tilawa/core/report`: opt-in report capture, the portable `report.json` + `audio.wav` artifact, its validator,
 * and an optional upload helper. Nothing is retained without a recorder and nothing is sent without `sendReport`.
 */
export { createRecorder, ConsentError, RecorderError } from "./recorder.js";
export { decodeReport, encodeReport, reportAudio, ReportValidationError } from "./artifact.js";
export { validateReport } from "./validate.js";
export { sendReport, ReportSendError, TILAWA_REPORTS_ENDPOINT } from "./send.js";
export { encodeWav } from "./wav.js";
export { REPORT_LIMITS, REPORT_SCHEMA } from "./types.js";
