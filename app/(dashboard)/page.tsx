import { requireUser, isDevMode, DEMO_RESTAURANT_ID } from "@/lib/auth/session";
import Link from "next/link";

export default async function DashboardPage() {
  const user = await requireUser();

  let restaurants: { id: string; name: string; slug: string; onboardingCompleted: boolean; _count: { categories: number; tables: number; generatedWorkflows: number } }[] = [];

  if (isDevMode()) {
    restaurants = [
      {
        id: "dev-restaurant-001",
        name: "Restaurante Demo",
        slug: "restaurante-demo",
        onboardingCompleted: true,
        _count: { categories: 3, tables: 5, generatedWorkflows: 1 },
      },
    ];
  } else {
    try {
      const { prisma } = await import("@/lib/db/prisma");

      if (user.isDemo) {
        // Demo user: show the configured demo restaurant
        const demoRest = await prisma.restaurant.findUnique({
          where: { id: DEMO_RESTAURANT_ID },
          include: {
            _count: { select: { categories: true, tables: true, generatedWorkflows: true } },
          },
        });
        if (demoRest) restaurants = [demoRest];
      } else {
        restaurants = await prisma.restaurant.findMany({
          where: { ownerId: user.id, isActive: true },
          include: {
            _count: {
              select: {
                categories: true,
                tables: true,
                generatedWorkflows: true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
        });
      }
    } catch {
      // DB not available
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-gray-400 text-sm mt-1">
            Bienvenido, {user.name || user.email}
          </p>
        </div>
        <Link
          href="/restaurant/new"
          className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium transition-colors"
        >
          + Nuevo restaurante
        </Link>
      </div>

      {restaurants.length === 0 ? (
        <div className="text-center py-16 space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-gray-900 border border-gray-800 flex items-center justify-center mx-auto">
            <svg className="w-8 h-8 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <h2 className="text-lg font-medium text-white">Sin restaurantes aun</h2>
          <p className="text-gray-500 text-sm max-w-md mx-auto">
            Crea tu primer restaurante para empezar a gestionar tu menu, mesas y configurar tu agente WhatsApp.
          </p>
          <Link
            href="/restaurant/new"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium transition-colors"
          >
            Crear restaurante
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {restaurants.map((r) => (
            <Link
              key={r.id}
              href={`/restaurant/${r.id}`}
              className="p-5 rounded-xl bg-gray-900 border border-gray-800 hover:border-gray-700 transition-colors group"
            >
              <h3 className="text-base font-semibold text-white group-hover:text-orange-400 transition-colors">
                {r.name}
              </h3>
              <p className="text-xs text-gray-500 mt-1">{r.slug}</p>
              <div className="flex gap-4 mt-4 text-xs text-gray-400">
                <span>{r._count.categories} categorias</span>
                <span>{r._count.tables} mesas</span>
                <span>{r._count.generatedWorkflows} workflows</span>
              </div>
              {!r.onboardingCompleted && (
                <span className="inline-block mt-3 px-2 py-0.5 rounded text-[10px] font-medium bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
                  Onboarding pendiente
                </span>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
