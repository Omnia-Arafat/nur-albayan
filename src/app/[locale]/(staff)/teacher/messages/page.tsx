import { redirect } from "next/navigation";

/** Old links: the students, their grading sessions and the admin's messages are now on the students page. */
export default async function Page({ params, searchParams }: PageProps<"/[locale]/teacher/messages">) {
  const asked = (await searchParams).class;
  const locale = (await params).locale;
  redirect(`/${locale}/teacher${typeof asked === "string" ? `?class=${encodeURIComponent(asked)}` : ""}`);
}
