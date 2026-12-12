import { requireStaff } from "@/components/staff/access";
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
  const { viewer, roleLabel } = await requireStaff((await params).locale, "classrooms.manage");
  const nav = viewer.permissions.includes("content.edit")
    ? [...NAV, { group: "staff.groupPlatform" }, { path: "/admin/overview", label: "staff.admin", icon: "book" }]
    : NAV;
  return (
    <StaffShell title="staff.teacher" viewer={{ displayName: viewer.displayName, roleLabel }} nav={nav}>
      <TeacherNoticesHost />
      {children}
    </StaffShell>
  );
}
