# Vakta — Speak Daily. Improve Daily.

**Vakta** is an AI-powered public speaking and communication coach built with **Next.js** and **Sarvam AI**. Start with a quick audience-tailored speaking diagnostic, pick or generate a topic capsule (or upload a PDF/slide deck), record a 3-minute video in a camera-first studio with live cue outlines and 20+ visual templates, and receive calibrated coaching on your delivery, structure, grammar, and clarity.

---

## Demo Launch Video

[![Watch the Vakta Demo Video on YouTube](public/screenshots/demo-poster.webp)](https://youtu.be/t3cDzJiMPLY)

> Watch the demo video on YouTube: [https://youtu.be/t3cDzJiMPLY](https://youtu.be/t3cDzJiMPLY)

---

## Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <strong>Pick Your Coach (Light Mode)</strong><br />
      <img src="public/screenshots/home.webp" alt="Vakta Coach Picker - Light Mode" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>Pick Your Coach (Dark Mode)</strong><br />
      <img src="public/screenshots/home-dark.webp" alt="Vakta Coach Picker - Dark Mode" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>Interactive Coach Session</strong><br />
      <img src="public/screenshots/coach.webp" alt="Vakta Interactive Coach Session" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>Quick Speaking Diagnostic (<code>/test</code>)</strong><br />
      <img src="public/screenshots/test.webp" alt="Vakta Speaking Diagnostic" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>Topic Capsules &amp; Language Selection</strong><br />
      <img src="public/screenshots/topics.webp" alt="Vakta Topics" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>Snap Studio (Recording &amp; Templates)</strong><br />
      <img src="public/screenshots/studio.webp" alt="Vakta Studio" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>AI Scorecard &amp; Bulbul Coach</strong><br />
      <img src="public/screenshots/report.webp" alt="Vakta Scorecard Report" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>Speaking Progress &amp; History</strong><br />
      <img src="public/screenshots/history.webp" alt="Vakta History" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>Content Studio · Cowork Prep</strong><br />
      <img src="public/screenshots/content-studio.webp" alt="Vakta Content Studio Cowork Prep workbench" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>Reports · Delivery &amp; Speaking Craft</strong><br />
      <img src="public/screenshots/report-detail.webp" alt="Vakta report speaking craft and delivery details" width="100%" />
    </td>
  </tr>
</table>

---

## Features

- **Quick Speaking Diagnostic (`/test`)**
  - Pick a target audience (Investors & Executives, Hiring Panel, Tech Team & Peers, Customers & General Public, Students & Beginners, or a custom audience).
  - Record live audio with real-time mic level tracking or upload an audio clip (MP3, WAV, M4A, WebM, OGG).
  - Get instant ratings on **Monotony**, **Opening Hook**, **Throughline**, and **Voice Modulation**, plus audience-specific fixes.
- **Topic Capsules & Study Briefs (`/topics`)**
  - Choose from **Tech & System Design**, **Finance**, **Product**, **Leadership**, **Science**, or **Custom** topics.
  - Generate fresh 3-minute speaking prompts with **Sarvam 105B**, including a core concept summary, key sub-topics, 3-word cue outlines, analogy, and reading angles.
  - **Upload Documents (Document AI)**: Turn PDFs, resumes, pitch decks, or slide images into structured 3-minute practice capsules via `sarvam-vision-v1`.
  - **Voice Input (Dictate)**: Dictate custom topics with clean punctuation via `dictate-v1`.
  - Practice in **English (`en-IN`)**, **Hindi (`hi-IN`)**, or **Marathi (`mr-IN`)** with automatic translation powered by **Mayura**.
- **Snap Studio (`/studio`)**
  - **Content Studio workbench**: Prepare a speaking script with Cowork Prep, edit lines and dubbing, and manage voices in Voice Lab.
  - Camera-first 3-minute video recording with live audio waveform and toggleable 3-word cue outlines.
  - **20+ SVG recording frame templates** across domain themes (PiP, Cue Card, Split, Minimal, Cinema Letterbox, Gradient Aura, Retro Camcorder, Kraft Paper, Tech Blueprint/Terminal, Finance Ticker/Ledger, Product Launch/Wireframe, Leadership Spotlight/Editorial, Science Lab/Orbit, and Custom Studio/Polaroid).
  - Supports **Mobile (portrait)** and **Laptop (landscape)** layouts with zoom controls.
- **AI Scorecard & Coaching (`/report/[id]`)**
  - **Verbatim STT & Language Detection**: Transcribes recordings using `saaras:v4` with detected language and confidence.
  - **Objective Acoustic & Prosody Metrics**: Words Per Minute (WPM), micro/macro/awkward pause breakdown, pitch modulation & semitone range, volume dynamic range (dB), uptalk ratio, and pace swing.
  - **Deterministic Linguistic Metrics**: Filler-word rate, hedging phrases, signpost words, lexical diversity (MATTR-25), and average sentence length.
  - **Speaking Craft Evaluation**: TED-style central throughline check, opening hook classification, structure framework detection (PREP, Pyramid/BLUF, Rule of Three, What–So What–Now What, Sparkline), closing analysis, and Ethos/Pathos/Logos balance.
  - **Calibrated Scoring (Sarvam Prism)**: Produces calibrated rubric scores and confidence values for Clarity, Structure, Topic Depth, and Delivery.
  - **Grammar & Clarity Rewrites**: Side-by-side "You Said" vs. "Better Phrasing" suggestions with explanations.
  - **Spoken AI Coach (Bulbul v3)**: Listen to a natural 15-second spoken coaching summary in your chosen language.
  - **On-Demand Scorecard Translation**: Switch the scorecard view between Original, English, Hindi, and Marathi via `mayura:v1`.
- **Daily Streak & Local History (`/history`)**
  - Live speaking streak counter in the top navigation bar.
  - Stores scorecards and recorded video blobs locally using browser `localStorage` and `IndexedDB` — no external database required.
- **Lightweight API Rate Limiting & Guards**
  - In-memory fixed-window rate limiter (`lib/rate-limit.ts`) returning standard `429` responses with `Retry-After` and `X-RateLimit-*` headers.
  - Per-route limits tuned to endpoint cost (`document-topic`: 6/min, `analyze` & `test-speech`: 10/min, `topic`, `dictate` & `coach-audio`: 20/min, `translate`: 30/min).
  - File-size caps (25 MB for analysis audio, 10 MB for dictation/documents), safe JSON parsing for form payloads, and a cached singleton `SarvamAIClient`.

---

## Sarvam AI Products Used

Vakta integrates seven **Sarvam AI** capabilities via the `sarvamai` SDK:

| Sarvam Product | Model / Endpoint | Role in Vakta |
| :--- | :--- | :--- |
| **Saaras Speech-to-Text** | `saaras:v4` | Verbatim transcription of recorded practice sessions (`mode: "verbatim"`, auto language detection with detected language & confidence displayed on the scorecard). |
| **Sarvam 105B LLM** | `sarvam-105b` | Generates fresh 3-minute speaking topics, study briefs, document-based practice capsules, diagnostic ratings, and structured JSON scorecards. |
| **Sarvam Prism** | `sarvam-prism` (`POST /v2/systemone`) | Calibrated probabilities and confidence scores for on-topic verification, opening hook type, wasted opening detection, closing type, structural framework, and the 4 rubric dimensions. |
| **Bulbul Text-to-Speech** | `bulbul:v3` | Synthesizes natural spoken coaching feedback (`speaker: "shubh"`) in the user's selected or translated language (`en-IN`, `hi-IN`, `mr-IN`). |
| **Mayura / Sarvam Translate** | `mayura:v1` | Translates generated topics, study briefs, cue outlines, and full scorecards across English, Hindi, and Marathi. |
| **Document AI** | `sarvam-vision-v1` (`/doc-ai/v1/job/parse`) | Parses uploaded PDFs, resumes, pitch decks, and slide images into structured text to generate custom 3-minute practice capsules. |
| **Dictate** | `dictate-v1` (`/v2/dictate`) | Voice-to-clean-text input for Custom Topics with punctuation cleanup. |

---

## Supported Indian Languages

- **English (India)** — `en-IN`
- **Hindi** — `hi-IN`
- **Marathi** — `mr-IN`

---

## Tech Stack

- **Framework**: Next.js 15 (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS v4, Lucide React icons
- **AI & Speech**: [Sarvam AI](https://www.sarvam.ai/) (`sarvamai` SDK)
- **Storage**: Browser `localStorage` + `IndexedDB`

---

## Project Structure

```text
vakta/
├── app/
│   ├── api/
│   │   ├── analyze/route.ts        # Saaras STT + Sarvam 105B + Sarvam Prism calibration
│   │   ├── coach-audio/route.ts    # Language-aware Bulbul v3 spoken coach TTS
│   │   ├── dictate/route.ts        # Sarvam Dictate clean voice-to-text for custom topics
│   │   ├── document-topic/route.ts # Sarvam Document AI parse + 105B capsule builder
│   │   ├── test-speech/route.ts    # Audience-tailored speaking diagnostic endpoint
│   │   ├── topic/route.ts          # Sarvam 105B topic/brief generation + Mayura translation
│   │   └── translate/route.ts      # Mayura v1 batch/single translation endpoint
│   ├── history/page.tsx            # Speaking streak & past sessions
│   ├── report/[id]/page.tsx        # Full scorecard, prosody, rhetoric & coach audio
│   ├── studio/page.tsx             # Camera-first recording studio
│   ├── test/page.tsx               # Quick speaking diagnostic flow
│   ├── topics/page.tsx             # Domain, language, Dictate & Document AI topic selector
│   └── page.tsx                    # Coach selector & interactive speaking flow
├── components/
│   ├── paper/                      # Papercut UI cards, badges, nav & stepped progress
│   ├── report/                     # ScoreDial, GrammarDiff, CoachAudioPlayer, Prosody & Craft panels
│   └── studio/                     # LiveWaveform & TemplateSelector
├── lib/
│   ├── audio-metrics.ts            # Acoustic & transcript linguistic computations
│   ├── border-frames.ts            # Canvas SVG frame renderer & cache
│   ├── frame-svgs.ts               # Landscape SVG frame builder
│   ├── rate-limit.ts               # Lightweight in-memory rate limiter & safe JSON helper
│   ├── sarvam.ts                   # Cached Sarvam AI client & translation/JSON helpers
│   ├── storage.ts                  # localStorage & IndexedDB persistence
│   ├── topics.ts                   # Domain definitions & demo scorecard
│   └── types.ts                    # Shared TypeScript interfaces
└── public/
    ├── frames/                     # 20 SVG recording frame overlays
    └── screenshots/                # App screenshots & YouTube poster (WebP)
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
