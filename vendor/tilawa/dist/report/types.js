/*
 * Engine event and evidence types come from the vendored engine (schema v1) and the session wrapper; this module
 * adds the report artifact types (contract section 6).
 */
export { EVENT_SCHEMA_VERSION } from "../engine/index.js";
/* ------------------------------------------------------------------------------------------------------------ */
/* Report artifact (contract section 6, schema "tilawa.report/1").                                               */
/* ------------------------------------------------------------------------------------------------------------ */
export const REPORT_SCHEMA = "tilawa.report/1";
/** Limits from contract section 6 "Validation". */
export const REPORT_LIMITS = {
    maxIncidents: 100,
    maxNoteChars: 2000,
    maxJsonBytes: 4 * 1024 * 1024,
    maxAudioMs: 300_000,
    maxContributorChars: 64,
    sampleRate: 16_000,
};
