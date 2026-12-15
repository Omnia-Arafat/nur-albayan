import { redirect } from "next/navigation";

/** Old links: the reader's settings are now a part of "My profile". */
export default async function Page(props: PageProps<"/[locale]/settings">) {
  redirect(`/${(await props.params).locale}/profile?part=settings`);
}
