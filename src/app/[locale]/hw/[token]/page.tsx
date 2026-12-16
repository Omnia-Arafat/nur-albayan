import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CardsLesson } from "@/components/screens/cards-lesson";
import { HomeworkGame } from "@/components/screens/homework-game";
import { HomeworkRecord } from "@/components/screens/homework-record";
import { getDb } from "@/db/client";
import { ruleSlides } from "@/modules/content/rules";
import { audioState, expired, homeworkRow } from "@/modules/homework/audio";
import { homeworkByToken } from "@/modules/homework/service";
import { pageTitle } from "@/modules/i18n/title";
import { cachedLesson, cachedMessages } from "@/modules/site/cached";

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
 * When the teacher chose a word game instead, the link opens that game on all the page's words.
 */
export default async function Page(props: PageProps<"/[locale]/hw/[token]">) {
  const { locale, token } = await props.params;
  const h = await homeworkByToken(await getDb(), token);
  if (!h) notFound();
  if (h.audioMode !== "none") {
    const db = await getDb();
    const row = await homeworkRow(db, token);
    if (!row) notFound();
    if (expired(row)) {
      const m = (await cachedMessages(locale)).app ?? {};
      return (
        <main className="nb-page">
          <div className="nb-homework-done" role="status">
            <b>{m["record.ended"] ?? "record.ended"}</b>
          </div>
        </main>
      );
    }
    const lesson = await cachedLesson(h.bookPage, locale);
    if (!lesson) notFound();
    return (
      <HomeworkRecord
        lesson={lesson}
        homework={{ token: h.token, student: h.studentName }}
        initial={await audioState(db, row)}
      />
    );
  }
  if (h.game !== "challenge")
    return <HomeworkGame homework={{ token: h.token, student: h.studentName }} game={h.game} page={h.bookPage} />;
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
