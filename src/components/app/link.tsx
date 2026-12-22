import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * The site's link. Next's own link asks the server about its page as soon as it shows on the screen, tapped or not:
 * most of the site's requests were these (31 for one opening of the games page), and they brought little, since every
 * page here is made when it is asked for. This one asks only when it is followed.
 */
export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
