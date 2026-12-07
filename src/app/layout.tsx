import type { ReactNode } from 'react';
import './globals.css';

/**
 * Pass-through root layout. `<html>` is rendered by `[locale]/layout.tsx`
 * (localized `lang`) and by `studio/layout.tsx`.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
