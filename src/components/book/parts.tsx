import { useT } from "@/components/app/app-data";
import { Icon } from "./icon";
import { pillVars, tokenVar } from "./word";

/** The book's ribbon tag (unit, lesson, "read and observe"); colour is a token key. */
export function Ribbon({
  colour,
  children,
  ...rest
}: { colour: string; children: React.ReactNode } & React.AriaAttributes) {
  return (
    <span className="nb-ribbon" style={{ background: tokenVar(colour) }} {...rest}>
      {children}
    </span>
  );
}

export function Tag({
  palette,
  children,
  ...rest
}: { palette: string; children: React.ReactNode } & React.AriaAttributes) {
  return (
    <span className="nb-tag" style={pillVars(palette)} {...rest}>
      {children}
    </span>
  );
}

/** Progress bar; value 0..1, colour from a pill palette's line. */
/** A progress bar. `label` is required: a reader hears only "progress bar, 40%" without it. */
export function Meter({ value, palette = "lime", label }: { value: number; palette?: string; label: string }) {
  const pct = `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`;
  return (
    <div
      className="nb-meter"
      role="progressbar"
      aria-valuenow={Math.round(value * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      style={{ ...pillVars(palette), "--v": pct } as React.CSSProperties}
    >
      <span />
    </div>
  );
}

/** Accuracy ring that draws itself (motion "draw"). */
export function Ring({
  value,
  size = 132,
  label,
  text,
}: {
  value: number;
  size?: number;
  label: string;
  text: string;
}) {
  const r = size / 2 - 10;
  const c = Math.round(2 * Math.PI * r);
  const h = size / 2;
  return (
    <div className="nb-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={h} cy={h} r={r} fill="none" stroke={tokenVar("color.pill.gray.fill")} strokeWidth="14" />
        <circle
          className="nb-anim-draw"
          style={{ "--nb-ring-length": c } as React.CSSProperties}
          cx={h}
          cy={h}
          r={r}
          fill="none"
          stroke={tokenVar("color.green")}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={Math.round(c * (1 - value))}
          transform={`rotate(-90 ${h} ${h})`}
        />
      </svg>
      <span className="nb-ring-text">
        <b style={{ fontSize: Math.round(size / 4.4) }}>{text}</b>
        <span className="nb-muted">{label}</span>
      </span>
    </div>
  );
}

/** Mastery dots: n of total reads right in a row. */
export function Dots({ n, total, label }: { n: number; total: number; label: string }) {
  return (
    <span className="nb-dots" role="img" aria-label={label}>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < n ? "on" : undefined} />
      ))}
    </span>
  );
}

/**
 * A count or a score on its own. An Arabic zero is a small dot and reads as punctuation beside a star or a colon,
 * so a lone zero is drawn larger and bolder (still the digit, still read as zero).
 */
export function Num({ n }: { n: number }) {
  const t = useT();
  return n === 0 ? <span className="nb-zero">{t.num(0)}</span> : <>{t.num(n)}</>;
}

export type KpiItem = {
  icon: string;
  pal: string;
  value: React.ReactNode;
  label: React.ReactNode;
  sub?: React.ReactNode;
};
const KPI_LAYOUT = { four: "nb-kpis-4", six: "nb-kpis-6", wide: "nb-effort-kpis" } as const;

/**
 * Figures in coloured tiles: the icon beside, the number, what it counts and an optional line under it. Every
 * figure row on the site is drawn here. `four` keeps four in a row or two and two; `wide` gives each tile room for
 * a long number.
 */
export function Kpis({ items, layout }: { items: KpiItem[]; layout?: keyof typeof KPI_LAYOUT }) {
  return (
    <div className={`nb-grid nb-kpis${layout ? ` ${KPI_LAYOUT[layout]}` : ""}`}>
      {items.map((k, i) => (
        <div key={i} className="nb-kpi" style={pillVars(k.pal)}>
          <Icon name={k.icon} size={30} tone={k.pal} />
          <b>{k.value}</b>
          <span>{k.label}</span>
          {k.sub != null && <span className="nb-muted nb-small">{k.sub}</span>}
        </div>
      ))}
    </div>
  );
}

/**
 * The head of a page, in its own card: the page's one heading, an intro line, and on the far side a picture (hidden
 * on a phone) or something else (a count, a level). Whatever else the head holds follows inside the card. Every
 * page starts with it, so a page's title and intro look the same everywhere. `level` 2 is for a page shown inside
 * another page, under that page's own heading.
 */
export function PageHead({
  title,
  intro,
  icon,
  side,
  level = 1,
  className,
  headId,
  row = "nb-spread nb-page-head-row",
  children,
}: {
  title: React.ReactNode;
  intro?: React.ReactNode;
  icon?: { name: string; tone: string };
  side?: React.ReactNode;
  level?: 1 | 2;
  className?: string;
  headId?: string;
  /** The layout of the title beside its far side, for a head whose far side is wide (a picker and a button). */
  row?: string;
  children?: React.ReactNode;
}) {
  const head =
    level === 1 ? (
      <h1 className="nb-h1" id={headId}>
        {title}
      </h1>
    ) : (
      <h2 className="nb-h2" id={headId}>
        {title}
      </h2>
    );
  const text = (
    <>
      {head}
      {intro != null && <p className="nb-sub">{intro}</p>}
    </>
  );
  const far =
    side ??
    (icon && (
      <span className="nb-hide-phone nb-flex">
        <Icon name={icon.name} size={64} tone={icon.tone} />
      </span>
    ));
  return (
    <section className={`nb-card nb-anim-rise${className ? ` ${className}` : ""}`}>
      {far ? (
        <div className={row}>
          <div className="nb-page-head-text">{text}</div>
          {far}
        </div>
      ) : (
        text
      )}
      {children}
    </section>
  );
}

/**
 * A button that prints the page (reports, a certificate, a worksheet). `main` makes it the page's main green button;
 * `onPrint` runs first (to count the use).
 */
export function PrintButton({
  label,
  icon,
  main,
  onPrint,
}: {
  label: string;
  icon: string;
  main?: boolean;
  onPrint?: () => void;
}) {
  return (
    <button
      type="button"
      className={`nb-btn ${main ? "nb-btn-ok" : "nb-btn-soft"} nb-w-auto`}
      onClick={() => {
        onPrint?.();
        window.print();
      }}
    >
      <Icon name={icon} size={22} colours={main ? { fill: "color.surface", line: "color.surface" } : undefined} />{" "}
      {label}
    </button>
  );
}
