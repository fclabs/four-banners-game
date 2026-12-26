// The player's theme choice (no React). No function here throws.

/** `system` follows `prefers-color-scheme`. */
export type ThemeChoice = 'light' | 'dark' | 'system';

/** The `localStorage` key of the theme, independent of the game slot (BR-604). */
export const THEME_KEY = 'four-banners:theme';

export const THEME_CHOICES: readonly ThemeChoice[] = ['light', 'dark', 'system'];

// A choice that could not be stored: it holds until a full reload.
let unsaved: ThemeChoice | null = null;

/** The current choice; `system` when storage is missing, throws or holds another value. */
export function readTheme(storage: Pick<Storage, 'getItem'> | null): ThemeChoice {
  if (unsaved !== null) return unsaved;
  try {
    const raw: unknown = storage?.getItem(THEME_KEY);
    return THEME_CHOICES.find((choice) => choice === raw) ?? 'system';
  } catch {
    return 'system';
  }
}

/** Stores `choice`; `false` when it could only be kept in memory. */
export function writeTheme(storage: Pick<Storage, 'setItem'> | null, choice: ThemeChoice): boolean {
  try {
    if (storage !== null) {
      storage.setItem(THEME_KEY, choice);
      unsaved = null;
      return true;
    }
  } catch {
    // Kept in memory below.
  }
  unsaved = choice;
  return false;
}

/** `data-theme` is set on `root` for `light` and `dark`, and absent for `system`. */
export function applyTheme(root: Element, choice: ThemeChoice): void {
  if (choice === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', choice);
}

/** Inline script of the layout: applies a stored `light` or `dark` before first paint. */
export const THEME_SCRIPT = `try{var t=window.localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t)}}catch(e){}`;
