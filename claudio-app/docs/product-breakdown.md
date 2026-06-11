# Claudio Provider Policy

This MVP connects three provider families from the local Node server only:

- DeepSeek is the DJ brain and returns strict JSON for queue and narration.
- NetEase Cloud Music is the music search source.
- Xiaomi MiMo `mimo-v2.5-tts-voiceclone` is the speech synthesis target.

Provider rules:

- API keys never go to the web app.
- Provider responses are normalized to `Track`, `DjResponse`, and TTS result shapes.
- NetEase playback URLs are used only when the provider returns a playable URL.
- MiMo voice clone requires a local mp3/wav sample in `.env`; without it, the web app falls back to browser Japanese speech.
- Every provider fails closed with a local fallback so the demo stays usable.

