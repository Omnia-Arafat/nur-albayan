import { requireStaff } from "@/components/staff/access";
import { AdminNotices } from "@/components/staff/admin-notices";
import { titled } from "@/modules/i18n/title";
import { listNotices, teacherFacts } from "@/modules/teachers/service";

export const generateMetadata = titled("notices.title");

export default async function Page({ params }: PageProps<"/[locale]/admin/notices">) {
  const { db } = await requireStaff((await params).locale, "settings.platform");
  const [teachers, notices] = await Promise.all([teacherFacts(db), listNotices(db)]);
  return <AdminNotices teachers={teachers} notices={notices} />;
}
