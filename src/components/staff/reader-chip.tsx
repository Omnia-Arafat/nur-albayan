"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { lastStaff, useMe } from "@/components/app/account";
import { announce } from "@/components/app/announce";
import { useT } from "@/components/app/app-data";
import { Avatar } from "@/components/app/header";
import { readWithStudent } from "@/components/app/sync";
import { Combobox, type ComboOption } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { PageHead } from "@/components/book/parts";
import { useClassStudents } from "@/components/screens/class-reading";
import { active, NO_READER } from "@/modules/progress/local";
import { readDevice, useDevice, writeDevice } from "@/modules/progress/store";

/** True for a signed-in teacher or admin: the reader on their device is a student they read with, not themselves. */
export function useStaffViewer(): boolean {
  const { me } = useMe();
  // While the account is being asked, the teacher last seen on this visit is still the one signed in.
  return me ? me.viewer?.staff === true : lastStaff() !== null;
}

/**
 * The one place a teacher picks the student they read with, in the header and in the lesson bar: the students of
 * each class (those read with before are on the device; the others come from their class on picking), the
 * teacher's own readers, and ending the reading. Nothing else on the site switches the reader for a teacher. In the
 * dashboard, picking a student also opens the book, where their next page waits.
 */
export function ReaderChip({ inBar = false, onPicked }: { inBar?: boolean; onPicked?: () => void }) {
  const t = useT();
  const device = useDevice();
  const me = active(device);
  const viewer = useMe().me?.viewer;
  const classStudents = useClassStudents();
  const router = useRouter();

  const groups = new Map<string, { title: string; options: ComboOption[] }>();
  const add = (key: string, title: string, option: ComboOption) => {
    const g = groups.get(key) ?? { title, options: [] };
    g.options.push(option);
    groups.set(key, g);
  };
  const here = new Set<string>();
  for (const p of device.profiles) {
    if (p.room) {
      here.add(p.room.studentId);
      add(p.room.classroomId, p.room.className, { value: p.id, label: p.name });
    } else add("own", t(viewer?.ownGroup ? "reader.mine" : "reader.others"), { value: p.id, label: p.name });
  }
  for (const c of classStudents)
    if (!here.has(c.studentId))
      add(c.classroomId, c.className, { value: `class:${c.classroomId}:${c.studentId}`, label: c.name });
  const lists = [...groups.values()].map((g) => ({
    ...g,
    options: g.options.sort((a, b) => a.label.localeCompare(b.label, "ar")),
  }));
  const actions: ComboOption[] = [
    ...(me
      ? [{ value: "end", label: t("reader.end"), hint: t("reader.endHint"), icon: <Icon name="stop" size={22} /> }]
      : []),
    ...(lists.length
      ? []
      : [{ value: "classes", label: t("reader.noStudents"), icon: <Icon name="grid-3" size={22} /> }]),
  ];

  const pick = (value: string) => {
    if (value === "end") return writeDevice({ ...readDevice(), activeId: NO_READER });
    if (value === "classes") return router.push(t.href("/teacher/classes"));
    const [kind, classroomId, studentId] = value.split(":");
    if (kind !== "class") {
      writeDevice({ ...readDevice(), activeId: value });
      return onPicked?.();
    }
    const c = classStudents.find((x) => x.classroomId === classroomId && x.studentId === studentId);
    if (!c) return;
    void readWithStudent(c).then((ok) => {
      if (!ok) announce(t("grade.openFailed"));
      else onPicked?.();
    });
  };

  return (
    <Combobox
      label={t("reader.menu")}
      placeholder={t("reader.pick")}
      value={me?.id ?? null}
      groups={lists}
      actions={actions}
      emptyText={t("reader.noMatch")}
      leading={<Avatar profile={me} />}
      className={`nb-reader-chip${inBar ? " nb-reader-chip-bar" : ""}${me ? "" : " nb-reader-chip-none"}`}
      onChange={pick}
    />
  );
}

/**
 * A student's own screens (their words, badges and profile) on a teacher's device with no student picked: a prompt
 * to pick one instead of an empty learner's record. Anyone else sees the screen.
 */
export function NeedsReader({ children }: { children: ReactNode }) {
  const t = useT();
  const staff = useStaffViewer();
  const me = active(useDevice());
  const admin = useMe().me?.viewer?.roleKey === "admin";
  if (!staff || me) return children;
  return (
    <main className="nb-page">
      <PageHead title={t("reader.needTitle")} intro={t("reader.needIntro")}>
        <div className="nb-row nb-center-y">
          <ReaderChip />
          <Link href={t.href(admin ? "/admin" : "/teacher")} className="nb-btn nb-btn-soft nb-w-auto">
            <Icon name="tools" size={22} /> {t(admin ? "staff.admin" : "staff.teacher")}
          </Link>
        </div>
      </PageHead>
    </main>
  );
}
