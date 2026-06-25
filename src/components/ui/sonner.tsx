"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="system"
      className="toaster group"
      position="top-right"
      offset={16}
      visibleToasts={5}
      duration={4500}
      closeButton
      richColors={false}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-zinc-950/95 group-[.toaster]:backdrop-blur-2xl group-[.toaster]:text-foreground group-[.toaster]:border-white/[0.08] group-[.toaster]:shadow-2xl group-[.toaster]:shadow-black/50 group-[.toaster]:rounded-xl group-[.toaster]:px-4 group-[.toaster]:py-3 group-[.toaster]:gap-3",
          description: "group-[.toast]:text-muted-foreground group-[.toast]:text-xs",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground group-[.toast]:rounded-md",
          cancelButton:
            "group-[.toast]:bg-white/[0.04] group-[.toast]:text-foreground group-[.toast]:rounded-md",
          title: "group-[.toast]:text-sm group-[.toast]:font-semibold",
          icon: "group-[.toast]:text-foreground",
          success: "group-[.toast]:border-success/30",
          error: "group-[.toast]:border-destructive/30",
          warning: "group-[.toast]:border-warning/30",
          info: "group-[.toast]:border-info/30",
          closeButton:
            "group-[.toast]:bg-white/[0.04] group-[.toast]:text-muted-foreground group-[.toast]:border-white/[0.06]",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
