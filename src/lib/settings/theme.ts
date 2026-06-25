import {
  ThemeMode,
  Density,
  Font,
  Motion,
  type ThemePreference,
} from "@prisma/client";

export interface ThemeTokens {
  mode: ThemeMode;
  accent: string;
  density: Density;
  font: Font;
  motion: Motion;
  customTokens: Record<string, string>;
}

export const ACCENT_PRESETS: ReadonlyArray<{ name: string; hex: string }> = [
  { name: "Edge Blue", hex: "#3B82F6" },
  { name: "Bloomberg", hex: "#FF9E0B" },
  { name: "Emerald", hex: "#10B981" },
  { name: "Crimson", hex: "#EF4444" },
  { name: "Violet", hex: "#8B5CF6" },
  { name: "Magenta", hex: "#EC4899" },
  { name: "Cyan", hex: "#06B6D4" },
  { name: "Lime", hex: "#84CC16" },
];

export const DEFAULT_THEME: ThemeTokens = {
  mode: ThemeMode.DARK,
  accent: "#3B82F6",
  density: Density.DEFAULT,
  font: Font.INTER,
  motion: Motion.FULL,
  customTokens: {},
};

export const FONT_STACKS: Readonly<Record<Font, string>> = {
  [Font.INTER]:
    '"Inter", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  [Font.IBM_PLEX_SANS]:
    '"IBM Plex Sans", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  [Font.JETBRAINS_MONO]:
    '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
};

export const FONT_WEB_LINKS: Partial<Record<Font, string>> = {
  [Font.IBM_PLEX_SANS]:
    "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&display=swap",
  [Font.JETBRAINS_MONO]:
    "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap",
};

const DENSITY_RADIUS: Readonly<Record<Density, string>> = {
  [Density.COMPACT]: "0.375rem",
  [Density.DEFAULT]: "0.5rem",
  [Density.COMFORTABLE]: "0.75rem",
};

const DENSITY_GAP: Readonly<Record<Density, string>> = {
  [Density.COMPACT]: "0.75rem",
  [Density.DEFAULT]: "1rem",
  [Density.COMFORTABLE]: "1.5rem",
};

export function isValidHex(hex: string): boolean {
  return /^#([0-9a-fA-F]{6})$/.test(hex);
}

export function hexToHsl(hex: string): { h: number; s: number; l: number } | null {
  if (!isValidHex(hex)) return null;
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslString(hex: string): string | null {
  const hsl = hexToHsl(hex);
  if (!hsl) return null;
  return `${hsl.h} ${hsl.s}% ${hsl.l}%`;
}

export function themeTokensFromPreference(
  pref: ThemePreference | null,
): ThemeTokens {
  if (!pref) return DEFAULT_THEME;
  const customTokens =
    pref.customTokens && typeof pref.customTokens === "object"
      ? (pref.customTokens as Record<string, string>)
      : {};
  return {
    mode: pref.mode,
    accent: pref.accent,
    density: pref.density,
    font: pref.font,
    motion: pref.motion,
    customTokens,
  };
}

export interface CssVariableMap {
  [key: string]: string;
}

export function tokensToCssVariables(tokens: ThemeTokens): CssVariableMap {
  const vars: CssVariableMap = {};
  const accentHsl = hslString(tokens.accent);
  if (accentHsl) {
    vars["--primary"] = accentHsl;
    vars["--ring"] = accentHsl;
    vars["--accent"] = accentHsl;
  }
  vars["--radius"] = DENSITY_RADIUS[tokens.density];
  vars["--density-gap"] = DENSITY_GAP[tokens.density];
  vars["--font-sans"] = FONT_STACKS[tokens.font];
  if (tokens.font === Font.JETBRAINS_MONO) {
    vars["--font-mono"] = FONT_STACKS[tokens.font];
  }
  for (const [key, value] of Object.entries(tokens.customTokens)) {
    if (key.startsWith("--") && value.length > 0) {
      vars[key] = value;
    }
  }
  return vars;
}

export function serializeTheme(tokens: ThemeTokens): string {
  return JSON.stringify({
    mode: tokens.mode,
    accent: tokens.accent,
    density: tokens.density,
    font: tokens.font,
    motion: tokens.motion,
    customTokens: tokens.customTokens,
  });
}

export function deserializeTheme(raw: string): ThemeTokens | null {
  try {
    const parsed = JSON.parse(raw) as Partial<ThemeTokens>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      mode: parsed.mode ?? DEFAULT_THEME.mode,
      accent: typeof parsed.accent === "string" ? parsed.accent : DEFAULT_THEME.accent,
      density: parsed.density ?? DEFAULT_THEME.density,
      font: parsed.font ?? DEFAULT_THEME.font,
      motion: parsed.motion ?? DEFAULT_THEME.motion,
      customTokens:
        parsed.customTokens && typeof parsed.customTokens === "object"
          ? (parsed.customTokens as Record<string, string>)
          : {},
    };
  } catch {
    return null;
  }
}

export function resolveModeClass(mode: ThemeMode): "dark" | "light" | "system" {
  if (mode === ThemeMode.DARK) return "dark";
  if (mode === ThemeMode.LIGHT) return "light";
  return "system";
}
