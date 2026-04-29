import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ restaurantId: string }> }
) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const categories = await prisma.menuCategory.findMany({
      where: { restaurantId },
      include: {
        items: {
          orderBy: { sortOrder: "asc" },
          include: {
            itemExtras: { select: { menuExtraId: true } },
            tags: {
              include: { tag: true },
              orderBy: { tag: { orden: "asc" } },
            },
          },
        },
        extras: {
          orderBy: { sortOrder: "asc" },
          include: {
            tags: {
              include: { tag: true },
              orderBy: { tag: { orden: "asc" } },
            },
          },
        },
      },
      orderBy: { sortOrder: "asc" },
    });

    return NextResponse.json(categories);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("GET /categories error:", message);
    if (message.includes("Not authenticated") || message.includes("access denied")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// PUT — reordena las categorías
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ restaurantId: string }> }
) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { orderedIds }: { orderedIds: string[] } = await request.json();

    await prisma.$transaction(
      orderedIds.map((id, index) =>
        prisma.menuCategory.update({
          where: { id, restaurantId },
          data: { sortOrder: index },
        })
      )
    );

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al reordenar" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ restaurantId: string }> }
) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { name, description } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: "El nombre es requerido" }, { status: 400 });
    }

    // Get max sort order
    const maxSort = await prisma.menuCategory.findFirst({
      where: { restaurantId },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });

    const category = await prisma.menuCategory.create({
      data: {
        restaurantId,
        name: name.trim(),
        description: description || null,
        sortOrder: (maxSort?.sortOrder ?? -1) + 1,
      },
      include: { items: true, extras: true },
    });

    return NextResponse.json(category, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error";
    if (message.includes("Unique constraint")) {
      return NextResponse.json({ error: "Ya existe una categoria con ese nombre" }, { status: 409 });
    }
    return NextResponse.json({ error: "Error al crear categoria" }, { status: 500 });
  }
}
