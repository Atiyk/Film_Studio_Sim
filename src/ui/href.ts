/** The address of a screen. Kept apart from the router so that it can be worked out without a window. */
export const href = (...parts: (string | number)[]) => `#/${parts.map((p) => encodeURIComponent(String(p))).join('/')}`;
