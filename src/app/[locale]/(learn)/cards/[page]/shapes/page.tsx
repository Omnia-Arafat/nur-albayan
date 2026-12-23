import { notFound, redirect } from "next/navigation";

import { LetterShapes } from "@/components/screens/letter-shapes";
import { pageParam } from "@/lib/api";
import { pageTitle } from "@/modules/i18n/title";
import { hasShapes } from "@/modules/shapes/shapes";

export async function generateMetadata(props: PageProps<"/[locale]/cards/[page]/shapes">) {
  const { locale, page } = await props.params;
  const n = pageParam.safeParse(page);
  return pageTitle(locale, "shapes.pageTitle", { page: n.success ? n.data : page });
}

/** The letter-shapes activity of a page that has one (page 6, as on the original site, and page 2). */
export default async function Page(props: PageProps<"/[locale]/cards/[page]/shapes">) {
  const { locale, page } = await props.params;
  // Read so this is drawn per request: the screen opens on the step the address names (?at=).
  await props.searchParams;
  const n = pageParam.safeParse(page);
  if (!n.success) notFound();
  // A page with no shapes activity of its own: its cards, not a dead end.
  if (!hasShapes(n.data)) redirect(`/${locale}/cards/${n.data}`);
  return <LetterShapes page={n.data} />;
}
