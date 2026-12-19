"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { lastStaff, useMe } from "@/components/app/account";
import { announce } from "@/components/app/announce";
import { useT } from "@/components/app/app-data";
import { Avatar } from "@/components/app/header";
import { readWithStudent } from "@/components/app/sync";
import { Dropdown, type DropdownItem } from "@/components/book/controls";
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

  const groups = new Map<string, { title: string; items: DropdownItem[] }>();
  const add = (key: string, title: string, item: DropdownItem) => {
    const g = groups.get(key) ?? { title, items: [] };
    g.items.push(item);
    groups.set(key, g);
  };
  const choose = (id: string) => {
    writeDevice({ ...readDevice(), activeId: id });
    onPicked?.();
  };
  const here = new Set<string>();
  for (const p of device.profiles) {
    if (p.room) here.add(p.room.studentId);
    const item = {
      key: p.id,
      label: p.name,
      current: p.id === me?.id,
      onSelect: () => choose(p.id),
    };
    if (p.room) add(p.room.classroomId, p.room.className, item);
    else add("own", t(viewer?.ownGroup ? "reader.mine" : "reader.others"), item);
  }
  for (const c of classStudents) {
    if (here.has(c.studentId)) continue;
    add(c.classroomId, c.className, {
      key: `class:${c.studentId}`,
      label: c.name,
      onSelect: () =>
        void readWithStudent(c).then((ok) => {
          if (!ok) announce(t("grade.openFailed"));
          else onPicked?.();
        }),
    });
  }
  const lists = [...groups.values()].map((g) => ({
    ...g,
    items: g.items.sort((a, b) => a.label.localeCompare(b.label, "ar")),
  }));
  const end: DropdownItem[] = me
    ? [
        {
          key: "end",
          label: t("reader.end"),
          hint: t("reader.endHint"),
          icon: <Icon name="stop" size={22} />,
          onSelect: () => writeDevice({ ...readDevice(), activeId: NO_READER }),
        },
      ]
    : [];

  return (
    <Dropdown
      label={t("reader.menu")}
      className={`nb-reader-chip${inBar ? " nb-reader-chip-bar" : " nb-hd-menu"}${me ? "" : " nb-reader-chip-none"}`}
      title={me ? t("reader.with", { name: me.name }) : t("reader.pick")}
      trigger={
        <>
          <Avatar profile={me} />
          <span className="nb-reader-name">{me ? t("reader.with", { name: me.name }) : t("reader.pick")}</span>
        </>
      }
      groups={[
        ...lists,
        ...(lists.length
          ? []
          : [
              {
                items: [
                  {
                    key: "none",
                    label: t("reader.noStudents"),
                    icon: <Icon name="grid-3" size={22} />,
                    onSelect: () => router.push(t.href("/teacher/classes")),
                  },
                ],
              },
            ]),
        ...(end.length ? [{ items: end }] : []),
      ]}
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
