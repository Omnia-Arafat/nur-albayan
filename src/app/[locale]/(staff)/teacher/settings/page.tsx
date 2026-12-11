import { requireStaff } from "@/components/staff/access";
import { TeacherSettings } from "@/components/staff/teacher-settings";
import { listClassrooms } from "@/modules/classroom/service";
import { titled } from "@/modules/i18n/title";
import { settingsAt } from "@/modules/settings/service";
import { LOCKED_KEY } from "@/modules/settings/shared";
import { teachToolsFor, timerFor } from "@/modules/teach/service";
import { getCard } from "@/modules/teachers/service";

export const generateMetadata = titled("staff.settings");

export default async function Page({ params, searchParams }: PageProps<"/[locale]/teacher/settings">) {
  const { db, viewer } = await requireStaff((await params).locale, "classrooms.manage");
  const classes = await listClassrooms(db, viewer);
  const asked = (await searchParams).class;
  const current = classes.find((c) => c.id === asked) ?? classes[0];
  const [settings, tools, timer, card] = await Promise.all([
    current ? settingsAt(db, "classroom", current.id) : Promise.resolve([]),
    teachToolsFor(db, viewer),
    timerFor(db, viewer),
    getCard(db, viewer.profileId),
  ]);
  return (
    <TeacherSettings
      classes={classes.map((c) => ({ id: c.id, name: c.name, students: Number(c.students) }))}
      current={current ? { id: current.id, name: current.name } : null}
      // JSON settings have no control here, except the class's games and its locked settings.
      settings={settings.filter((s) => s.type !== "json" || s.key === "games.hidden" || s.key === LOCKED_KEY)}
      tools={tools}
      timer={timer}
      card={card}
    />
  );
}
