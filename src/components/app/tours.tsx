"use client";

import { useRouter } from "next/navigation";

import { useT } from "./app-data";
import { announce } from "./announce";
import { Icon } from "@/components/book/icon";
import { mark, replayTours, Tour, type TourStep } from "./tour";

/**
 * Each screen's tour: where its steps point. Their texts are tour.<id>.<n>.title and .body; the number of steps
 * here is the number of texts there.
 */
const STEPS: Record<string, TourStep[]> = {
  // The first visit: who to read with, the book, a lesson, the games, then the dashboard and its settings.
  welcome: [
    { target: ".nb-hd .nb-reader-chip" },
    { target: mark("cards-tab") },
    {},
    {},
    { target: mark("dashboard-tab") },
  ],
  dashboard: [
    { target: mark("dash-students") },
    { target: mark("dash-kpis") },
    { target: mark("dash-hardest") },
    { target: mark("dash-actions") },
  ],
  student: [
    { target: mark("student-review") },
    { target: mark("student-homework") },
    { target: mark("student-notes") },
    { target: mark("student-settings") },
  ],
  settings: [{ target: ".nb-tabs" }, {}, { target: mark("tours-replay") }],
  homework: [{ target: mark("hw-list") }, {}, {}],
  lesson: [
    { target: mark("lesson-start") },
    { target: mark("lesson-more") },
    { target: ".nb-homework-assign" },
    { target: ".nb-teach-toggle" },
  ],
  games: [{ target: mark("games-source") }, { target: mark("games-word") }, { target: mark("games-breaks") }, {}],
  tools: [
    { target: ".nb-teach-list" },
    { target: mark("teach-curtain") },
    { target: ".nb-teach-lights" },
    { target: ".nb-teach-foot" },
  ],
};

export const WelcomeTour = () => <Tour id="welcome" steps={STEPS.welcome} />;
export const DashboardTour = () => <Tour id="dashboard" steps={STEPS.dashboard} />;
export const StudentTour = () => <Tour id="student" steps={STEPS.student} />;
export const SettingsTour = () => <Tour id="settings" steps={STEPS.settings} />;
export const HomeworkTour = () => <Tour id="homework" steps={STEPS.homework} />;
export const LessonTour = () => <Tour id="lesson" steps={STEPS.lesson} />;
export const GamesTour = () => <Tour id="games" steps={STEPS.games} />;
export const ToolsTour = () => <Tour id="tools" steps={STEPS.tools} />;

/** The settings' "Replay the tours": every tour shows again, starting with the welcome on the dashboard. */
export function ReplayToursButton() {
  const t = useT();
  const router = useRouter();
  return (
    <button
      type="button"
      className="nb-btn nb-btn-soft nb-w-auto nb-self-start nb-no-print"
      data-tour="tours-replay"
      onClick={() => {
        replayTours();
        announce(t("tour.replayed"));
        router.push(t.href("/teacher"));
      }}
    >
      <Icon name="question" size={22} /> {t("tour.replay")}
    </button>
  );
}
