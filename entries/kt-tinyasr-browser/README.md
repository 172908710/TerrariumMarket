# TinyASR Browser

Use the microphone on a phone or laptop to dictate into KT, even when your KT host is on another machine. TinyASR runs in a WebAssembly worker in the browser. The recording stays on that device. Dictation fills the message box for review; hands-free mode sends the transcript when you pause.

## Getting started

Requires KohakuTerrarium 3.0.3 or later (UI SDK 1.3), HTTPS or localhost, and microphone access.

1. Install `kt install @kt-tinyasr-browser` and reload the page.
2. Open **Settings → TinyASR Browser** on the device you will speak into. Download the language packs you need. Each is about 35 MB, plus about 6 MB of shared files. Models are downloaded from GitHub and cached in that browser.
3. In **Settings → Voice**, select **TinyASR Browser** for voice input. Choose a language or let the recognizer detect it among the downloaded packs.
4. Press the microphone in the message box, speak, then press it again. Check the text before sending.

The [host-side TinyASR package](https://github.com/Kohaku-Lab/kt-tinyasr) runs on the computer hosting KT instead. You can install both and choose which one to use on each device.

See the [package README](https://github.com/SLAPaper/kt-tinyasr-browser#readme) for supported languages, custom vocabulary, hands-free use and licensing.
