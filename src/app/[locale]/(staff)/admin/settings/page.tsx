import { requireStaff } from "@/components/staff/access";
import { AdminSettings } from "@/components/staff/admin-settings";
import { allGames } from "@/modules/games/admin";
import { settingsAt } from "@/modules/settings/service";
import { CLASS_ONLY_KEYS, SITE_CLASSES_KEY } from "@/modules/settings/shared";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("admin.settingsTitle");

export default async function Page({ params }: PageProps<"/[locale]/admin/settings">) {
  const { locale } = await params;
  const { db } = await requireStaff(locale, "settings.platform");
  const [settings, games] = await Promise.all([settingsAt(db, "platform", null), allGames(db, locale)]);
  // With the site's classes off, settings that only mean something with classes are not shown.
  const classes = settings.find((x) => x.key === SITE_CLASSES_KEY)?.value !== false;
  return (
    <AdminSettings
      settings={classes ? settings : settings.filter((x) => !CLASS_ONLY_KEYS.includes(x.key))}
      games={games}
    />
  );
}
