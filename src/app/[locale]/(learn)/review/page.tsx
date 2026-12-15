import { redirect } from "next/navigation";

/** Old links: this part now lives in /cards. */
export default async function Page(props: PageProps<"/[locale]/review">) {
  redirect(`/${(await props.params).locale}/cards`);
}
