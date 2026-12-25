# Vakta

An AI-powered public speaking and communication coach built with **Next.js** and **Sarvam AI**.

## Features

- **Topic & Study Brief Generation** — Generate structured speaking prompts and study briefs across Tech, Finance, Product, Leadership, Science, or custom topics.
- **Multi-Language Speech Support** — Practice and receive feedback in **English (India)** (`en-IN`), **Hindi** (`hi-IN`), and **Marathi** (`mr-IN`).
- **Acoustic & Prosody Analysis** — Real-time audio metrics including WPM, pause ratios, pitch modulation, volume variance, and filler-word detection.
- **AI Speech Coaching & Audio Playback** — Detailed speech analysis and spoken coaching feedback powered by Sarvam AI.
- **Customizable Recording Templates** — 20+ visual recording layouts (PiP, Cue Card, Split, Minimal, Cinema Letterbox, Domain-themed frames, etc.).

## Tech Stack

- **Framework**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS
- **AI & Speech**: [Sarvam AI](https://www.sarvam.ai/) (`sarvamai` SDK)

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Create a `.env` file in the project root:
   ```env
   SARVAM_API_KEY=your_sarvam_api_key_here
   ```

3. **Run the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Scripts

- `npm run dev` — Start the development server
- `npm run build` — Build for production
- `npm run start` — Start the production server
- `npm run typecheck` — Run TypeScript type checking
- `npm run test:sarvam` — Test Sarvam AI integration
