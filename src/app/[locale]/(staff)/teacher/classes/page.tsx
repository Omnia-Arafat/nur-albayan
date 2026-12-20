import { requireStaff } from "@/components/staff/access";
import { TeacherClasses } from "@/components/staff/teacher-classes";
import { redirect } from "next/navigation";

import { classesAllowed, listClassrooms } from "@/modules/classroom/service";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("staff.classes");

export default async function Page({ params }: PageProps<"/[locale]/teacher/classes">) {
  const { locale } = await params;
  const { db, viewer } = await requireStaff(locale, "classrooms.manage");
  // With the site's classes off there is no classes page: the teacher's students are on their dashboard.
  if (!(await classesAllowed(db))) redirect(`/${locale}/teacher`);
  const classes = await listClassrooms(db, viewer);
  return (
    <TeacherClasses
      classes={classes.map((c) => ({ id: c.id, name: c.name, joinCode: c.joinCode, students: Number(c.students) }))}
    />
  );
}
