"use client";

import { NeedsReader, useStaffViewer } from "@/components/staff/reader-chip";
import { active } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";
import { PageHead } from "@/components/book/parts";
import { usePathname, useRouter } from "next/navigation";

import { useT } from "@/components/app/app-data";
import { Seg } from "@/components/book/controls";

import { Profile } from "./profile";
import { LearnerSettings } from "./settings";

export type ProfilePart = "reader" | "settings";

/**
 * "My profile": the reader (who reads, their letter and colour, the account, the book kept offline) and the reader's
 * settings, in two parts of one page. The part is in the link (?part=settings), which the header's gear opens.
 */
export function MyProfile({ part }: { part: ProfilePart }) {
  const t = useT();
  const router = useRouter();
  const path = usePathname();
  const staff = useStaffViewer();
  const me = active(useDevice());
  const top = (
    // On a teacher's device this is the picked student's profile, named so.
    <PageHead title={staff && me ? t("nav.profileOf", { name: me.name }) : t("nav.profile")}>
      {/* A teacher sets a student's settings on the student's page in the dashboard, not here. */}
      {!staff && (
        <Seg
          label={t("words.show")}
          value={part}
          options={[
            { value: "reader", label: t("profile.partReader") },
            { value: "settings", label: t("nav.settings") },
          ]}
          onChange={(v) =>
            router.replace(v === "settings" ? `${path}?part=settings` : path, {
              scroll: false,
            })
          }
        />
      )}
    </PageHead>
  );
  return (
    <NeedsReader>{part === "settings" && !staff ? <LearnerSettings top={top} /> : <Profile top={top} />}</NeedsReader>
  );
}
