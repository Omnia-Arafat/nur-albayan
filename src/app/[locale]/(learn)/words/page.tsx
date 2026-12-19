import { NeedsReader } from "@/components/staff/reader-chip";
import { Words } from "@/components/screens/words";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("words.title");

export default async function Page({
  searchParams,
}: PageProps<"/[locale]/words">) {
  return (
    <NeedsReader>
      <Words
        part={(await searchParams).part === "learned" ? "learned" : "practice"}
      />
    </NeedsReader>
  );
}
