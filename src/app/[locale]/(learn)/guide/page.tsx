import { readFile } from "node:fs/promises";
import path from "node:path";

import { Guide } from "@/components/screens/guide";
import { parse } from "@/modules/guide/markdown";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("guide.title");

/** The guide is written in Arabic and English; any other language shows the Arabic one. */
const WRITTEN = ["ar", "en"];

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params;
  const code = WRITTEN.includes(locale) ? locale : "ar";
  const text = await readFile(path.join(process.cwd(), "seed", "guide", `${code}.md`), "utf8");
  return <Guide blocks={parse(text)} lang={code} dir={code === "ar" ? "rtl" : "ltr"} />;
}
