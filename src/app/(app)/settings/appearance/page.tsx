import type { Metadata } from "next";

import {
  getThemePreference,
  themeTokensForCurrentUser,
} from "@/lib/queries/settings";
import { ThemeSelector } from "@/components/settings/theme-selector";
import { ThemeApplier } from "@/components/settings/theme-applier";

export const metadata: Metadata = {
  title: "Appearance — OpenTracker Settings",
  description: "Theme, accent color, density, font, and motion preferences.",
};

export default async function SettingsAppearancePage() {
  const pref = await getThemePreference();
  const tokens = themeTokensForCurrentUser(pref);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Appearance</h1>
        <p className="text-sm text-muted-foreground">
          Make OpenTracker look like your terminal. Changes apply instantly and
          save automatically.
        </p>
      </header>

      <ThemeApplier initial={tokens} />
      <ThemeSelector initial={tokens} />
    </div>
  );
}
