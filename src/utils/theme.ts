import {
  ThemeId,
  AnimationSpeed,
  AnimationIntensity,
  TransitionStyle,
  FontFamily,
  CustomThemePalette,
  AppSettings,
} from '../types/note';

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  isDark: boolean;
  palette: CustomThemePalette;
  bgApp: string;
  bgCard: string;
  bgHover: string;
  bgInput: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  accentText: string;
  accentGlow: string;
  tagBg: string;
  tagText: string;
  diffAdditionBg: string;
  diffAdditionText: string;
  diffDeletionBg: string;
  diffDeletionText: string;
}

function makePreset(palette: CustomThemePalette): ThemeConfig {
  return {
    id: palette.id,
    name: palette.name,
    isDark: palette.isDark,
    palette,
    bgApp: 'bg-[var(--an-bg)]',
    bgCard: 'bg-[var(--an-card)]',
    bgHover: 'hover:bg-[var(--an-hover)]',
    bgInput: 'bg-[var(--an-input)]',
    border: 'border-[var(--an-border)]',
    borderStrong: 'border-[var(--an-border)]',
    textPrimary: 'text-[var(--an-text)]',
    textSecondary: 'text-[var(--an-text-secondary)]',
    textMuted: 'text-[var(--an-text-muted)]',
    accent: 'bg-[var(--an-accent)]',
    accentHover: 'hover:opacity-90',
    accentText: 'text-[var(--an-accent-text)]',
    accentGlow: 'shadow-md',
    tagBg: 'bg-[var(--an-hover)]',
    tagText: 'text-[var(--an-accent-text)]',
    diffAdditionBg: palette.isDark ? 'bg-emerald-950/50' : 'bg-emerald-100/80',
    diffAdditionText: palette.isDark ? 'text-emerald-300' : 'text-emerald-800',
    diffDeletionBg: palette.isDark ? 'bg-rose-950/50' : 'bg-rose-100/80',
    diffDeletionText: palette.isDark ? 'text-rose-300' : 'text-rose-800',
  };
}

