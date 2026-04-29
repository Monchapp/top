import { requireUser, requireRestaurantAccess, DEMO_RESTAURANT_ID } from "@/lib/auth/session";
import RestaurantTabs from "@/components/layout/RestaurantTabs";

export default async function RestaurantLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ restaurantId: string }>;
}) {
  const user = await requireUser();
  const { restaurantId } = await params;
  const restaurant = await requireRestaurantAccess(user.id, restaurantId);
  const isDemo = user.isDemo && restaurantId === DEMO_RESTAURANT_ID;

  return (
    <div className="flex flex-col min-h-screen">
      {isDemo && (
        <div className="bg-orange-500/10 border-b border-orange-500/20 px-4 py-2 flex items-center justify-center gap-2 text-sm text-orange-400">
          <span>👀</span>
          <span>Estás en <strong>modo demo</strong> — los datos son de ejemplo y no puedes guardar cambios permanentes.</span>
        </div>
      )}
      <RestaurantTabs restaurantId={restaurant.id} restaurantName={restaurant.name} />
      <div className="flex-1">{children}</div>
    </div>
  );
}
