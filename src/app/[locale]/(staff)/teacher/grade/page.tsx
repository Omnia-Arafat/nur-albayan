import { pickClass, requireStaff } from "@/components/staff/access";
import { TeacherGrade } from "@/components/staff/teacher-grade";
import { classroomStudents, listClassrooms } from "@/modules/classroom/service";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("grade.title");

export default async function Page({ params, searchParams }: PageProps<"/[locale]/teacher/grade">) {
  const { db, viewer } = await requireStaff((await params).locale, "students.grade");
  const classes = await listClassrooms(db, viewer);
  const { class: asked, student } = await searchParams;
  const current = await pickClass(classes, asked);
  const students = current ? await classroomStudents(db, current.id) : [];
  return (
    <TeacherGrade
      classes={classes.map((c) => ({ id: c.id, name: c.name, students: Number(c.students) }))}
      current={current ? { id: current.id, name: current.name } : null}
      asked={typeof student === "string" ? student : undefined}
      students={students.map((s) => ({ id: s.id, name: s.name, reachedPage: s.reachedPage }))}
    />
  );
}
