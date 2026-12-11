import { requireStaff } from "@/components/staff/access";
import { AdminUsage } from "@/components/staff/admin-usage";
import { titled } from "@/modules/i18n/title";
import { usageSummary } from "@/modules/teachers/service";

export const generateMetadata = titled("usage.title");

export default async function Page({ params }: PageProps<"/[locale]/admin/usage">) {
  const { db } = await requireStaff((await params).locale, "settings.platform");
  return <AdminUsage data={await usageSummary(db)} />;
}
