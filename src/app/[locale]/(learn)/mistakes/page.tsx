import { Mistakes } from "@/components/screens/mistakes";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("nav.mistakes");

export default function Page() {
  return <Mistakes />;
}
