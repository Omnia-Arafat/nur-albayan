import { Header } from "@/components/app/header";
import { ShortcutsHelp } from "@/components/app/keys";
import { ClassTimer } from "@/components/app/class-timer";
import { EffortClock } from "@/components/app/effort-clock";
import { ScrollRoom } from "@/components/app/scroll-room";
import { ProgressSync } from "@/components/app/sync";
import { TeachTools } from "@/components/app/teach-tools";

/**
 * The learner's screens share the book header with its section tabs, keep a linked profile saved, count reading time,
 * open the keyboard shortcut sheet on "?", and give teachers their teaching tools.
 */
export default function LearnLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <>
      <Header />
      <ProgressSync />
      <EffortClock />
      <ShortcutsHelp />
      {children}
      {/* The teacher's tools float at the bottom of the screen: after the page in reading and Tab order too. */}
      <TeachTools />
      <ClassTimer />
      <ScrollRoom />
    </>
  );
}
