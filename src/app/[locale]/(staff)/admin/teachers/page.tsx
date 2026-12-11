import { requireStaff } from "@/components/staff/access";
import { AdminTeachers } from "@/components/staff/admin-teachers";
import { titled } from "@/modules/i18n/title";
import { teacherFacts } from "@/modules/teachers/service";

export const generateMetadata = titled("teachers.title");

export default async function Page({ params }: PageProps<"/[locale]/admin/teachers">) {
  const { db } = await requireStaff((await params).locale, "settings.platform");
  return <AdminTeachers teachers={await teacherFacts(db)} />;
}
