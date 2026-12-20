import { notFound } from "next/navigation";

import { groupsFor, requireStaff } from "@/components/staff/access";
import { StudentDetail } from "@/components/staff/student-detail";
import { studentReport } from "@/modules/classroom/report";
import { classesAllowed, isMember } from "@/modules/classroom/service";
import { homeworkOf, sameLearner } from "@/modules/homework/service";
import { studentSettings } from "@/modules/settings/service";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("staff.students");

export default async function Page({ params, searchParams }: PageProps<"/[locale]/teacher/students/[studentId]">) {
  const { locale, studentId } = await params;
  const { db, viewer } = await requireStaff(locale, "classrooms.manage");
  if (!/^[0-9a-f-]{36}$/.test(studentId)) notFound();
  const classes = await groupsFor(db, viewer, locale);
  const asked = (await searchParams).class;
  // The class in the link, or else the first of the teacher's classes the student is in.
  let room = classes.find((c) => c.id === asked);
  if (!room || !(await isMember(db, room.id, studentId))) {
    room = undefined;
    for (const c of classes)
      if (await isMember(db, c.id, studentId)) {
        room = c;
        break;
      }
  }
  const found = room && (await studentReport(db, room.id, studentId, locale));
  if (!found) notFound();
  // A teacher's own readers have no class row, so their group's name comes from the page's language.
  const report = room!.own ? { ...found, classroom: { ...found.classroom, name: room!.name } } : found;
  // Homework knows its learner by the name the teacher typed, so this student's are the ones under their name.
  const [all, settings, pinSignIn] = await Promise.all([
    homeworkOf(db, viewer.profileId),
    studentSettings(db, room!.id, studentId),
    classesAllowed(db),
  ]);
  const homework = all.filter((h) => sameLearner(h.studentName, report.student.name));
  return (
    <StudentDetail
      report={report}
      homework={homework}
      settings={settings}
      ownGroup={room!.own}
      pinSignIn={pinSignIn}
      others={classes.filter((c) => c.id !== room!.id && !c.own).map((c) => ({ id: c.id, name: c.name }))}
    />
  );
}
