import { Credits } from "@/components/screens/credits";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("credits.title");

export default function Page() {
  return <Credits />;
}
