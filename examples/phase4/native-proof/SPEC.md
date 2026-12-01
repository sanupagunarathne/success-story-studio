# Native proof measurements

- Canvas: 1080×1920, 30 FPS, 495 frames, 16.5 seconds.
- Source audio offset: 997/30 seconds. Source audio remains the existing mono
  24 kHz PCM WAV through a hard link; the MP4 receives its native trimmed mix.
- Two native sub-compositions; one paused registered GSAP timeline each, plus
  the root. Scene duration: 183 frames (6.1 s), then 312 frames (10.4 s).
- Iris handoff: 14 frames at the outgoing end and 14 at the incoming start.
  Retain a 14% focal aperture rather than a black gap at the scene boundary.
- Camera: normalized position .5,.5 → .5,.48; zoom 1 → 1.06, with no clock loop.
- Existing artwork and font. No network resources in composition HTML.
- Validate runtime, layout, motion and contrast. Inspect the seam at 5.8, 6.0,
  6.08, 6.12 and 6.3 s; inspect hero/flow frames at 2.7, 8.5, 11.5 and 15.8 s.
- Banned: invented crisis/recovery, unverified numeric graphics, full-scene
  templates, arbitrary renderer code, forced audio duration, hidden capability
  substitution, claims of publication readiness.
