# Vakta — Speak Daily. Improve Daily.

**Vakta** is an AI-powered public speaking and communication coach built with **Next.js** and **Sarvam AI**. Pick a topic capsule (or create your own), record a 3-minute video in a camera-first studio with live cue outlines and 20+ visual templates, and receive instant, calibrated coaching on your voice modulation, topic coverage, structure, grammar, and clarity.

---

## Demo Launch Video

<video src="public/demo/vakta-launch.mp4" controls width="100%" poster="public/screenshots/home.webp">
  Your browser does not support inline video playback.
</video>

> If the inline player doesn't render in your Markdown viewer, [download or watch `public/demo/vakta-launch.mp4`](public/demo/vakta-launch.mp4).

---

## Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <strong>Home &amp; 3-Step Workflow</strong><br />
      <img src="public/screenshots/home.webp" alt="Vakta Home" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>Topic Capsules &amp; Language Selection</strong><br />
      <img src="public/screenshots/topics.webp" alt="Vakta Topics" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>Snap Studio (Recording &amp; Templates)</strong><br />
      <img src="public/screenshots/studio.webp" alt="Vakta Studio" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>AI Scorecard &amp; Bulbul Coach</strong><br />
      <img src="public/screenshots/report.webp" alt="Vakta Scorecard Report" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>Speaking Progress &amp; History</strong><br />
      <img src="public/screenshots/history.webp" alt="Vakta History" width="100%" />
    </td>
    <td align="center" width="50%">
      <em>Practice daily across English, Hindi, and Marathi with local streak &amp; take history tracking.</em>
    </td>
  </tr>
</table>

---

## Sarvam AI Products Used

Vakta integrates seven **Sarvam AI** capabilities via the `sarvamai` SDK:

| Sarvam Product | Model / Endpoint | Role in Vakta |
| :--- | :--- | :--- |
| **Saaras Speech-to-Text** | `saaras:v4` | Verbatim transcription of recorded practice sessions (`mode: "verbatim"`, auto language detection with detected language & confidence displayed on the scorecard). |
| **Sarvam 105B LLM** | `sarvam-105b` | Generates fresh 3-minute speaking topics, study briefs, document-based practice capsules, and structured JSON evaluations (throughline, hook, Sparkline/PREP structure, rhetoric, and grammar rewrites). |
| **Sarvam Prism** | `sarvam-prism` (`POST /v2/systemone`) | Real calibrated probabilities and confidence scores for on-topic verification, opening hook type, wasted opening detection, closing type, structural framework, and the 4 rubric dimensions. |
| **Bulbul Text-to-Speech** | `bulbul:v3` | Synthesizes natural spoken coaching feedback (`speaker: "shubh"`) in the user's selected or translated language (`en-IN`, `hi-IN`, `mr-IN`). |
| **Mayura / Sarvam Translate** | `mayura:v1` | Translates generated topics, study briefs, cue outlines, and full scorecards (transcript, coaching summary, top fixes, and grammar rewrites) across English, Hindi, and Marathi. |
| **Document AI** | `sarvam-vision-v1` (`/doc-ai/v1/job/parse`) | Parses uploaded PDFs, resumes, pitch decks, and slide images into structured text to generate custom 3-minute practice capsules. |
| **Dictate** | `dictate-v1` (`/v2/dictate`) | Voice-to-clean-text input for Custom Topics with punctuation cleanup (separate from Saaras verbatim evaluation). |

---

## Supported Indian Languages

Vakta supports practicing and evaluating speeches across multiple Indian languages:

- **English (India)** — `en-IN`
- **Hindi** — `hi-IN`
- **Marathi** — `mr-IN`

---

## Key Features

### 1. Topic Capsules & Study Briefs (`/topics`)
- Choose from **Tech & System Design**, **Finance**, **Product**, **Leadership**, **Science**, or **Custom** topics.
- Generate fresh AI-curated prompts with **Sarvam 105B**, complete with a 3-minute study brief (core concept, key sub-topics, 3-word outline cues, real-world analogy, and reading angles).

