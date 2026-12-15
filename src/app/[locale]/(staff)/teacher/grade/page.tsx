import { groupsFor, pickClass, requireStaff } from "@/components/staff/access";
import { TeacherGrade } from "@/components/staff/teacher-grade";
import { classroomStudents } from "@/modules/classroom/service";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("grade.title");

export default async function Page({ params, searchParams }: PageProps<"/[locale]/teacher/grade">) {
  const { locale } = await params;
  const { db, viewer } = await requireStaff(locale, "students.grade");
  const classes = await groupsFor(db, viewer, locale);
  const { class: asked, student } = await searchParams;
  const current = await pickClass(classes, asked);
  const students = current ? await classroomStudents(db, current.id) : [];
  return (
    <TeacherGrade
      classes={classes.map((c) => ({ id: c.id, name: c.name, students: Number(c.students), own: c.own }))}
      current={current ? { id: current.id, name: current.name } : null}
      asked={typeof student === "string" ? student : undefined}
      students={students.map((s) => ({ id: s.id, name: s.name, reachedPage: s.reachedPage }))}
    />
  );
}
