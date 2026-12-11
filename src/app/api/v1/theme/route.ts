import { cachedTheme } from "@/modules/site/cached";

/** The default theme as a stylesheet: tokens, fonts, teaching roles and the motion system. */
export async function GET() {
  const { css } = await cachedTheme();
  return new Response(css, {
    headers: { "content-type": "text/css; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}
