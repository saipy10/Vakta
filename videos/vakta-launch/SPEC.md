GOAL:    Show viewers how Vakta turns daily 3-minute speaking practice into instant, measurable AI coaching powered by Sarvam AI — using Vakta's real UI and tactile papercut craft.
OUTPUT:  HyperFrames, 1920 x 1080, 30 fps
TIME:    30.0 s x 30 fps = 900 frames (silent master; music can be added in Studio or via ffmpeg)
LOOK:    Vakta's authentic tactile papercut stationery system:
         - paper canvas: #FAF6F0 (subtle warm grain 3.5% opacity)
         - kraft surface: #F1E9DC
         - card surface: #FFFFFF
         - primary ink: #1E1B18 (1.5px–2.5px solid borders, hard offset paper shadows 4px–10px 0px #1E1B18 / #E2D7C5)
         - body ink: #575049
         - accents (rationed by meaning): terracotta #D95D39 (primary action / hook / grammar), sage #3A7D5C (covered / success), mustard #E09F3E (framing / demo badge), slate #3D5A80 (voice modulation / audio coach)
         - display face: Playfair Display, 700, 64–112 px, -2% tracking
         - body face: Inter, 500–700, 24–34 px
         - mono face: JetBrains Mono, 600–700, 18–52 px, tabular-nums
OBJECTS: - Real Vakta screenshots (home.webp, topics.webp, studio.webp, report.webp, history.webp) in tactile ink-bordered browser frames
         - Real Vakta logo (logo.svg: #1c1a2e rounded square, #ffc857 mic, #fff6e9 V-stand)
         - Tactile rebuilt Topic Capsule card (real domain: Tech & System Design, languages: en-IN / hi-IN / mr-IN)
         - Tactile Snap Studio recording frame (00:58 / 03:00 timer, deterministic waveform bars, real 3-word cue outlines)
         - 5 real animated ScoreDial SVG rings (79 / 92 / 84 / 81 / 84) from lib/topics.ts demo scorecard
         - Bulbul v3 Coach bar + Grammar rewrite card ("You Said" vs "Better Phrasing")
         - Pointer cursor (scaled 5% of frame width) driving click transition on Start button
MOTION:  - arrivals: power4.out / expo.out (0.45–0.75 s)
         - tactile snaps/buttons: back.out(1.5) (0.28–0.4 s)
         - camera pushes & wipes: power2.inOut (0.45–0.65 s)
         - exits: power3.in (0.22–0.32 s)
         - landed titles stay dead still until exit; no breathing/floating loops
SHOTS:   - 0.0–3.5 s   (0–105)   hook      | Tactile editorial hook: "You know the answer." / "Can you explain it?" + 03:00 speaking badge
         - 3.5–7.5 s   (105–225) reveal    | Real home.webp framed in browser window; cursor clicks "Start ->" button; badge "Sarvam 105B · Saaras · Bulbul"
         - 7.5–11.5 s  (225–345) topics    | Real topics.webp + pulled-forward Topic Capsule ("How Rate Limiting Protects APIs") & en-IN / hi-IN / mr-IN chips
         - 11.5–16.5 s (345–495) studio    | Deep ink studio stage: real studio.webp + live Snap Studio recording frame, waveform, 5 cue check-offs, 20+ templates pill
         - 16.5–23.0 s (495–690) scorecard | Biggest payoff: real report.webp -> 5 ScoreDials count up (79, 92, 84, 81, 84) -> Bulbul v3 coach bar -> grammar rewrite
         - 23.0–30.0 s (690–900) endcard   | Real history.webp progress (1 Day, 84/100, Local Privacy) -> vertical paper wipe -> Vakta logo lockup, tagline & GitHub CTA (hold 2.5s+)
BANNED:  - black/dark navy void with floating tiny UI
         - glow, bloom, neon, particles, glassmorphism
         - purple/blue SaaS gradients
         - everything fading & sliding up identically
         - titles drifting after landing
         - corner-docked logo before end card
         - invented dashboard metrics (all metrics match lib/topics.ts)
QA:      Verify midpoints (1.8s, 5.5s, 9.5s, 14.0s, 19.5s, 24.5s, 28.0s) and cut boundaries (3.4/3.7s, 7.4/7.7s, 11.4/11.7s, 16.4/16.7s, 22.9/23.2s, 25.7/26.0s).
