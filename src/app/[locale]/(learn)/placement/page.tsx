import { Placement } from "@/components/screens/placement";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("placement.title");

export default function Page() {
  return <Placement />;
}
