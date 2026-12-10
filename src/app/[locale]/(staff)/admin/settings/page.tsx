import { requireStaff } from "@/components/staff/access";
import { AdminSettings } from "@/components/staff/admin-settings";
import { allGames } from "@/modules/games/admin";
import { settingsAt } from "@/modules/settings/service";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("admin.settingsTitle");

export default async function Page({ params }: PageProps<"/[locale]/admin/settings">) {
  const { locale } = await params;
  const { db } = await requireStaff(locale, "settings.platform");
  const [settings, games] = await Promise.all([settingsAt(db, "platform", null), allGames(db, locale)]);
  return <AdminSettings settings={settings} games={games} />;
}
