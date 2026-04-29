// Dev mode: bypass auth when Supabase is not configured
const DEV_MODE = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Demo mode constants
export const DEMO_EMAIL = process.env.DEMO_EMAIL ?? "demo@restroagent.local";
export const DEMO_RESTAURANT_ID = process.env.DEMO_RESTAURANT_ID ?? "cmmjy2tpq0002cgij3ij72gph";

const DEV_USER = {
  id: "dev-user-001",
  supabaseId: "dev-supabase-001",
  email: "dev@restroagent.local",
  name: "Usuario Dev",
  avatarUrl: null,
  isDemo: false,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const DEV_RESTAURANT = {
  id: "dev-restaurant-001",
  name: "Restaurante Demo",
  slug: "restaurante-demo",
  ownerId: "dev-user-001",
  phone: "+506 8888-8888",
  address: "San Jose, Costa Rica",
  currency: "CRC",
  welcomeMessage: "Bienvenido a nuestro restaurante!",
  menuLink: null,
  isActive: true,
  onboardingCompleted: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

export interface AppUser {
  id: string;
  supabaseId: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  isDemo?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AppRestaurant {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  phone: string | null;
  address: string | null;
  currency: string;
  welcomeMessage: string | null;
  menuLink: string | null;
  isActive: boolean;
  onboardingCompleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export async function getUser(): Promise<AppUser | null> {
  if (DEV_MODE) return DEV_USER;

  const { createSupabaseServer } = await import("./supabase-server");
  const supabase = await createSupabaseServer();
  const {
    data: { user: supabaseUser },
  } = await supabase.auth.getUser();

  if (!supabaseUser) return null;

  const { prisma } = await import("@/lib/db/prisma");

  let user = await prisma.user.findUnique({
    where: { supabaseId: supabaseUser.id },
  });

  if (!user) {
    user = await prisma.user.upsert({
      where: { supabaseId: supabaseUser.id },
      update: {},
      create: {
        supabaseId: supabaseUser.id,
        email: supabaseUser.email!,
        name: supabaseUser.user_metadata?.full_name ?? supabaseUser.user_metadata?.name ?? null,
        avatarUrl: supabaseUser.user_metadata?.avatar_url ?? null,
      },
    });
  }

  const isDemo = user.email === DEMO_EMAIL;
  return { ...user, isDemo };
}

export async function requireUser(): Promise<AppUser> {
  const user = await getUser();
  if (!user) {
    throw new Error("Not authenticated");
  }
  return user;
}

export async function requireRestaurantAccess(
  userId: string,
  restaurantId: string
): Promise<AppRestaurant> {
  if (DEV_MODE) {
    return { ...DEV_RESTAURANT, id: restaurantId };
  }

  const { prisma } = await import("@/lib/db/prisma");

  // Check if this is the demo user accessing the demo restaurant
  const requestingUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  });
  const isDemoAccess = requestingUser?.email === DEMO_EMAIL && restaurantId === DEMO_RESTAURANT_ID;

  const restaurant = await prisma.restaurant.findFirst({
    where: isDemoAccess
      ? { id: restaurantId }                       // demo: solo verificar que existe
      : { id: restaurantId, ownerId: userId },      // normal: debe ser dueño
  });

  if (!restaurant) {
    throw new Error("Restaurant not found or access denied");
  }

  return restaurant;
}

export function isDevMode(): boolean {
  return DEV_MODE;
}
