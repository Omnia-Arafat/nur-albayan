import { NeedsReader } from "@/components/staff/reader-chip";
import { Badges } from "@/components/screens/badges";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("nav.badges");

export default function Page() {
  return (
    <NeedsReader>
      <Badges />
    </NeedsReader>
  );
}
