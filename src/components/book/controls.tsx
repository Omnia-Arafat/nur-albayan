"use client";

import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/** Segmented pill: one choice of a few, the book's pill with grey dividers. */
export function Seg<T extends string>({
  label,
  options,
  value,
  onChange,
  wide,
  showLabel,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  wide?: boolean;
  /** Shows the label above the choices too (a settings page), not only to screen readers. */
  showLabel?: boolean;
}) {
  const id = useId();
  const seg = (
    <div
      className={`nb-seg${wide ? " nb-seg-wide" : ""}`}
      role="group"
      aria-label={showLabel ? undefined : label}
      aria-labelledby={showLabel ? id : undefined}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="nb-tr-state"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
  if (!showLabel) return seg;
  return (
    <div className="nb-field">
      <span className="nb-label" id={id}>
        {label}
      </span>
      {seg}
    </div>
  );
}

/** On/off switch drawn by the design system (no browser checkbox). */
export function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className="nb-switch nb-tr-state"
      onClick={() => onChange(!checked)}
    >
      <span>{label}</span>
      <span className="track nb-tr-state" aria-hidden="true" />
    </button>
  );
}

/** Dropdown: a button and the book's own list, with arrow keys, Enter and Escape. */
export function Select<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState(0);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value) ?? options[0];

  const button = useRef<HTMLButtonElement>(null);

  // The list lives on the page's top layer (a portal), so no card or scroll box below can cover or clip it.
  const place = useFloating(
    open,
    () => setOpen(false),
    box,
    button,
    list,
    (r) => ({ left: r.left, width: r.width }),
    {
      room: 160,
      tallest: 220,
    },
  );
  useEffect(() => {
    if (open) (list.current?.children[focus] as HTMLElement | undefined)?.focus();
  }, [open, focus]);

  // Closing the list gives the focus back to its button: the list leaves the page, and a screen reader would
  // otherwise be left on nothing.
  const choose = (v: T) => {
    onChange(v);
    setOpen(false);
    button.current?.focus();
  };
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      // Only the list closes, not a window it sits in.
      e.stopPropagation();
      setOpen(false);
      button.current?.focus();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setFocus(Math.max(0, options.indexOf(current)));
        setOpen(true);
      } else setFocus((f) => (f + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
    }
  };

  return (
    <div className="nb-field nb-select-box" ref={box} onKeyDown={keys}>
      <span className="nb-label" id={`${id}-label`}>
        {label}
      </span>
      <button
        type="button"
        ref={button}
        className="nb-select nb-tr-state"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => {
          setFocus(Math.max(0, options.indexOf(current)));
          setOpen(!open);
        }}
      >
        <span id={`${id}-value`}>{current?.label}</span>
        <span className="chev" aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <div
            className="nb-menu nb-menu-float nb-scroll nb-anim-pop"
            role="listbox"
            aria-labelledby={`${id}-label`}
            ref={list}
            style={place}
          >
            {options.map((o) => (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={o.value === value}
                onClick={() => choose(o.value)}
              >
                {o.label}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}

export type DropdownItem = {
  key: string;
  label: string;
  /** A second, quieter line under the label. */
  hint?: string;
  icon?: React.ReactNode;
  /** The item the reader is on now: drawn selected. */
  current?: boolean;
  onSelect: () => void;
};

/**
 * A menu button in the book's look: the trigger is any content (a title and a line under it), the menu a
 * floating card of grouped items with an icon, a label and a hint. Like Select, the menu sits on the page's
 * top layer, follows the trigger and flips up when there is no room below; arrows, Home, End and Escape work.
 */
export function Dropdown({
  label,
  trigger,
  groups,
  className,
  title,
  keyshortcuts,
}: {
  label: string;
  trigger: React.ReactNode;
  /** aria-keyshortcuts for the button, when a shortcut opens the menu. */
  keyshortcuts?: string;
  /** The whole of what the button shows, as a tooltip, when its face may be cut short. */
  title?: string;
  groups: { title?: string; items: DropdownItem[] }[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const items = groups.flatMap((g) => g.items);

  const place = useFloating(
    open,
    () => setOpen(false),
    box,
    button,
    panel,
    (r) => {
      // At least as wide as a menu needs, centred on its button, inside the screen.
      const width = Math.min(Math.max(r.width, 280), window.innerWidth - 16);
      return { width, left: Math.min(Math.max(8, r.left + r.width / 2 - width / 2), window.innerWidth - width - 8) };
    },
    { room: 200, tallest: 420 },
  );
  // Once the menu has its place (and so its height), focus the current item and scroll it into the middle.
  const placed = place.top !== undefined || place.bottom !== undefined;
  useEffect(() => {
    if (!open || !placed) return;
    const all = [...(panel.current?.querySelectorAll<HTMLElement>("[role=menuitemradio]") ?? [])];
    const at = all.find((b) => b.getAttribute("aria-checked") === "true") ?? all[0];
    at?.focus({ preventScroll: true });
    at?.scrollIntoView({ block: "center" });
  }, [open, placed]);

  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      e.stopPropagation();
      setOpen(false);
      button.current?.focus();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    if (!open) return setOpen(true);
    const all = [...(panel.current?.querySelectorAll<HTMLElement>("[role=menuitemradio]") ?? [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? all.length - 1
          : (at + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length;
    all[to]?.focus();
  };

  return (
    <div className={`nb-dropdown${className ? ` ${className}` : ""}`} ref={box} onKeyDown={keys}>
      <button
        type="button"
        ref={button}
        className="nb-dropdown-btn nb-tr-state"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        // The name says what is shown first, then what the menu is for ("Full page, Section"), so the words a
        // sighted user sees and says are in it.
        aria-labelledby={`${id}-face ${id}-label`}
        title={title}
        aria-keyshortcuts={keyshortcuts}
        onClick={() => setOpen(!open)}
      >
        <span hidden id={`${id}-label`}>
          {label}
        </span>
        <span className="nb-dropdown-face" id={`${id}-face`}>
          {trigger}
        </span>
        <span className="chev" aria-hidden="true" />
      </button>
      {open &&
        items.length > 0 &&
        createPortal(
          <div
            id={`${id}-menu`}
            className="nb-dropdown-menu nb-menu-float nb-scroll nb-anim-pop"
            role="menu"
            aria-label={label}
            ref={panel}
            style={place}
            onKeyDown={keys}
          >
            {groups.map((g, gi) =>
              g.items.length ? (
                <div key={gi} role="group" aria-label={g.title} className="nb-dropdown-group">
                  {g.title && (
                    <span className="nb-dropdown-title" aria-hidden="true">
                      {g.title}
                    </span>
                  )}
                  {g.items.map((it) => (
                    <button
                      key={it.key}
                      type="button"
                      role="menuitemradio"
                      aria-checked={!!it.current}
                      className="nb-dropdown-item"
                      onClick={() => {
                        setOpen(false);
                        // Back on the button first, so a choice that moves on (a new page) can still take the focus.
                        button.current?.focus();
                        it.onSelect();
                      }}
                    >
                      {it.icon && <span className="nb-dropdown-icon">{it.icon}</span>}
                      <span className="nb-dropdown-text">
                        <b>{it.label}</b>
                        {it.hint && <small>{it.hint}</small>}
                      </span>
                    </button>
                  ))}
                </div>
              ) : null,
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

/** Number with minus and plus buttons in the book's pill (no browser number input). */
export function Stepper({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  format = String,
  lessLabel,
  moreLabel,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number | null;
  max?: number | null;
  step?: number | null;
  format?: (n: number) => string;
  lessLabel: string;
  moreLabel: string;
}) {
  const by = step || 1;
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
  return (
    <div className="nb-stepper-row">
      <span className="nb-stepper-label">{label}</span>
      <div className="nb-stepper" role="group" aria-label={label}>
        <button
          type="button"
          className="nb-tr-press"
          aria-label={`${lessLabel}: ${label}`}
          disabled={min != null && value <= min}
          onClick={() => onChange(clamp(value - by))}
        >
          <span className="nb-stepper-minus" aria-hidden="true" />
        </button>
        <output aria-live="polite">{format(value)}</output>
        <button
          type="button"
          className="nb-tr-press"
          aria-label={`${moreLabel}: ${label}`}
          disabled={max != null && value >= max}
          onClick={() => onChange(clamp(value + by))}
        >
          <span className="nb-stepper-plus" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/**
 * The search box: filters as each letter is typed, with the book's own clear button in place of the
 * browser's. Matching itself is the caller's (see matchesSearch), so every list searches the same way.
 */
export function SearchField({
  label,
  clearLabel,
  value,
  onChange,
}: {
  label: string;
  clearLabel: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <label className="nb-field nb-search">
      <span className="nb-label">{label}</span>
      <span className="nb-search-box">
        <input
          ref={input}
          className="nb-input"
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && value && onChange("")}
        />
        {value && (
          <button
            type="button"
            className="nb-search-clear nb-tr-press"
            aria-label={clearLabel}
            onClick={() => {
              onChange("");
              input.current?.focus();
            }}
          >
            <span aria-hidden="true" />
          </button>
        )}
      </span>
    </label>
  );
}

export type ComboOption = { value: string; label: string; hint?: string; icon?: React.ReactNode };

/** Letters as typed and as written match: no vowel marks, one form of alif, ya and ta marbuta, any case. */
const plain = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u064B-\u065F\u0670\u0640\u0300-\u036F]/g, "")
    .replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627")
    .replace(/\u0649/g, "\u064A")
    .replace(/\u0629/g, "\u0647")
    .toLowerCase()
    .trim();

/**
 * Tabs that show one part of a page at a time: a tab list with the arrow keys, Home and End (the reading direction
 * decides which arrow goes forward). The panel they show has the id nb-settings-panel and is labelled by its tab.
 */
export function Tabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
  name,
}: {
  label: string;
  tabs: T[];
  value: T;
  onChange: (v: T) => void;
  name: (v: T) => string;
}) {
  const list = useRef<HTMLDivElement>(null);
  const go = (to: number) => {
    const next = tabs[(to + tabs.length) % tabs.length];
    onChange(next);
    list.current?.querySelector<HTMLElement>(`#nb-tab-${next}`)?.focus();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const at = tabs.indexOf(value);
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[e.key];
    if (step) go(at + step);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(tabs.length - 1);
    else return;
    e.preventDefault();
  };
  return (
    <div className="nb-tabs" role="tablist" aria-label={label} ref={list} onKeyDown={onKeyDown}>
      {tabs.map((v) => (
        <button
          key={v}
          type="button"
          role="tab"
          id={`nb-tab-${v}`}
          aria-selected={v === value}
          aria-controls="nb-settings-panel"
          tabIndex={v === value ? 0 : -1}
          className="nb-tr-state"
          onClick={() => onChange(v)}
        >
          {name(v)}
        </button>
      ))}
    </div>
  );
}

/**
 * A combobox in the book's look: a field that shows the chosen option and filters the list as one types (by any
 * part of a name, vowel marks and letter forms aside). The list is grouped (each group may have a title) and may end
 * with `actions`, shown when nothing is typed; `typedAction` may offer one thing to do with what is typed. Arrows move through the list, Enter picks, Escape closes and puts the
 * chosen option back; the chevron opens the whole list. Like Select, the list sits on the page's top layer.
 */
export function Combobox({
  label,
  placeholder,
  value,
  groups,
  actions = [],
  typedAction,
  emptyText,
  leading,
  className,
  onChange,
}: {
  /** The field's spoken name (shown only to screen readers: the placeholder or the value says it on screen). */
  label: string;
  placeholder: string;
  value: string | null;
  groups: { title?: string; options: ComboOption[] }[];
  actions?: ComboOption[];
  /** One thing to do with the typed text (add it as a new name, say), shown after the matches while something is. */
  typedAction?: (typed: string) => ComboOption | null;
  /** Said in the list when nothing matches what is typed. */
  emptyText: string;
  /** Drawn at the field's start (an avatar). */
  leading?: React.ReactNode;
  className?: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  // What is typed; null while nothing is, when the field shows the chosen option.
  const [typed, setTyped] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  const all = groups.flatMap((g) => g.options);
  const chosen = all.find((o) => o.value === value) ?? null;
  const q = plain(typed ?? "");
  const shown = groups
    .map((g) => ({ ...g, options: q ? g.options.filter((o) => plain(o.label).includes(q)) : g.options }))
    .filter((g) => g.options.length);
  // Not offered when what is typed is already one of the names, word for word.
  const exact = q !== "" && all.some((o) => plain(o.label) === q);
  const extra = typed?.trim() && !exact ? typedAction?.(typed.trim()) : null;
  const tail = q ? (extra ? [extra] : []) : actions;
  const flat = [...shown.flatMap((g) => g.options), ...tail];
  const active = flat[Math.min(at, flat.length - 1)];
  const optionId = (o: ComboOption) => `${id}-o-${flat.indexOf(o)}`;

  const close = () => {
    setOpen(false);
    setTyped(null);
  };
  const place = useFloating(
    open,
    close,
    box,
    field,
    list,
    (r) => ({
      left: Math.max(8, Math.min(r.left, window.innerWidth - Math.max(r.width, 260) - 8)),
      width: Math.max(r.width, 260),
    }),
    { room: 200, tallest: 360 },
  );
  // The active option stays in view as the arrows move.
  useEffect(() => {
    if (open && active) document.getElementById(optionId(active))?.scrollIntoView({ block: "nearest" });
  });

  const openAt = (start: number) => {
    setAt(start);
    setOpen(true);
  };
  const pick = (o: ComboOption) => {
    onChange(o.value);
    close();
    input.current?.blur();
  };
  const keys = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return openAt(Math.max(0, chosen ? flat.indexOf(chosen) : 0));
      if (flat.length)
        setAt((n) => (Math.min(n, flat.length - 1) + (e.key === "ArrowDown" ? 1 : -1) + flat.length) % flat.length);
    } else if (e.key === "Home" && open) {
      e.preventDefault();
      setAt(0);
    } else if (e.key === "End" && open) {
      e.preventDefault();
      setAt(flat.length - 1);
    } else if (e.key === "Enter" && open && active) {
      e.preventDefault();
      pick(active);
    } else if (e.key === "Escape" && (open || typed !== null)) {
      // Only the list closes, not a window it sits in.
      e.stopPropagation();
      close();
    }
  };
  const row = (o: ComboOption) => (
    <div
      key={o.value}
      id={optionId(o)}
      role="option"
      aria-selected={o.value === value}
      data-active={o === active ? "" : undefined}
      className="nb-combo-option"
      // The field keeps the focus: a press on an option picks it without blurring the field first.
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => pick(o)}
    >
      {o.icon}
      <span className="nb-combo-text">
        <span>{o.label}</span>
        {o.hint && <span className="nb-combo-hint">{o.hint}</span>}
      </span>
    </div>
  );

  return (
    <div className={`nb-combo${className ? ` ${className}` : ""}`} ref={box}>
      {/* A press anywhere on the field (its avatar too) opens the list, as on the text itself. */}
      <div
        className="nb-combo-field"
        ref={field}
        data-empty={chosen ? undefined : ""}
        onMouseDown={(e) => {
          if (e.target === input.current || (e.target as HTMLElement).closest(".nb-combo-chev")) return;
          e.preventDefault();
          input.current?.focus();
          if (!open) openAt(Math.max(0, chosen ? flat.indexOf(chosen) : 0));
        }}
      >
        {leading}
        <input
          ref={input}
          id={`${id}-input`}
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && active ? optionId(active) : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          value={typed ?? chosen?.label ?? ""}
          onFocus={(e) => e.target.select()}
          onClick={() => !open && openAt(Math.max(0, chosen ? flat.indexOf(chosen) : 0))}
          onChange={(e) => {
            setTyped(e.target.value);
            setAt(0);
            setOpen(true);
          }}
          onKeyDown={keys}
        />
        <button
          type="button"
          tabIndex={-1}
          className="nb-combo-chev"
          aria-label={label}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (open) return close();
            input.current?.focus();
            openAt(Math.max(0, chosen ? flat.indexOf(chosen) : 0));
          }}
        >
          <span className="chev" aria-hidden="true" />
        </button>
      </div>
      {open &&
        createPortal(
          <div
            className="nb-menu nb-menu-float nb-scroll nb-anim-pop nb-combo-list"
            id={`${id}-list`}
            role="listbox"
            aria-label={label}
            ref={list}
            style={place}
          >
            {shown.map((g, gi) => (
              <div
                key={gi}
                role="group"
                aria-labelledby={g.title ? `${id}-g-${gi}` : undefined}
                className="nb-dropdown-group"
              >
                {g.title && (
                  <span className="nb-dropdown-title" id={`${id}-g-${gi}`} role="presentation">
                    {g.title}
                  </span>
                )}
                {g.options.map(row)}
              </div>
            ))}
            {tail.length > 0 && (
              <div role="group" className="nb-dropdown-group">
                {tail.map(row)}
              </div>
            )}
            {flat.length === 0 && (
              <p className="nb-muted nb-combo-empty" role="status">
                {emptyText}
              </p>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

/**
 * A learner's PIN: digits only, up to six, written left to right in a code font. Every PIN box (signing in, adding a
 * learner, a new PIN) is this one, so they look and behave alike. Pass `secret` where it is typed to sign in.
 */
export function PinInput({
  value,
  onChange,
  secret,
  ...rest
}: {
  value: string;
  onChange: (pin: string) => void;
  secret?: boolean;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "className">) {
  return (
    <input
      className="nb-input nb-input-code"
      type={secret ? "password" : "text"}
      inputMode="numeric"
      dir="ltr"
      autoComplete="off"
      maxLength={6}
      {...rest}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
    />
  );
}

/**
 * Where a list opened from a button sits on the page's top layer: under the button, or over it when there is less
 * than `room` below and more above; never taller than `tallest` or the space it has. It follows the button while the
 * page scrolls, and a press outside the button's box and the list closes it. `fit` gives its left edge and width.
 */
function useFloating(
  open: boolean,
  close: () => void,
  box: React.RefObject<HTMLElement | null>,
  button: React.RefObject<HTMLElement | null>,
  list: React.RefObject<HTMLElement | null>,
  fit: (r: DOMRect) => { left: number; width: number },
  { room, tallest }: { room: number; tallest: number },
) {
  const [place, setPlace] = useState<React.CSSProperties>({});
  const shut = useEffectEvent(close);
  const fitTo = useEffectEvent(fit);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      const at = e.target as Node;
      if (!box.current?.contains(at) && !list.current?.contains(at)) shut();
    };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open, box, list]);
  useLayoutEffect(() => {
    if (!open) return;
    const follow = () => {
      const r = button.current?.getBoundingClientRect();
      if (!r) return;
      const gap = 6;
      const below = window.innerHeight - r.bottom - gap;
      const up = below < room && r.top > below;
      setPlace({
        ...fitTo(r),
        maxHeight: Math.min(tallest, (up ? r.top : below) - gap * 2),
        ...(up ? { bottom: window.innerHeight - r.top + gap } : { top: r.bottom + gap }),
      });
    };
    follow();
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
    };
  }, [open, button, room, tallest]);
  return place;
}
