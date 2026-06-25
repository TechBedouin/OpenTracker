import type { Metadata } from "next";

import { getProfile } from "@/lib/queries/settings";
import { ProfileForm } from "@/components/settings/profile-form";

export const metadata: Metadata = {
  title: "Profile — OpenTracker Settings",
  description: "Update your display name, handle, bio, timezone, and avatar.",
};

export default async function SettingsProfilePage() {
  const profile = await getProfile();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-sm text-muted-foreground">
          How you appear across OpenTracker. Your email is{" "}
          <span className="font-medium text-foreground">{profile.email}</span>
          {profile.emailVerified ? " (verified)" : " (not verified yet)"}.
        </p>
      </header>

      <ProfileForm
        initial={{
          name: profile.name,
          handle: profile.handle,
          bio: profile.bio,
          timezone: profile.timezone,
          locale: profile.locale,
          currency: profile.currency,
          email: profile.email,
          image: profile.image,
        }}
      />
    </div>
  );
}
