"use client";

import { useMemo } from "react";

import { useApp } from "@/components/app/app-data";
import type { LocalProfile } from "@/modules/progress/local";
import { skillLevelOf, unitsOf } from "@/modules/progress/skill";

/** The learner's skill level (the furthest unit of the book they finished; see modules/progress/skill). */
export function useSkillLevel(me: LocalProfile | null) {
  const { lessons } = useApp();
  return useMemo(() => skillLevelOf(unitsOf(lessons, me)), [lessons, me]);
}