export const PRESET_PALETTES: Record<string, CustomThemePalette> = {
  'github-dark': {
    id: 'github-dark',
    name: 'GitHub Dark',
    isDark: true,
    bgApp: '#0d1117',
    bgCard: '#161b22',
    bgInput: '#0d1117',
    bgHover: '#21262d',
    border: '#30363d',
    textPrimary: '#f0f6fc',
    textSecondary: '#8b949e',
    textMuted: '#6e7681',
    accent: '#238636',
    toolbarBg: '#161b22',
    navBg: '#161b22',
    selectionBg: 'rgba(35, 134, 54, 0.35)',
  },
  'github-light': {
    id: 'github-light',
    name: 'GitHub Light',
    isDark: false,
    bgApp: '#f6f8fa',
    bgCard: '#ffffff',
    bgInput: '#f6f8fa',
    bgHover: '#eaeef2',
    border: '#d0d7de',
    textPrimary: '#1f2328',
    textSecondary: '#59636e',
    textMuted: '#818b98',
    accent: '#1f883d',
    toolbarBg: '#ffffff',
    navBg: '#ffffff',
    selectionBg: 'rgba(31, 136, 61, 0.22)',
  },
  'github-dimmed': {
    id: 'github-dimmed',
    name: 'GitHub Dimmed',
    isDark: true,
    bgApp: '#22272e',
    bgCard: '#2d333b',
    bgInput: '#1c2128',
    bgHover: '#373e47',
    border: '#444c56',
    textPrimary: '#adbac7',
    textSecondary: '#768390',
    textMuted: '#636e7b',
    accent: '#316dca',
    toolbarBg: '#2d333b',
    navBg: '#2d333b',
    selectionBg: 'rgba(49, 109, 202, 0.35)',
  },
  'amoled-black': {
    id: 'amoled-black',
    name: 'AMOLED True Black',
    isDark: true,
    bgApp: '#000000',
    bgCard: '#0c0c0d',
    bgInput: '#050505',
    bgHover: '#18181b',
    border: '#27272a',
    textPrimary: '#ffffff',
    textSecondary: '#a1a1aa',
    textMuted: '#71717a',
    accent: '#10b981',
    toolbarBg: '#0c0c0d',
    navBg: '#0c0c0d',
    selectionBg: 'rgba(16, 185, 129, 0.35)',
  },
  'warm-paper': {
    id: 'warm-paper',
    name: 'Warm Editorial Paper',
    isDark: false,
    bgApp: '#f7f3e8',
    bgCard: '#fffef9',
    bgInput: '#f4efe3',
    bgHover: '#ece5d6',
    border: '#e2d9c8',
    textPrimary: '#2b241e',
    textSecondary: '#665b50',
    textMuted: '#8d8173',
    accent: '#b45328',
    toolbarBg: '#fffef9',
    navBg: '#fffef9',
    selectionBg: 'rgba(180, 83, 40, 0.22)',
  },
  'nord-frost': {
    id: 'nord-frost',
    name: 'Nord Frost',
    isDark: true,
    bgApp: '#242933',
    bgCard: '#2e3440',
    bgInput: '#242933',
    bgHover: '#3b4252',
    border: '#434c5e',
    textPrimary: '#eceff4',
    textSecondary: '#d8dee9',
    textMuted: '#9aa5b8',
    accent: '#5e81ac',
    toolbarBg: '#2e3440',
    navBg: '#2e3440',
    selectionBg: 'rgba(94, 129, 172, 0.35)',
  },
  'cyber-emerald': {
    id: 'cyber-emerald',
    name: 'Emerald Studio',
    isDark: true,
    bgApp: '#040d07',
    bgCard: '#09180f',
    bgInput: '#040d07',
    bgHover: '#102c1b',
    border: '#184028',
    textPrimary: '#ecfdf5',
    textSecondary: '#6ee7b7',
    textMuted: '#34d399',
    accent: '#059669',
    toolbarBg: '#09180f',
    navBg: '#09180f',
    selectionBg: 'rgba(16, 185, 129, 0.35)',
  },
  'monokai': {
    id: 'monokai',
    name: 'Monokai Pro',
    isDark: true,
    bgApp: '#1e1f1c',
    bgCard: '#272822',
    bgInput: '#1b1c18',
    bgHover: '#34352d',
    border: '#414339',
    textPrimary: '#f8f8f2',
    textSecondary: '#cfcfc2',
    textMuted: '#8f8b78',
    accent: '#65a30d',
    toolbarBg: '#272822',
    navBg: '#272822',
    selectionBg: 'rgba(163, 230, 53, 0.28)',
  },
  'sunset-slate': {
    id: 'sunset-slate',
    name: 'Sunset Slate',
    isDark: true,
    bgApp: '#0f172a',
    bgCard: '#1e293b',
    bgInput: '#0b1120',
    bgHover: '#334155',
    border: '#334155',
    textPrimary: '#f8fafc',
    textSecondary: '#94a3b8',
    textMuted: '#64748b',
    accent: '#4f46e5',
    toolbarBg: '#1e293b',
    navBg: '#1e293b',
    selectionBg: 'rgba(99, 102, 241, 0.35)',
  },
  'solarized-light': {
    id: 'solarized-light',
    name: 'Solarized Daylight',
    isDark: false,
    bgApp: '#fdf6e3',
    bgCard: '#fffdf6',
    bgInput: '#f5edd6',
    bgHover: '#eee5cb',
    border: '#e3d9be',
    textPrimary: '#073642',
    textSecondary: '#586e75',
    textMuted: '#839496',
    accent: '#0284c7',
    toolbarBg: '#fffdf6',
    navBg: '#fffdf6',
    selectionBg: 'rgba(2, 132, 199, 0.2)',
  },
  'matcha-botanical': {
    id: 'matcha-botanical',
    name: 'Matcha Botanical',
    isDark: false,
    bgApp: '#f2f7f2',
    bgCard: '#ffffff',
    bgInput: '#eaf2ea',
    bgHover: '#e0ebe0',
    border: '#cfe0cf',
    textPrimary: '#142619',
    textSecondary: '#3f5d47',
    textMuted: '#6b8872',
    accent: '#15803d',
    toolbarBg: '#ffffff',
    navBg: '#ffffff',
    selectionBg: 'rgba(21, 128, 61, 0.2)',
  },
  'nordic-snow': {
    id: 'nordic-snow',
    name: 'Nordic Snow',
    isDark: false,
    bgApp: '#eef3f8',
    bgCard: '#ffffff',
    bgInput: '#e5ecf4',
    bgHover: '#dde6f0',
    border: '#cbd5e1',
    textPrimary: '#0f172a',
    textSecondary: '#475569',
    textMuted: '#64748b',
    accent: '#2563eb',
    toolbarBg: '#ffffff',
    navBg: '#ffffff',
    selectionBg: 'rgba(37, 99, 235, 0.2)',
  },
  'lavender-mist': {
    id: 'lavender-mist',
    name: 'Lavender Editorial',
    isDark: false,
    bgApp: '#f6f3fb',
    bgCard: '#ffffff',
    bgInput: '#efeaf8',
    bgHover: '#e7e0f4',
    border: '#d8cef0',
    textPrimary: '#1e1633',
    textSecondary: '#554778',
    textMuted: '#7f71a1',
    accent: '#7c3aed',
    toolbarBg: '#ffffff',
    navBg: '#ffffff',
    selectionBg: 'rgba(124, 58, 237, 0.2)',
  },
  'tokyo-night': {
    id: 'tokyo-night',
    name: 'Tokyo Night',
    isDark: true,
    bgApp: '#1a1b26',
    bgCard: '#24283b',
    bgInput: '#16161e',
    bgHover: '#2f3549',
    border: '#3b4261',
    textPrimary: '#c0caf5',
    textSecondary: '#9aa5ce',
    textMuted: '#565f89',
    accent: '#3d59a1',
    toolbarBg: '#24283b',
    navBg: '#1f2335',
    selectionBg: 'rgba(122, 162, 247, 0.3)',
  },
  'dracula-orchid': {
    id: 'dracula-orchid',
    name: 'Dracula Orchid',
    isDark: true,
    bgApp: '#1b1c24',
    bgCard: '#252734',
    bgInput: '#181920',
    bgHover: '#313445',
    border: '#44475a',
    textPrimary: '#f8f8f2',
    textSecondary: '#bd93f9',
    textMuted: '#8892b0',
    accent: '#9333ea',
    toolbarBg: '#252734',
    navBg: '#252734',
    selectionBg: 'rgba(147, 51, 234, 0.35)',
  },
  'espresso-copper': {
    id: 'espresso-copper',
    name: 'Espresso Copper',
    isDark: true,
    bgApp: '#161210',
    bgCard: '#211b18',
    bgInput: '#120e0c',
    bgHover: '#2e2520',
    border: '#3e322b',
    textPrimary: '#f5ebe0',
    textSecondary: '#c7b29e',
    textMuted: '#8e7a69',
    accent: '#d97706',
    toolbarBg: '#211b18',
    navBg: '#211b18',
    selectionBg: 'rgba(217, 119, 6, 0.32)',
  },
};

