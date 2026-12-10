import { CardsHome } from "@/components/screens/cards-home";
import { rulePages } from "@/modules/content/rules";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("nav.cards");

/** The cards view: every page with words to read, opened card by card. */
export default function Page() {
  return <CardsHome rulePages={rulePages()} />;
}
