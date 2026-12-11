import { requireStaff } from "@/components/staff/access";
import { TeacherInbox } from "@/components/staff/teacher-notices";
import { titled } from "@/modules/i18n/title";
import { myNotices } from "@/modules/teachers/service";

export const generateMetadata = titled("notices.inbox");

export default async function Page({ params }: PageProps<"/[locale]/teacher/messages">) {
  const { locale } = await params;
  const { db, viewer } = await requireStaff(locale, "classrooms.manage");
  return <TeacherInbox notices={await myNotices(db, viewer.profileId, locale)} />;
}
