import { requireStaff } from "@/components/staff/access";
import { type NavEntry, StaffShell } from "@/components/staff/shell";

const NAV: NavEntry[] = [
  { group: "staff.groupPlatform" },
  { path: "/admin/overview", label: "staff.overview", icon: "journey" },
  { path: "/admin/issues", label: "staff.issues", icon: "flag" },
  { group: "staff.groupTeachers" },
  { path: "/admin/teachers", label: "staff.teachers", icon: "crown" },
  { path: "/admin/usage", label: "staff.usage", icon: "tools" },
  { path: "/admin/notices", label: "staff.notices", icon: "bulb" },
  { group: "staff.groupContent" },
  { path: "/admin/texts", label: "staff.texts", icon: "cards" },
  { path: "/admin/rewards", label: "staff.rewards", icon: "trophy" },
  { path: "/admin/design", label: "staff.design", icon: "star" },
  { group: "staff.groupPeople" },
  { path: "/admin/people", label: "staff.people", icon: "profile" },
  { path: "/admin/settings", label: "staff.platformSettings", icon: "settings" },
  { group: "staff.groupClass" },
  { path: "/teacher", label: "staff.teacher", icon: "journey" },
];

export default async function AdminLayout({ children, params }: LayoutProps<"/[locale]/admin">) {
  const { viewer, roleLabel } = await requireStaff((await params).locale, "content.edit");
  return (
    <StaffShell title="staff.admin" viewer={{ displayName: viewer.displayName, roleLabel }} nav={NAV}>
      {children}
    </StaffShell>
  );
}
