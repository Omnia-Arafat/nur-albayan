import { redirect } from "next/navigation";

/** The admin home is the overview (the page editor it used to list was removed: the book comes from the dataset). */
export default async function Page({ params }: PageProps<"/[locale]/admin">) {
  redirect(`/${(await params).locale}/admin/overview`);
}
