/** Workspace icon: the Aroma "A" on a Midnight Steel glow (no external assets). */
export function StudioIcon() {
  return (
    <svg viewBox="0 0 32 32" width="100%" height="100%" aria-hidden="true">
      <defs>
        <radialGradient id="aroma-glow" cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="50%" stopColor="#1F3A5F" />
          <stop offset="100%" stopColor="#10263F" />
        </radialGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#aroma-glow)" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" fill="none" stroke="rgba(170,180,195,0.35)" />
      <path d="M16 7.5 L23.5 24.5 H20.2 L18.6 20.6 H13.4 L11.8 24.5 H8.5 Z M14.5 17.8 H17.5 L16 13.9 Z" fill="#F3F7FB" />
    </svg>
  );
}
