import { redirect } from "next/navigation";

/** Old links: this part now lives in /words. */
export default async function Page(props: PageProps<"/[locale]/album">) {
  redirect(`/${(await props.params).locale}/words?part=learned`);
}
