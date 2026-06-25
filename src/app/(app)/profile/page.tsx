import type { Metadata } from "next";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ProfileFormCard } from "@/components/app/profile-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChangePasswordCard } from "@/components/app/change-password-card";

export const metadata: Metadata = {
  title: "Profile — OpenTracker",
  description: "Your OpenTracker profile.",
};

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      name: true,
      email: true,
      handle: true,
      bio: true,
      timezone: true,
      locale: true,
      currency: true,
      image: true,
      emailVerified: true,
      hashedPassword: true,
    },
  });
  if (!user) {
    return null;
  }

  const initial = {
    name: user.name ?? "",
    email: user.email,
    handle: user.handle ?? "",
    bio: user.bio ?? "",
    timezone: user.timezone,
    locale: user.locale,
    currency: user.currency,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-sm text-muted-foreground">
          Update your display details, timezone, and password.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>
            Your email is{" "}
            <span className="font-medium text-foreground">{user.email}</span>.
            {!user.emailVerified ? " (Not yet verified.)" : ""}
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Email changes are coming in a future release alongside verified-change
          cooldown flows.
        </CardContent>
      </Card>

      <ProfileFormCard initial={initial} />

      {user.hashedPassword ? <ChangePasswordCard /> : null}
    </div>
  );
}
