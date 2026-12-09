import { notFound } from "next/navigation";

import { CardsLesson } from "@/components/screens/cards-lesson";
import { getDb } from "@/db/client";
import { pageParam } from "@/lib/api";
import { ruleSlides } from "@/modules/content/rules";
import { getLesson, listLessons } from "@/modules/content/service";

/** One page in the cards view: its menu, rules and challenge. Neighbours are the pages that have cards. */
export default async function Page(props: PageProps<"/[locale]/cards/[page]">) {
  const { locale, page } = await props.params;
  const n = pageParam.safeParse(page);
  if (!n.success) notFound();
  const db = await getDb();
  const lesson = await getLesson(db, n.data, locale);
  if (!lesson) notFound();
  const pages = (await listLessons(db, locale)).filter((l) => l.drillable > 0).map((l) => l.bookPage);
  const at = pages.indexOf(lesson.bookPage);
  return (
    <CardsLesson
      key={lesson.bookPage}
      lesson={lesson}
      slides={ruleSlides(lesson.bookPage, locale)}
      prev={at > 0 ? pages[at - 1] : null}
      next={at >= 0 ? (pages[at + 1] ?? null) : null}
    />
  );
}
