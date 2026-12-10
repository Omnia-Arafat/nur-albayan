import { requireStaff } from "@/components/staff/access";
import { AdminIssues } from "@/components/staff/admin-issues";
import { titled } from "@/modules/i18n/title";
import { listIssues } from "@/modules/issues/service";

export const generateMetadata = titled("issues.title");

export default async function Page({ params }: PageProps<"/[locale]/admin/issues">) {
  const { db } = await requireStaff((await params).locale, "issues.manage");
  return <AdminIssues rows={await listIssues(db)} />;
}
