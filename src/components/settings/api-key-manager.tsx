"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { formatDistanceToNow } from "date-fns";
import {
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  createApiKeySchema,
  type CreateApiKeyValues,
} from "@/lib/validators/settings";
import type { SanitizedApiKey } from "@/lib/queries/settings";

interface ApiKeyManagerProps {
  initial: SanitizedApiKey[];
}

const AI_PROVIDERS: Array<{ value: string; label: string }> = [
  { value: "openai", label: "OpenAI" },
  { value: "anthropic", label: "Anthropic" },
  { value: "openrouter", label: "OpenRouter" },
  { value: "gemini", label: "Google Gemini" },
  { value: "groq", label: "Groq" },
  { value: "mistral", label: "Mistral" },
  { value: "perplexity", label: "Perplexity" },
  { value: "together", label: "Together AI" },
  { value: "fireworks", label: "Fireworks AI" },
  { value: "deepseek", label: "DeepSeek" },
  { value: "xai", label: "xAI" },
  { value: "ollama", label: "Ollama (local)" },
];

const BROKER_PROVIDERS: Array<{ value: string; label: string }> = [
  { value: "oanda", label: "OANDA" },
  { value: "ibkr", label: "Interactive Brokers" },
  { value: "tradovate", label: "Tradovate" },
  { value: "ctrader", label: "cTrader" },
];

const PROVIDER_LABELS = new Map(
  [...AI_PROVIDERS, ...BROKER_PROVIDERS].map((p) => [p.value, p.label]),
);

export function ApiKeyManager({ initial }: ApiKeyManagerProps) {
  const [keys, setKeys] = useState<SanitizedApiKey[]>(initial);
  const [isPending, startTransition] = useTransition();
  const [addOpen, setAddOpen] = useState(false);
  const [showKey, setShowKey] = useState(false);

  const form = useForm<CreateApiKeyValues>({
    resolver: zodResolver(createApiKeySchema),
    defaultValues: { provider: "openai", label: "", key: "" },
  });

  const onAdd = form.handleSubmit((values) => {
    startTransition(async () => {
      const response = await fetch("/api/settings/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? "Could not save API key.");
        return;
      }
      const data = (await response.json()) as { key: SanitizedApiKey };
      setKeys((prev) => [data.key, ...prev]);
      toast.success("API key added and encrypted.");
      setAddOpen(false);
      form.reset({ provider: "openai", label: "", key: "" });
      setShowKey(false);
    });
  });

  const revoke = (id: string) => {
    startTransition(async () => {
      const response = await fetch("/api/settings/api-keys", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? "Could not revoke key.");
        return;
      }
      setKeys((prev) => prev.filter((k) => k.id !== id));
      toast.success("API key revoked.");
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div className="space-y-1.5">
            <CardTitle>Your keys</CardTitle>
            <CardDescription>
              Keys are AES-256 encrypted at rest and never sent to the client after storage.
            </CardDescription>
          </div>
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4" aria-hidden />
                Add key
              </Button>
            </DialogTrigger>
            <DialogContent size="sm">
              <DialogHeader>
                <DialogTitle>Add API key</DialogTitle>
                <DialogDescription>
                  Bring your own key. We store it encrypted and use it server-side only.
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={onAdd} className="space-y-4" noValidate>
                  <FormField
                    control={form.control}
                    name="provider"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Provider</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select provider" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectGroup>
                              <SelectLabel>AI providers</SelectLabel>
                              {AI_PROVIDERS.map((p) => (
                                <SelectItem key={p.value} value={p.value}>
                                  {p.label}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                            <SelectGroup>
                              <SelectLabel>Brokers</SelectLabel>
                              {BROKER_PROVIDERS.map((p) => (
                                <SelectItem key={p.value} value={p.value}>
                                  {p.label}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="label"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Label</FormLabel>
                        <FormControl>
                          <Input placeholder="Personal OpenAI key" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="key"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Secret key</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input
                              type={showKey ? "text" : "password"}
                              autoComplete="off"
                              spellCheck={false}
                              className="pr-10 font-mono"
                              {...field}
                            />
                            <button
                              type="button"
                              onClick={() => setShowKey((v) => !v)}
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                              aria-label={showKey ? "Hide key" : "Show key"}
                            >
                              {showKey ? (
                                <EyeOff className="h-4 w-4" aria-hidden />
                              ) : (
                                <Eye className="h-4 w-4" aria-hidden />
                              )}
                            </button>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setAddOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={isPending}>
                      {isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                          Saving…
                        </>
                      ) : (
                        "Save key"
                      )}
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          {keys.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-white/[0.08] p-8 text-center">
              <KeyRound className="h-6 w-6 text-muted-foreground" aria-hidden />
              <p className="text-sm font-medium text-foreground">No API keys yet</p>
              <p className="max-w-sm text-xs text-muted-foreground">
                Add an OpenAI, Anthropic, or broker key to power AI Coach and broker sync with your own credentials.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-lg border border-white/[0.06]">
              {keys.map((key) => (
                <li key={key.id} className="flex items-center gap-3 p-3 sm:p-4">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary">
                    <KeyRound className="h-4 w-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" size="sm">
                        {PROVIDER_LABELS.get(key.provider) ?? key.provider}
                      </Badge>
                      <p className="truncate text-sm font-medium text-foreground">{key.label}</p>
                    </div>
                    <p className="truncate font-mono text-xs text-muted-foreground">
                      {key.preview}
                      {" · used "}
                      {key.lastUsedAt
                        ? formatDistanceToNow(new Date(key.lastUsedAt), { addSuffix: true })
                        : "never"}
                    </p>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={isPending}
                        aria-label="Revoke API key"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="max-w-sm">
                      <AlertDialogHeader>
                        <AlertDialogTitle>Revoke this API key?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Services using this key will stop working immediately. This cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          onClick={() => revoke(key.id)}
                        >
                          Revoke
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            Encrypted with AES-256-GCM. Decrypted server-side only when a feature needs it.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
