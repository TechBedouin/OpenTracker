import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SettingsSidebar } from "@/components/settings/settings-sidebar";

export default async function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, email: true, image: true },
  });
  if (!user) return null;

  const sidebarUser = {
    name: user.name ?? "",
    email: user.email,
    image: user.image,
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
      <aside className="self-start lg:sticky lg:top-6 lg:w-60 lg:shrink-0">
        <SettingsSidebar user={sidebarUser} />
      </aside>
      <div className="min-w-0 max-w-3xl flex-1 space-y-6">{children}</div>
    </div>
  );
}
