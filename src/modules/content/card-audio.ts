import "server-only";

import type { Lesson } from "@/modules/content/service";

import { type CardAudioManifest, cardAudioUrl, parseManifest } from "./card-audio-files";

/** The cards with a recording, as the build found them (see next.config.ts). Read by this module only. */
const built = parseManifest(process.env.NB_CARD_AUDIO);

/**
 * The recorded cards of a page's challenge (every item that can be drilled, outside the rule definitions, as
 * homework/cards.ts deals them): the item's id to the address of its recording. Cards with no file are not in it,
 * and a page with none gives an empty map, which is how the screens know to show no button.
 */
export function cardAudioFor(
  lesson: Pick<Lesson, "sections">,
  manifest: CardAudioManifest = built,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const s of lesson.sections) {
    if (s.kind === "rule_definition") continue;
    for (const it of s.items) {
      const hash = it.isDrillable && it.card ? manifest.get(it.card.id) : undefined;
      if (hash) out[it.id] = cardAudioUrl(it.card!.id, hash);
    }
  }
  return out;
}
