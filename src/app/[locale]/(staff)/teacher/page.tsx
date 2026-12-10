import { requireStaff } from "@/components/staff/access";
import { TeachToolsSettings } from "@/components/staff/teach-tools-settings";
import { TeacherOverview } from "@/components/staff/teacher-overview";
import { TimerSettings } from "@/components/staff/timer-settings";
import { classLeaderboard, leaderboardOn } from "@/modules/classroom/leaderboard";
import { classroomOverview, listClassrooms } from "@/modules/classroom/service";
import { settingsAt } from "@/modules/settings/service";
import { teachToolsFor, timerFor } from "@/modules/teach/service";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("staff.overview");

export default async function Page({ params, searchParams }: PageProps<"/[locale]/teacher">) {
  const { db, viewer } = await requireStaff((await params).locale, "classrooms.manage");
  const classes = await listClassrooms(db, viewer);
  const asked = (await searchParams).class;
  const current = classes.find((c) => c.id === asked) ?? classes[0];
  const [overview, settings, leaders] = current
    ? await Promise.all([
        classroomOverview(db, current.id),
        settingsAt(db, "classroom", current.id),
        leaderboardOn(db, current.id).then((on) => (on ? classLeaderboard(db, current.id) : null)),
      ])
    : [null, [], null];
  const [tools, timer] = await Promise.all([teachToolsFor(db, viewer), timerFor(db, viewer)]);
  return (
    <div className="nb-stack-lg">
      <TeacherOverview
        classes={classes.map((c) => ({ id: c.id, name: c.name, students: Number(c.students) }))}
        overview={overview}
        settings={settings.filter((x) => x.type === "boolean" || x.key === "games.hidden")}
        leaders={leaders}
      />
      <TeachToolsSettings view={tools} />
      <TimerSettings view={timer} />
    </div>
  );
}
