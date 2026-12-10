import { notFound } from "next/navigation";

import { Worksheet } from "@/components/screens/worksheet";
import { getDb } from "@/db/client";
import { pageParam } from "@/lib/api";
import { getLesson } from "@/modules/content/service";
import { pageTitle } from "@/modules/i18n/title";

export async function generateMetadata(props: PageProps<"/[locale]/cards/[page]/worksheet">) {
  const { locale, page } = await props.params;
  const n = pageParam.safeParse(page);
  return pageTitle(locale, "sheet.pageTitle", { page: n.success ? n.data : page });
}

/** A page's worksheet to print: its words shuffled, as a table to grade or as cards to cut out. */
export default async function Page(props: PageProps<"/[locale]/cards/[page]/worksheet">) {
  const { locale, page } = await props.params;
  const n = pageParam.safeParse(page);
  if (!n.success) notFound();
  const lesson = await getLesson(await getDb(), n.data, locale);
  if (!lesson) notFound();
  const seen = new Set<string>();
  const words = lesson.sections
    .flatMap((s) => s.items)
    .filter((i) => i.isDrillable)
    .filter((i) => {
      const k = i.segments.map((x) => x.text).join("");
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .map((i) => ({ id: i.id, segments: i.segments, script: i.script, card: i.card }));
  return <Worksheet page={lesson.bookPage} title={lesson.title} words={words} />;
}