export const THEMES: Record<string, ThemeConfig> = Object.fromEntries(
  Object.entries(PRESET_PALETTES).map(([k, v]) => [k, makePreset(v)])
);

export function resolveTheme(
  themeId: ThemeId,
  customThemes: CustomThemePalette[] = [],
  prefersDark = true
): ThemeConfig {
  if (themeId === 'system') {
    return prefersDark ? THEMES['github-dark'] : THEMES['github-light'];
  }
  const custom = customThemes.find((t) => t.id === themeId);
  if (custom) {
    return makePreset(custom);
  }
  return THEMES[themeId] || THEMES['github-dark'];
}

export function applyThemeToDocument(theme: ThemeConfig, settings?: AppSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const p = theme.palette;

  if (theme.isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  root.style.setProperty('--an-bg', p.bgApp);
  root.style.setProperty('--an-card', p.bgCard);
  root.style.setProperty('--an-input', p.bgInput);
  root.style.setProperty('--an-hover', p.bgHover);
  root.style.setProperty('--an-border', p.border);
  root.style.setProperty('--an-text', p.textPrimary);
  root.style.setProperty('--an-text-secondary', p.textSecondary);
  root.style.setProperty('--an-text-muted', p.textMuted);
  root.style.setProperty('--an-accent', p.accent);
  root.style.setProperty('--an-accent-text', p.isDark ? lightenHex(p.accent, 0.22) : p.accent);
  root.style.setProperty('--an-toolbar', p.toolbarBg || p.bgCard);
  root.style.setProperty('--an-nav', p.navBg || p.bgCard);
  root.style.setProperty('--an-selection', p.selectionBg || 'rgba(35,134,54,0.3)');

  if (settings) {
    root.style.setProperty('--an-heading-size', `${settings.headingSizePx}px`);
    root.style.setProperty('--an-paragraph-spacing', `${settings.paragraphSpacingEm}em`);
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', p.bgApp);
  }
}

function lightenHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) + 255 * amount));
  const g = Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) + 255 * amount));
  const b = Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) + 255 * amount));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export const getFontClass = (font: FontFamily): string => {
  switch (font) {
    case 'serif':
      return 'font-serif';
    case 'mono':
      return 'font-mono';
    case 'display':
      return 'font-display';
    case 'sans':
    default:
      return 'font-sans';
  }
};

export const getAnimationTransition = (
  speed: AnimationSpeed,
  enabled = true,
  reducedMotion = false,
  transitionStyle: TransitionStyle = 'spring',
  intensity: AnimationIntensity = 'standard'
) => {
  if (!enabled || reducedMotion || transitionStyle === 'instant') {
    return { duration: 0.01 };
  }

  const intensityScale = intensity === 'subtle' ? 0.78 : intensity === 'expressive' ? 1.08 : 1;
  const baseDur =
    speed === 'ludicrous'
      ? 0.035
      : speed === 'snappy'
      ? 0.065
      : speed === 'smooth'
      ? 0.105
      : 0.15;

  if (transitionStyle === 'ease') {
    return {
      duration: Number((baseDur * intensityScale).toFixed(3)),
      ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
    };
  }

  return {
    type: 'tween' as const,
    duration: Number((baseDur * intensityScale).toFixed(3)),
    ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
  };
};
