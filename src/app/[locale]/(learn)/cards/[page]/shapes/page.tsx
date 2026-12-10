import { notFound } from "next/navigation";

import { LetterShapes } from "@/components/screens/letter-shapes";
import { pageParam } from "@/lib/api";
import { pageTitle } from "@/modules/i18n/title";
import { hasShapes } from "@/modules/shapes/shapes";

export async function generateMetadata(props: PageProps<"/[locale]/cards/[page]/shapes">) {
  const { locale, page } = await props.params;
  const n = pageParam.safeParse(page);
  return pageTitle(locale, "shapes.pageTitle", { page: n.success ? n.data : page });
}

/** The letter-shapes activity of a page that has one (page 6, as on the original site). */
export default async function Page(props: PageProps<"/[locale]/cards/[page]/shapes">) {
  const { page } = await props.params;
  const n = pageParam.safeParse(page);
  if (!n.success || !hasShapes(n.data)) notFound();
  return <LetterShapes page={n.data} />;
}
