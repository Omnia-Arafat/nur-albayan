import { Profile } from "@/components/screens/profile";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("nav.profile");

export default function Page() {
  return <Profile />;
}
