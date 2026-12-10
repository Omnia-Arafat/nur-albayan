import { Review } from "@/components/screens/review";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("nav.review");

export default function Page() {
  return <Review />;
}
