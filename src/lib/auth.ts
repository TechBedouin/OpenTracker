import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Apple from "next-auth/providers/apple";
import bcrypt from "bcryptjs";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { authConfig } from "@/lib/auth-config";
import { verifyTwoFactorToken, consumeBackupCode } from "@/lib/two-factor";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

const twoFactorSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  code: z.string().min(6).max(8),
});

export const { auth, signIn, signOut, handlers } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        code: { label: "2FA code", type: "text" },
      },
      async authorize(credentials) {
        const hasCode = typeof credentials?.code === "string" && credentials.code.length > 0;

        if (hasCode) {
          const parsed = twoFactorSchema.safeParse(credentials);
          if (!parsed.success) return null;
          const { email, password, code } = parsed.data;
          const user = await prisma.user.findUnique({ where: { email } });
          if (!user?.hashedPassword) return null;
          const valid = await bcrypt.compare(password, user.hashedPassword);
          if (!valid) return null;
          if (!user.twoFactorEnabled || !user.twoFactorSecret) {
            return null;
          }
          const isTotp = await verifyTwoFactorToken(user.twoFactorSecret, code);
          if (!isTotp) {
            const backupMatch = await consumeBackupCode(user.id, code);
            if (!backupMatch) return null;
          }
          return {
            id: user.id,
            email: user.email,
            name: user.name,
            image: user.image,
            twoFactorEnabled: user.twoFactorEnabled,
            timezone: user.timezone,
            locale: user.locale,
            currency: user.currency,
            handle: user.handle,
          };
        }

        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user?.hashedPassword) return null;
        const valid = await bcrypt.compare(password, user.hashedPassword);
        if (!valid) return null;
        if (user.twoFactorEnabled) {
          return null;
        }
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          twoFactorEnabled: user.twoFactorEnabled,
          timezone: user.timezone,
          locale: user.locale,
          currency: user.currency,
          handle: user.handle,
        };
      },
    }),
    Google({
      clientId: env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: env.GOOGLE_CLIENT_SECRET ?? "",
      allowDangerousEmailAccountLinking: true,
    }),
    Apple({
      clientId: env.APPLE_CLIENT_ID ?? "",
      clientSecret: env.APPLE_CLIENT_SECRET ?? "",
      allowDangerousEmailAccountLinking: true,
    }),
  ],
});
