import { LearnerSettings } from "@/components/screens/settings";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("nav.settings");

export default function Page() {
  return <LearnerSettings />;
}
