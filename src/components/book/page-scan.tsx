"use client";

import { track } from "@/components/app/usage";
import { useState } from "react";

import { announce } from "@/components/app/announce";
import { useT } from "@/components/app/app-data";
import { pageScan } from "@/modules/book/page-image";

import { Dialog } from "./dialog";
import { Icon } from "./icon";
import { pillVars } from "./word";

const ZOOMS = [1, 1.5, 2, 3];

/**
 * "The page in the book": a tile that opens the printed page's picture in a window, to set beside the cards. The
 * picture can be made larger and moved around, or opened on its own (where a phone pinches it larger). The words
 * of the page are already on the page as text; the picture is for comparing with the paper book.
 */
export function PageScanTile({ page }: { page: number }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  if (!pageScan(page)) return null;
  return (
    <>
      <button
        type="button"
        className="nb-cards-tile nb-cards-tile-scan nb-tr-press"
        style={pillVars("lavender")}
        aria-haspopup="dialog"
        onClick={() => {
          track("scans");
          setOpen(true);
        }}
      >
        <span className="nb-cards-tile-icon">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pageScan(page, true)!} alt="" className="nb-scan-thumb" />
        </span>
        <span className="nb-cards-tile-text">
          <b>{t("scan.open")}</b>
          <small>{t("scan.hint")}</small>
        </span>
        <span className="nb-cards-tile-go" aria-hidden="true">
          <Icon name="forward" size={24} tone="lavender" />
        </span>
      </button>
      {open && <PageScanDialog page={page} onClose={() => setOpen(false)} />}
    </>
  );
}

function PageScanDialog({ page, onClose }: { page: number; onClose: () => void }) {
  const t = useT();
  const [zoom, setZoom] = useState(0);
  const src = pageScan(page)!;
  const percent = (z: number) => t("scan.zoom", { n: t.num(Math.round(ZOOMS[z] * 100)) });
  const go = (z: number) => {
    setZoom(z);
    announce(percent(z));
  };
  return (
    <Dialog
      large
      title={t("scan.title", { page: t.num(page) })}
      icon="book"
      onClose={onClose}
      actions={
        <button type="button" className="nb-btn nb-btn-ok" onClick={onClose}>
          {t("scan.close")}
        </button>
      }
    >
      <div className="nb-row nb-center nb-wrap" role="group" aria-label={t("scan.zoomLabel")}>
        <button type="button" className="nb-btn nb-btn-soft" disabled={zoom === 0} onClick={() => go(zoom - 1)}>
          {t("scan.zoomOut")}
        </button>
        <b className="nb-scan-zoom" aria-hidden="true">
          {percent(zoom)}
        </b>
        <button
          type="button"
          className="nb-btn nb-btn-soft"
          disabled={zoom === ZOOMS.length - 1}
          onClick={() => go(zoom + 1)}
        >
          {t("scan.zoomIn")}
        </button>
        <a className="nb-btn nb-btn-quiet" href={src} target="_blank" rel="noreferrer">
          {t("scan.newTab")}
        </a>
      </div>
      {/* Larger than the window, the picture scrolls inside it (the arrow keys move it once it has focus). */}
      <div className="nb-scan-view" tabIndex={0} role="region" aria-label={t("scan.view")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={t("scan.alt", { page: t.num(page) })} style={{ width: `${ZOOMS[zoom] * 100}%` }} />
      </div>
    </Dialog>
  );
}
