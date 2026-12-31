# Live Quran Translator

Read the translation while the Quran is being recited. The app listens through the microphone, recognises which verse
is being recited and shows an existing translation of that verse in Dutch or English. Nothing is translated live.

Everything runs in the browser, on the device: no sound is stored or sent anywhere. After the first visit the app
works without an internet connection.

Keep the screen on while listening: a browser stops the microphone when the screen turns off. Recognition can be
wrong, especially with background noise, and a du'a or ordinary speech can be mistaken for a verse.

## Sources and licences

- Translations: QuranEnc.com, published by Rowwad Translation Center. Dutch: "Dutch Translation - Rowwad Translation
  Center". English: "English Translation - Rowwad Translation Center". The text is unmodified; the version number of
  each translation is shown at the bottom of the app and stored in `data/nl.json` and `data/en.json`.
  Terms: https://quranenc.com/en/browse/dutch_center and https://quranenc.com/en/browse/english_rwwad
- Verse recognition: Tilawa (`@tilawa/core`, models and reference), MIT licence, https://github.com/yazinsai/tilawa.
  See `vendor/tilawa/LICENSE` and `vendor/tilawa/NOTICE.md`.
- Hizb quarters: Tanzil.net (`quran-data.xml` 1.0), CC BY, https://tanzil.net. Hafs numbering. The table of verses of
  sajdah per school of law was compiled for this app and has not yet been checked by an imam or teacher.
- Typefaces, SIL Open Font License 1.1 (licence texts in `letters/`): Literata and Inter, reduced to Latin characters;
  Bouazzi Maghribi, unmodified.
- ONNX Runtime Web, MIT licence, https://github.com/microsoft/onnxruntime.

This is a personal, non-commercial project. It is not affiliated with QuranEnc.com, Tilawa or any other app with a
similar name.
