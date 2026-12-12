import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CardsLesson } from "@/components/screens/cards-lesson";
import { getDb } from "@/db/client";
import { ruleSlides } from "@/modules/content/rules";
import { homeworkByToken } from "@/modules/homework/service";
import { pageTitle } from "@/modules/i18n/title";
import { cachedLesson } from "@/modules/site/cached";

/** A homework link is private to one learner: kept out of search engines and never cached for another. */
export const dynamic = "force-dynamic";

export async function generateMetadata(props: PageProps<"/[locale]/hw/[token]">): Promise<Metadata> {
  const { locale, token } = await props.params;
  const h = await homeworkByToken(await getDb(), token);
  return {
    ...(await pageTitle(locale, "homework.title", { page: h?.bookPage ?? "" })),
    robots: { index: false, follow: false },
  };
}

/**
 * One book page set as homework, opened from its link with no account: the page and its challenge only, with no
 * header, menus or links to other pages (it sits outside the learner layout). Finishing the challenge marks it done.
 */
export default async function Page(props: PageProps<"/[locale]/hw/[token]">) {
  const { locale, token } = await props.params;
  const h = await homeworkByToken(await getDb(), token);
  if (!h) notFound();
  const lesson = await cachedLesson(h.bookPage, locale);
  if (!lesson) notFound();
  return (
    <CardsLesson
      lesson={lesson}
      slides={ruleSlides(lesson.bookPage, locale)}
      prev={null}
      next={null}
      homework={{ token: h.token, student: h.studentName }}
    />
  );
}
