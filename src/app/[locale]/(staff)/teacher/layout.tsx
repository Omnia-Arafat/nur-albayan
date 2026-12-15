import { requireStaff } from "@/components/staff/access";
import { classesOn } from "@/modules/classroom/service";
import { type NavEntry, StaffShell } from "@/components/staff/shell";
import { TeacherNoticesHost } from "@/components/staff/teacher-notices";

const NAV: NavEntry[] = [
  { group: "staff.groupClass" },
  { path: "/teacher", label: "staff.overview", icon: "journey" },
  { path: "/teacher/students", label: "staff.students", icon: "profile" },
  { path: "/teacher/grade", label: "staff.grade", icon: "check" },
  { path: "/teacher/classes", label: "staff.classes", icon: "grid-3" },
  { path: "/teacher/homework", label: "staff.homework", icon: "certificate" },
  { path: "/teacher/messages", label: "staff.messages", icon: "bulb" },
  { path: "/teacher/settings", label: "staff.settings", icon: "settings" },
];

export default async function TeacherLayout({ children, params }: LayoutProps<"/[locale]/teacher">) {
  const { db, viewer, roleLabel } = await requireStaff((await params).locale, "classrooms.manage");
  // A teacher who works without classes has no classes page in the list (it still opens from settings).
  const on = await classesOn(db, viewer);
  const mine = on
    ? NAV
    : NAV.flatMap((e): NavEntry[] => ("group" in e ? [{ group: "teacher.myReaders" }] : e.path === "/teacher/classes" ? [] : [e]));
  const nav = viewer.permissions.includes("content.edit")
    ? [...mine, { group: "staff.groupPlatform" }, { path: "/admin/overview", label: "staff.admin", icon: "book" }]
    : mine;
  return (
    <StaffShell title="staff.teacher" viewer={{ displayName: viewer.displayName, roleLabel }} nav={nav}>
      <TeacherNoticesHost />
      {children}
    </StaffShell>
  );
}
