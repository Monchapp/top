import { requireUser, requireRestaurantAccess, isDevMode } from "@/lib/auth/session";
import Link from "next/link";

export default async function RestaurantOverviewPage({
  params,
}: {
  params: Promise<{ restaurantId: string }>;
}) {
  const user = await requireUser();
  const { restaurantId } = await params;
  const restaurant = await requireRestaurantAccess(user.id, restaurantId);

  let categoriesCount = 0;
  let itemsCount = 0;
  let tablesCount = 0;
  let agentConfig: { agentName: string; tone: string } | null = null;
  let paymentsCount = 0;
  let workflowsCount = 0;

  if (!isDevMode()) {
    try {
      const { prisma } = await import("@/lib/db/prisma");
      [categoriesCount, itemsCount, tablesCount, agentConfig, paymentsCount, workflowsCount] =
        await Promise.all([
          prisma.menuCategory.count({ where: { restaurantId } }),
          prisma.menuItem.count({ where: { category: { restaurantId } } }),
          prisma.restaurantTable.count({ where: { restaurantId } }),
          prisma.agentConfig.findUnique({ where: { restaurantId } }),
          prisma.paymentMethod.count({ where: { restaurantId, isActive: true } }),
          prisma.generatedWorkflow.count({ where: { restaurantId } }),
        ]);
    } catch {
      // DB not available
    }
  }

  const stats = [
    { label: "Categorias", value: categoriesCount, href: `/restaurant/${restaurantId}/menu` },
    { label: "Items del menu", value: itemsCount, href: `/restaurant/${restaurantId}/menu` },
    { label: "Mesas", value: tablesCount, href: `/restaurant/${restaurantId}/tables` },
    { label: "Metodos de pago", value: paymentsCount, href: `/restaurant/${restaurantId}/payments` },
    { label: "Workflows", value: workflowsCount, href: `/restaurant/${restaurantId}/workflow` },
  ];

  return (
    <div className="p-6 space-y-6">
      {/* Info */}
      <div className="p-5 rounded-xl bg-gray-900 border border-gray-800 space-y-2">
        <h2 className="text-lg font-semibold text-white">{restaurant.name}</h2>
        {restaurant.phone && <p className="text-sm text-gray-400">Tel: {restaurant.phone}</p>}
        {restaurant.address && <p className="text-sm text-gray-400">Dir: {restaurant.address}</p>}
        <p className="text-sm text-gray-500">Moneda: {restaurant.currency}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="p-4 rounded-xl bg-gray-900 border border-gray-800 hover:border-gray-700 transition-colors text-center"
          >
            <p className="text-2xl font-bold text-white">{s.value}</p>
            <p className="text-xs text-gray-400 mt-1">{s.label}</p>
          </Link>
        ))}
      </div>

      {/* Agent status */}
      <div className="p-5 rounded-xl bg-gray-900 border border-gray-800">
        <h3 className="text-sm font-medium text-gray-300 mb-2">Estado del agente WhatsApp</h3>
        {agentConfig ? (
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500" />
            <span className="text-sm text-gray-400">
              Configurado — {agentConfig.agentName} ({agentConfig.tone.toLowerCase()})
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-yellow-500" />
            <span className="text-sm text-gray-400">No configurado</span>
            <Link
              href={`/restaurant/${restaurantId}/agent`}
              className="ml-auto text-xs text-orange-400 hover:text-orange-300 transition-colors"
            >
              Configurar
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
