import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  pages: {
    signIn: "/sign-in",
    error: "/sign-in",
  },
  session: { strategy: "jwt" },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user;
      const { nextUrl } = request;
      const path = nextUrl.pathname;

      const PROTECTED_PREFIXES = [
        "/dashboard",
        "/account",
        "/accounts",
        "/profile",
        "/trades",
        "/analytics",
        "/risk",
        "/mind",
        "/charts",
        "/playbook",
        "/coach",
        "/goals",
        "/reports",
        "/settings",
      ];
      const AUTH_PREFIXES = [
        "/sign-in",
        "/sign-up",
        "/forgot-password",
        "/reset-password",
        "/verify-email",
      ];

      const isProtected = PROTECTED_PREFIXES.some(
        (p) => path === p || path.startsWith(`${p}/`),
      );
      const isAuthPage = AUTH_PREFIXES.some(
        (p) => path === p || path.startsWith(`${p}/`),
      );

      if (isProtected && !isLoggedIn) return false;
      if (isAuthPage && isLoggedIn) {
        return Response.redirect(new URL("/dashboard", nextUrl));
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.twoFactorEnabled = (user as { twoFactorEnabled?: boolean }).twoFactorEnabled;
        token.timezone = (user as { timezone?: string }).timezone;
        token.locale = (user as { locale?: string }).locale;
        token.currency = (user as { currency?: string }).currency;
        token.handle = (user as { handle?: string }).handle;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token) {
        session.user.id = token.id as string;
        session.user.twoFactorEnabled = token.twoFactorEnabled as boolean;
        session.user.timezone = token.timezone as string;
        session.user.locale = token.locale as string;
        session.user.currency = token.currency as string;
        session.user.handle = token.handle as string;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
