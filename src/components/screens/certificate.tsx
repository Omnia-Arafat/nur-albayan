"use client";

import { useToolUse } from "@/components/app/usage";
import { Certificate } from "@/components/app/certificates";
import { active } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

export function CertificatePage({ position }: { position: number }) {
  useToolUse("certificates");
  const me = active(useDevice());
  return (
    <main className="nb-page nb-narrow">
      <Certificate me={me} position={position} />
    </main>
  );
}
