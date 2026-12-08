/** Workspace icon: the Aroma "A" on a purple glow (no external assets). */
export function StudioIcon() {
  return (
    <svg viewBox="0 0 32 32" width="100%" height="100%" aria-hidden="true">
      <defs>
        <radialGradient id="aroma-glow" cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#C084FC" />
          <stop offset="55%" stopColor="#9333EA" />
          <stop offset="100%" stopColor="#581C87" />
        </radialGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#aroma-glow)" />
      <path d="M16 7.5 L23.5 24.5 H20.2 L18.6 20.6 H13.4 L11.8 24.5 H8.5 Z M14.5 17.8 H17.5 L16 13.9 Z" fill="#F5F3FF" />
    </svg>
  );
}
