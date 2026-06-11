# Claudio QA Checklist

## Desktop
- Main panel is centered and no wider than 760px.
- Visible copy is Japanese except the Claudio brand and provider names.
- Player controls keep stable icon button sizes.
- Queue selected state is green and readable.
- Chat input remains visible and does not overlap queue rows.

## Mobile
- No horizontal overflow at 390px width.
- Header tabs stack cleanly.
- Queue title and artist remain readable.
- Story card fits without clipping waveform or progress controls.

## Functional
- `GET /api/health` returns ok.
- `POST /api/dj/session` returns `reply`, `selectedTrackId`, `queue`, and `narration`.
- Theme switch works.
- Play/pause changes UI state.
- Queue selection changes now-playing text.
- Chat submission updates reply and queue.
- TTS uses MiMo when a voice sample is configured and browser Japanese speech as fallback.

