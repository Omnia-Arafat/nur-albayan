import { pickClass, requireStaff } from "@/components/staff/access";
import { settingsTab } from "@/components/staff/settings-tabs";
import { TeacherSettings } from "@/components/staff/teacher-settings";
import { classesAllowed, classesOn, listClassrooms } from "@/modules/classroom/service";
import { titled } from "@/modules/i18n/title";
import { settingsAt } from "@/modules/settings/service";
import { CLASS_ONLY_KEYS, isReaderDefault, LOCKED_KEY } from "@/modules/settings/shared";
import { teachToolsFor, timerFor } from "@/modules/teach/service";
import { getCard } from "@/modules/teachers/service";

export const generateMetadata = titled("staff.settings");

export default async function Page({ params, searchParams }: PageProps<"/[locale]/teacher/settings">) {
  const { db, viewer } = await requireStaff((await params).locale, "classrooms.manage");
  const [allowed, on] = await Promise.all([classesAllowed(db), classesOn(db, viewer)]);
  // Without classes there is no class to set: the teacher's own settings are their readers'.
  const classes = on ? await listClassrooms(db, viewer) : [];
  const query = await searchParams;
  const asked = query.class;
  const current = await pickClass(classes, asked);
  const [settings, mine, tools, timer, card] = await Promise.all([
    current ? settingsAt(db, "classroom", current.id) : Promise.resolve([]),
    settingsAt(db, "teacher", viewer.profileId),
    teachToolsFor(db, viewer),
    timerFor(db, viewer),
    getCard(db, viewer.profileId),
  ]);
  // With the site's classes off, nothing about classes shows (the class leaderboard among them).
  const defaults = mine.filter((d) => isReaderDefault(d) && (allowed || !CLASS_ONLY_KEYS.includes(d.key)));
  // A class setting not set for the class shows what its students get from the teacher's own settings.
  const fromTeacher = new Map(defaults.filter((d) => d.isSet).map((d) => [d.key, d.value]));
  const forClass = settings
    .filter((s) => s.type !== "json" || s.key === "games.hidden" || s.key === LOCKED_KEY)
    .map((s) => (s.isSet || !fromTeacher.has(s.key) ? s : { ...s, value: fromTeacher.get(s.key) }));
  return (
    <TeacherSettings
      tab={settingsTab(typeof query.tab === "string" ? query.tab : undefined, asked !== undefined, allowed)}
      classesAllowed={allowed}
      classesOn={on}
      classes={classes.map((c) => ({ id: c.id, name: c.name, students: Number(c.students) }))}
      current={current ? { id: current.id, name: current.name } : null}
      // JSON settings have no control here, except the games shown and the class's locked settings.
      settings={forClass}
      defaults={defaults}
      tools={tools}
      timer={timer}
      card={card}
    />
  );
}
