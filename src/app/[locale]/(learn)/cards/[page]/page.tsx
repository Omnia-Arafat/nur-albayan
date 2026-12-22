import { notFound } from "next/navigation";

import { CardsLesson } from "@/components/screens/cards-lesson";
import { pageParam } from "@/lib/api";
import { cardAudioFor } from "@/modules/content/card-audio";
import { ruleSlides } from "@/modules/content/rules";
import { pageTitle } from "@/modules/i18n/title";
import { cachedLesson, cachedLessons } from "@/modules/site/cached";

export async function generateMetadata(props: PageProps<"/[locale]/cards/[page]">) {
  const { locale, page } = await props.params;
  const n = pageParam.safeParse(page);
  const lesson = n.success ? (await cachedLessons(locale)).find((l) => l.bookPage === n.data) : undefined;
  return pageTitle(locale, "lesson.pageTag", { page: n.success ? n.data : page }, lesson?.title);
}

/** One page of the book: its menu, the full page, its rules and the challenge card by card. */
export default async function Page(props: PageProps<"/[locale]/cards/[page]">) {
  const { locale, page } = await props.params;
  const { view } = await props.searchParams;
  const n = pageParam.safeParse(page);
  if (!n.success) notFound();
  const [lesson, list] = await Promise.all([cachedLesson(n.data, locale), cachedLessons(locale)]);
  if (!lesson) notFound();
  const pages = list.map((l) => l.bookPage);
  const at = pages.indexOf(lesson.bookPage);
  return (
    <CardsLesson
      key={lesson.bookPage}
      lesson={lesson}
      slides={ruleSlides(lesson.bookPage, locale)}
      startOnPage={view === "page"}
      cardAudio={cardAudioFor(lesson)}
      prev={at > 0 ? pages[at - 1] : null}
      next={at >= 0 ? (pages[at + 1] ?? null) : null}
    />
  );
}
