import { MyProfile } from "@/components/screens/my-profile";
import { guestGate } from "@/modules/auth/guest-gate";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("nav.profile");

export default async function Page({ params, searchParams }: PageProps<"/[locale]/profile">) {
  const settings = (await searchParams).part === "settings";
  // The settings stay behind the same gate for visitors as they had on their own page.
  if (settings) await guestGate((await params).locale, "other");
  return <MyProfile part={settings ? "settings" : "reader"} />;
}
