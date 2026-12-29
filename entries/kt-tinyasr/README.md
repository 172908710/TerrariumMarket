# kt-tinyasr

Speak into the message box of KohakuTerrarium with
[TinyASR](https://github.com/dkaraush/tinyasr). What you say stays on the
computer that runs KohakuTerrarium.

- **Small and quick:** about 35 MB for a language, no graphics card, about 0.1
  seconds for a sentence of five.
- **75 languages.** It can find out by itself which of your downloaded
  languages you speak.
- **Names you use** in KohakuTerrarium, such as creatures and your own words,
  are written the way you write them.

It makes more mistakes than the large models, above all with English words in
Chinese sentences. The package's README compares it with Qwen3-ASR and Whisper.

## Install

Requires KohakuTerrarium 3.0.

```bash
kt install @kt-tinyasr
```

1. **Settings → TinyASR**: press **Download** at your language.
2. Press the microphone in the message box and speak.

## Licence

GPL-3.0-or-later, as TinyASR is.
