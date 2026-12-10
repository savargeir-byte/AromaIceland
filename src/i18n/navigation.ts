import { createElement, type ComponentProps } from 'react';
import { createNavigation } from 'next-intl/navigation';
import { routing } from './routing';

const navigation = createNavigation(routing);

export const { redirect, usePathname, useRouter, getPathname } = navigation;

/**
 * next-intl's Link with viewport prefetching OFF unless a link asks for it: every page view
 * prefetched ~15 header/footer routes, each an RSC request through the Next.js server, which
 * pushed Workers Free (10 ms CPU) into error 1102 (P0 2026-12-10). A click still fetches the
 * route once, as a normal client-side navigation.
 */
export function Link({ prefetch = false, ...props }: ComponentProps<typeof navigation.Link>) {
  return createElement(navigation.Link, { prefetch, ...props });
}
