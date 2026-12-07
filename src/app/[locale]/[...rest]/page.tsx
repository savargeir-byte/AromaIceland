import { notFound } from 'next/navigation';

/** Catch every unknown path below a locale so the localized 404 page (with layout) is shown. */
export default function CatchAll() {
  notFound();
}
