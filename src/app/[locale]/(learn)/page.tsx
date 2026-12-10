import { redirect } from "next/navigation";

/** The site opens on the book's pages (the cards view); there is no separate journey map. */
export default async function Page(props: PageProps<"/[locale]">) {
  const { locale } = await props.params;
  redirect(`/${locale}/cards`);
}
