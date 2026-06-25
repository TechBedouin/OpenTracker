"use client";

import { useEffect, useLayoutEffect } from "react";
import { useTheme } from "next-themes";

import {
  type ThemeTokens,
  tokensToCssVariables,
  FONT_WEB_LINKS,
  resolveModeClass,
} from "@/lib/settings/theme";
import { Motion } from "@prisma/client";
import type { Font } from "@prisma/client";

interface ThemeApplierProps {
  initial: ThemeTokens;
}

const STYLE_ID = "ott-motion-rules";
const FONT_LINK_ID = "ott-font-link";

function applyTokens(tokens: ThemeTokens): void {
  if (typeof window === "undefined") return;
  const root = document.documentElement;
  const vars = tokensToCssVariables(tokens);
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
  root.dataset.density = tokens.density.toLowerCase();
  root.dataset.motion = tokens.motion.toLowerCase();
  applyMotionRules(tokens.motion);
  applyFontLink(tokens.font);
}

function applyMotionRules(motion: Motion): void {
  let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (motion === Motion.FULL) {
    if (style) style.remove();
    return;
  }
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  if (motion === Motion.OFF) {
    style.textContent =
      "[data-motion='off'] *," +
      "[data-motion='off'] *::before," +
      "[data-motion='off'] *::after { animation-duration: 0.001ms !important; animation-iteration-count: 1 !important; transition-duration: 0.001ms !important; scroll-behavior: auto !important; }";
  } else {
    style.textContent =
      "[data-motion='reduced'] *," +
      "[data-motion='reduced'] *::before," +
      "[data-motion='reduced'] *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }";
  }
}

function applyFontLink(font: Font): void {
  const href = FONT_WEB_LINKS[font];
  let link = document.getElementById(FONT_LINK_ID) as HTMLLinkElement | null;
  if (!href) {
    if (link) link.remove();
    return;
  }
  if (!link) {
    link = document.createElement("link");
    link.id = FONT_LINK_ID;
    link.rel = "stylesheet";
    document.head.appendChild(link);
  }
  link.href = href;
}

export function ThemeApplier({ initial }: ThemeApplierProps) {
  const { setTheme } = useTheme();

  useLayoutEffect(() => {
    applyTokens(initial);
  }, [initial]);

  useEffect(() => {
    setTheme(resolveModeClass(initial.mode));
  }, [initial.mode, setTheme]);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<ThemeTokens>).detail;
      if (detail) {
        applyTokens(detail);
        setTheme(resolveModeClass(detail.mode));
      }
    };
    window.addEventListener("ott:theme-change", handler as EventListener);
    return () =>
      window.removeEventListener("ott:theme-change", handler as EventListener);
  }, [setTheme]);

  return null;
}

export function dispatchThemeChange(tokens: ThemeTokens): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("ott:theme-change", { detail: tokens }));
}
