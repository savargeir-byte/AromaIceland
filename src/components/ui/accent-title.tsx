import { Fragment, type CSSProperties } from 'react';

/**
 * Editorial headline: the last word(s) are set in italic with a pale purple
 * accent. The text content is unchanged (screen readers and tests read the
 * plain headline).
 */
export function accentSplit(text: string): { lead: string[]; accent: string[] } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return { lead: words, accent: [] };
  const n = words.length >= 4 ? 2 : 1;
  return { lead: words.slice(0, -n), accent: words.slice(-n) };
}

export function AccentTitle({ text }: { text: string }) {
  const { lead, accent } = accentSplit(text);
  if (accent.length === 0) return <>{text}</>;
  return (
    <>
      {lead.join(' ')} <span className="display-accent">{accent.join(' ')}</span>
    </>
  );
}

/**
 * Word-by-word reveal for the hero headline. Each word sits in a clipping mask
 * and rises in turn (CSS only; see `.hero-word` in globals.css).
 */
export function RevealWords({ text }: { text: string }) {
  const { lead, accent } = accentSplit(text);
  const words = [...lead.map((w) => ({ w, a: false })), ...accent.map((w) => ({ w, a: true }))];
  return (
    <>
      {words.map(({ w, a }, i) => (
        <Fragment key={i}>
          {i > 0 ? ' ' : null}
          <span className="hero-word-mask">
            <span className={a ? 'hero-word display-accent' : 'hero-word'} style={{ '--i': i } as CSSProperties}>
              {w}
            </span>
          </span>
        </Fragment>
      ))}
    </>
  );
}
