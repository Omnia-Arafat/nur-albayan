/** The first language in an Accept-Language header (by weight) that the site has, matched on its main part. */
export function fromBrowser(header: string, locales: { code: string }[]) {
  const asked = header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const q = Number(
        params
          .find((p) => p.trim().startsWith("q="))
          ?.trim()
          .slice(2) ?? 1,
      );
      return { lang: tag.toLowerCase().split("-")[0], q: Number.isFinite(q) ? q : 0 };
    })
    .filter((x) => x.lang && x.q > 0)
    .sort((a, b) => b.q - a.q);
  for (const a of asked) {
    const hit = locales.find((l) => l.code.toLowerCase() === a.lang);
    if (hit) return hit.code;
  }
  return undefined;
}
