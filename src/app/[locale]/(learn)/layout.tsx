import { Header } from "@/components/app/header";
import { ShortcutsHelp } from "@/components/app/keys";
import { ClassTimer } from "@/components/app/class-timer";
import { ProgressSync } from "@/components/app/sync";
import { TeachTools } from "@/components/app/teach-tools";

/**
 * The learner's screens share the book header with its section tabs, keep a linked profile saved,
 * open the keyboard shortcut sheet on "?", and give teachers their teaching tools.
 */
export default function LearnLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <>
      <Header />
      <ProgressSync />
      <ShortcutsHelp />
      <TeachTools />
      <ClassTimer />
      {children}
    </>
  );
}
