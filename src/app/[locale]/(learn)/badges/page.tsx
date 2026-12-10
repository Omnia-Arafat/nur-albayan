import { Badges } from "@/components/screens/badges";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("nav.badges");

export default function Page() {
  return <Badges />;
}
