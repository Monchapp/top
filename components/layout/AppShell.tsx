import { getUser, isDevMode, DEMO_RESTAURANT_ID } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import Sidebar from "./Sidebar";

export default async function AppShell({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login");

  let restaurants: { id: string; name: string; slug: string }[] = [];

  if (isDevMode()) {
    restaurants = [
      { id: "dev-restaurant-001", name: "Restaurante Demo", slug: "restaurante-demo" },
    ];
  } else {
    try {
      const { prisma } = await import("@/lib/db/prisma");

      if (user.isDemo) {
        // Demo user: show the configured demo restaurant
        const demoRest = await prisma.restaurant.findUnique({
          where: { id: DEMO_RESTAURANT_ID },
          select: { id: true, name: true, slug: true },
        });
        if (demoRest) restaurants = [demoRest];
      } else {
        restaurants = await prisma.restaurant.findMany({
          where: { ownerId: user.id, isActive: true },
          select: { id: true, name: true, slug: true },
          orderBy: { createdAt: "desc" },
        });
      }
    } catch {
      // DB not available — show empty state
    }
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar
        userName={user.name || user.email}
        restaurants={restaurants}
      />
      <main className="flex-1 min-w-0">{children}</main>
    </div>
  );
}
