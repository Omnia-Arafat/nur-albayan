import { redirect } from "next/navigation";

/** Old links to a page in the journey open the same page in the cards view. */
export default async function Page(props: PageProps<"/[locale]/lesson/[page]">) {
  const { locale, page } = await props.params;
  const { view } = await props.searchParams;
  redirect(`/${locale}/cards/${encodeURIComponent(page)}${view === "cards" ? "" : "?view=page"}`);
}
