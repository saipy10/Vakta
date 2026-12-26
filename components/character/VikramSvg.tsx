"use client";

import { CoachIllustration } from "./CoachIllustration";
import type { CharacterArtProps } from "./CharacterMotion";

export function VikramFace(props: CharacterArtProps) {
  return <CoachIllustration {...props} id="vikram" portrait />;
}

export function VikramFullBody(props: CharacterArtProps) {
  return <CoachIllustration {...props} id="vikram" />;
}
