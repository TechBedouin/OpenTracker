import type { Metadata } from "next";

import { getApiKeys } from "@/lib/queries/settings";
import { ApiKeyManager } from "@/components/settings/api-key-manager";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "API Keys — OpenTracker Settings",
  description: "Bring your own AI provider and broker keys, encrypted at rest.",
};

export default async function SettingsApiKeysPage() {
  const keys = await getApiKeys();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">API Keys</h1>
        <p className="text-sm text-muted-foreground">
          Bring your own keys. They&apos;re encrypted with AES-256-GCM at rest
          and decrypted server-side only when a feature needs them — never sent
          back to the client.
        </p>
      </header>

      <ApiKeyManager initial={keys} />

      <Card>
        <CardHeader>
          <CardTitle>How your keys are used</CardTitle>
          <CardDescription>
            Keys power features like AI Coach and broker sync. They never leave
            your account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Add an OpenAI, Anthropic, or other AI provider key to run AI Coach
            with your own usage and quotas.
          </p>
          <p>
            Broker keys enable automatic trade and balance sync. Revoke any key
            instantly — services using it stop right away.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
