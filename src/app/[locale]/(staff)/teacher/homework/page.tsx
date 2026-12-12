import { requireStaff } from "@/components/staff/access";
import { TeacherHomework } from "@/components/staff/teacher-homework";
import { homeworkOf } from "@/modules/homework/service";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("homework.pageTitle");

export default async function Page({ params }: PageProps<"/[locale]/teacher/homework">) {
  const { locale } = await params;
  const { db, viewer } = await requireStaff(locale, "classrooms.manage");
  return <TeacherHomework rows={await homeworkOf(db, viewer.profileId)} />;
}
