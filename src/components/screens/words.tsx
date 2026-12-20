"use client";

import { useStaffReaderName } from "@/components/staff/reader-chip";
import { PageHead } from "@/components/book/parts";
import { usePathname, useRouter } from "next/navigation";

import { useT } from "@/components/app/app-data";
import { Seg } from "@/components/book/controls";
import { active, openMistakes } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

import { Album } from "./album";
import { Mistakes } from "./mistakes";

export type WordsPart = "practice" | "learned";

/**
 * "My words": the learner's words in one place, in two parts — the words to practise (the mistake bank, with its
 * review) and the words learned (the album). The part is in the link (?part=learned), so each can be shared.
 */
export function Words({ part }: { part: WordsPart }) {
  const t = useT();
  const router = useRouter();
  const path = usePathname();
  const me = active(useDevice());
  const of = useStaffReaderName();
  const practice = me ? openMistakes(me).length : 0;
  const learned = Object.keys(me?.album ?? {}).length;
  const top = (
    <PageHead
      title={of ? t("words.titleOf", { name: of }) : t("words.title")}
      intro={of ? t("words.introOf", { name: of }) : t("words.intro")}
      icon={{ name: "album", tone: "sky" }}
    >
      <Seg
        label={t("words.show")}
        value={part}
        options={[
          { value: "practice", label: t("words.practice", { n: t.num(practice) }) },
          { value: "learned", label: t("words.learned", { n: t.num(learned) }) },
        ]}
        onChange={(v) => router.replace(v === "learned" ? `${path}?part=learned` : path, { scroll: false })}
      />
    </PageHead>
  );
  return part === "learned" ? <Album top={top} /> : <Mistakes top={top} />;
}
