"use client";

import { useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import { Tag } from "@/components/book/parts";

import credits from "../../../seed/credits.json";

/**
 * The team and review board (seed/credits.json, from the original site's credits page). The people and
 * their descriptions are Arabic in every language; only the headings are translated.
 */
type Contact = { kind: string; label: string; href: string };
type Person = { role: string; name: string; about: string; affiliation?: string; dua?: string; contacts?: Contact[] };

export function Credits() {
  const t = useT();
  return (
    <main className="nb-page nb-credits">
      <section className="nb-card nb-anim-rise">
        <h1 className="nb-h1">{t("credits.title")}</h1>
        <p className="nb-sub">{t("credits.intro")}</p>
      </section>
      {credits.groups.map((g) => (
        <section key={g.key} className="nb-card nb-anim-rise">
          <h2 className="nb-h2">{t(`credits.group.${g.key}`)}</h2>
          <p className="nb-muted" dir="rtl" lang="ar">
            {g.intro}
          </p>
          <ul className="nb-plain nb-credits-grid">
            {(g.people as Person[]).map((p) => (
              <li key={p.name} className="nb-credit" dir="rtl" lang="ar">
                <Tag palette={g.key === "team" ? "lime" : "sky"}>{p.role}</Tag>
                <h3 className="nb-credit-name">{p.name}</h3>
                {p.affiliation && <p className="nb-muted nb-small nb-m0">{p.affiliation}</p>}
                <p className="nb-muted nb-m0">{p.about}</p>
                {p.dua && <p className="nb-dua">{p.dua}</p>}
                {p.contacts && (
                  <ul className="nb-plain nb-credit-contacts">
                    {p.contacts.map((c) => (
                      <li key={c.href}>
                        <bdi className="nb-muted">{t(`credits.contact.${c.kind}`)}</bdi>{" "}
                        <a
                          href={c.href}
                          dir="ltr"
                          target={c.href.startsWith("http") ? "_blank" : undefined}
                          rel="noreferrer"
                        >
                          {c.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <section className="nb-card nb-anim-rise">
        <h2 className="nb-h2">{t("credits.group.method")}</h2>
        <ul className="nb-plain nb-credit-method" dir="rtl" lang="ar">
          {credits.method.map((m) => (
            <li key={m.lead}>
              <Icon name="check" size={20} tone="lime" /> <b>{m.lead}</b> {m.text}
            </li>
          ))}
        </ul>
      </section>
      <p className="nb-muted nb-center nb-small" dir="rtl" lang="ar">
        {credits.footer}
      </p>
    </main>
  );
}
