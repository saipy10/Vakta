"use client";

import { CoachIllustration } from "./CoachIllustration";
import type { CharacterArtProps } from "./CharacterMotion";

export function RituFace(props: CharacterArtProps) {
  return <CoachIllustration {...props} id="ritu" portrait />;
}

export function RituFullBody(props: CharacterArtProps) {
  return <CoachIllustration {...props} id="ritu" />;
}
