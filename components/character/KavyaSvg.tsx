"use client";

import { CoachIllustration } from "./CoachIllustration";
import type { CharacterArtProps } from "./CharacterMotion";

export function KavyaFace(props: CharacterArtProps) {
  return <CoachIllustration {...props} id="kavya" portrait />;
}

export function KavyaFullBody(props: CharacterArtProps) {
  return <CoachIllustration {...props} id="kavya" />;
}
