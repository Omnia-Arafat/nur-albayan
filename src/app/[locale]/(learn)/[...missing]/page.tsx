import { notFound } from "next/navigation";

/** Any address the site does not have (a typo, an old link such as /login): the site's own "not found" page. */
export default function Missing() {
  notFound();
}
