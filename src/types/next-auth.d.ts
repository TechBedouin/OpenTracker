import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      twoFactorEnabled?: boolean;
      timezone?: string;
      locale?: string;
      currency?: string;
      handle?: string | null;
    } & DefaultSession["user"];
  }

  interface User {
    twoFactorEnabled?: boolean;
    timezone?: string;
    locale?: string;
    currency?: string;
    handle?: string | null;
  }
}

export {};
