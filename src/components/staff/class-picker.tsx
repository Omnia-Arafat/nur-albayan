"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { useT } from "@/components/app/app-data";
import { Select } from "@/components/book/controls";

import { CLASS_COOKIE } from "./class-cookie";

/**
 * The classroom dropdown on teacher pages; the choice lives in ?class= so pages stay shareable, and in a cookie so the
 * other teacher pages open on the same class.
 */
export function ClassPicker({
  classes,
  current,
}: {
  classes: { id: string; name: string; students: number; own?: boolean }[];
  current: string;
}) {
  const t = useT();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    document.cookie = `${CLASS_COOKIE}=${current}; path=/; max-age=31536000; samesite=lax`;
  }, [current]);
  // A teacher who works without classes has one group, their own readers: there is nothing to pick.
  if (classes.some((c) => c.own)) return null;
  return (
    <Select
      label={t("teacher.class")}
      value={current}
      options={classes.map((c) => ({
        value: c.id,
        label: t("teacher.classN", { name: c.name, n: t.num(c.students) }),
      }))}
      onChange={(id) => router.push(`${path}?class=${id}`)}
    />
  );
}
