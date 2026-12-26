"use client";

import { CoachIllustration } from "./CoachIllustration";
import type { CharacterArtProps } from "./CharacterMotion";

export function KabirFace(props: CharacterArtProps) {
  return <CoachIllustration {...props} id="kabir" portrait />;
}

export function KabirFullBody(props: CharacterArtProps) {
  return <CoachIllustration {...props} id="kabir" />;
}
