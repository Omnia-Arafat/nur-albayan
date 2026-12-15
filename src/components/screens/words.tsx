"use client";

import { usePathname, useRouter } from "next/navigation";

import { useT } from "@/components/app/app-data";
import { Seg } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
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
  const practice = me ? openMistakes(me).length : 0;
  const learned = Object.keys(me?.album ?? {}).length;
  const top = (
    <section className="nb-card nb-anim-rise">
      <div className="nb-spread">
        <div>
          <h1 className="nb-h1">{t("words.title")}</h1>
          <p className="nb-sub">{t("words.intro")}</p>
        </div>
        <span className="nb-hide-phone nb-flex">
          <Icon name="album" size={64} tone="sky" />
        </span>
      </div>
      <Seg
        label={t("words.show")}
        value={part}
        options={[
          { value: "practice", label: t("words.practice", { n: t.num(practice) }) },
          { value: "learned", label: t("words.learned", { n: t.num(learned) }) },
        ]}
        onChange={(v) => router.replace(v === "learned" ? `${path}?part=learned` : path, { scroll: false })}
      />
    </section>
  );
  return part === "learned" ? <Album top={top} /> : <Mistakes top={top} />;
}