### 2. Snap Studio (`/studio`)
- Camera-first 3-minute recording studio with a live audio waveform and 3-word cue-card outlines.
- **20+ Recording Templates**: PiP, Cue Card, Split, Minimal, Cinema Letterbox, Gradient Aura, Retro Camcorder, Kraft Paper, Tech Blueprint/Terminal, Finance Ticker/Ledger, Product Launch/Wireframe, Leadership Spotlight/Editorial, Science Lab/Orbit, and Custom Studio/Polaroid.
- Supports both **Mobile** and **Laptop** aspect layouts.

### 3. Acoustic, Prosody & Rhetoric Scorecard (`/report/[id]`)
- **Objective Acoustic Metrics**: Words Per Minute (WPM), pause ratio (micro, macro, and awkward pauses), pitch modulation & semitone range, volume dynamic range (dB), uptalk ratio, and pace swing.
- **Linguistic & Filler Analysis**: Deterministic filler-word rate, hedging phrases, signpost detection, and lexical diversity (MATTR-25).
- **Speaking Craft Evaluation**: TED-style central throughline check, first-30s hook classification, structural framework detection (PREP, Pyramid/BLUF, Rule of Three, Sparkline), closing analysis, and Ethos/Pathos/Logos balance.
- **Grammar & Clarity Rewrites**: Side-by-side "You Said" vs. "Better Phrasing" suggestions with explanations.
- **Spoken AI Coach**: Listen to your personalized coaching summary powered by **Bulbul v3**.
- **1-Click Sample Demo**: Try a complete pre-built scorecard directly from the home page without recording.

### 4. Local Progress & Streak Tracking (`/history`)
- Tracks your **Daily Speaking Streak**, **Average Readiness Score**, and **Total Recorded Takes** locally using `localStorage` and `IndexedDB` (for video playback).

---

## Tech Stack

- **Framework**: Next.js (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS v4, Lucide React icons
- **AI & Speech**: [Sarvam AI](https://www.sarvam.ai/) (`sarvamai` SDK)
- **Storage**: Browser `localStorage` + `IndexedDB` (no external database required)

---

## Project Structure

```text
vakta/
├── app/
│   ├── api/
│   │   ├── analyze/route.ts       # Saaras STT + Sarvam 105B + Sarvam Prism calibration
│   │   ├── coach-audio/route.ts   # Language-aware Bulbul v3 spoken coach TTS
│   │   ├── dictate/route.ts       # Sarvam Dictate clean voice-to-text for custom topics
│   │   ├── document-topic/route.ts # Sarvam Document AI parse + 105B capsule builder
│   │   ├── topic/route.ts         # Sarvam 105B topic/brief generation + Mayura translation
│   │   └── translate/route.ts     # Mayura v1 batch/single translation endpoint
│   ├── history/page.tsx           # Speaking streak & past sessions
│   ├── report/[id]/page.tsx       # Full scorecard, prosody, rhetoric & coach audio
│   ├── studio/page.tsx            # Camera-first recording studio
│   ├── topics/page.tsx            # Domain, language & topic capsule selector
│   └── page.tsx                   # Landing page & 1-Click Sample Demo
├── components/
│   ├── paper/                     # Papercut UI cards, badges, nav & progress
│   ├── report/                    # ScoreDial, GrammarDiff, CoachAudioPlayer, Prosody & Craft panels
│   └── studio/                    # LiveWaveform & TemplateSelector
├── lib/
│   ├── audio-metrics.ts           # Acoustic & transcript linguistic computations
│   ├── sarvam.ts                  # Sarvam AI client & JSON extraction helpers
│   ├── storage.ts                 # localStorage & IndexedDB persistence
│   ├── topics.ts                  # Domain definitions & demo scorecard
│   └── types.ts                   # Shared TypeScript interfaces
└── public/
    ├── demo/                      # Launch demo video (vakta-launch.mp4)
    ├── frames/                    # 20 SVG recording frame overlays
    └── screenshots/               # App screenshots (WebP)
```

---

## Getting Started

1. **Clone the repository**:
   ```bash
   git clone https://github.com/saipy10/Vakta.git
   cd Vakta
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment variables**:
   Create a `.env` file in the project root:
   ```env
   SARVAM_API_KEY=your_sarvam_api_key_here
   ```

4. **Run the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Available Scripts

- `npm run dev` — Start the development server
- `npm run build` — Build for production
- `npm run start` — Start the production server
- `npm run typecheck` — Run TypeScript type checking
- `npm run test:sarvam` — Test Sarvam AI SDK connectivity
