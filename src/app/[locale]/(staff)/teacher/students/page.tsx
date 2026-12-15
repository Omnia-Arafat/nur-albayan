import { groupsFor, pickClass, requireStaff } from "@/components/staff/access";
import { TeacherStudents } from "@/components/staff/teacher-students";
import { classroomStudents } from "@/modules/classroom/service";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("staff.students");

export default async function Page({ params, searchParams }: PageProps<"/[locale]/teacher/students">) {
  const { locale } = await params;
  const { db, viewer } = await requireStaff(locale, "classrooms.manage");
  const classes = await groupsFor(db, viewer, locale);
  const asked = (await searchParams).class;
  const current = await pickClass(classes, asked);
  const students = current ? await classroomStudents(db, current.id) : [];
  return (
    <TeacherStudents
      classes={classes.map((c) => ({ id: c.id, name: c.name, students: Number(c.students), own: c.own }))}
      current={current?.id ?? null}
      students={students}
    />
  );
}
