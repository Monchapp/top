import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

// Etiquetas predeterminadas al crear el restaurante
const DEFAULT_TAGS = [
  { nombre: "Picante Leve",       emoji: "🌶️",       color: "orange", orden: 0  },
  { nombre: "Picante Medio",      emoji: "🌶️🌶️",     color: "red",    orden: 1  },
  { nombre: "Picante Fuerte",     emoji: "🌶️🌶️🌶️",  color: "red",    orden: 2  },
  { nombre: "Vegano",             emoji: "🌱",        color: "green",  orden: 3  },
  { nombre: "Vegetariano",        emoji: "🥗",        color: "green",  orden: 4  },
  { nombre: "Contiene Camarones", emoji: "🦐",        color: "blue",   orden: 5  },
  { nombre: "Sin Gluten",         emoji: "🌾",        color: "yellow", orden: 6  },
  { nombre: "Crudo",              emoji: "🥩",        color: "purple", orden: 7  },
  { nombre: "Caliente",           emoji: "🔥",        color: "orange", orden: 8  },
  { nombre: "Frío",               emoji: "❄️",        color: "teal",   orden: 9  },
  { nombre: "Frito",              emoji: "🍳",        color: "yellow", orden: 10 },
];

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    let tags = await prisma.menuItemTag.findMany({
      where:   { restaurantId },
      orderBy: { orden: "asc" },
    });

    // Si no hay etiquetas aún, sembrar las predeterminadas
    if (tags.length === 0) {
      await prisma.menuItemTag.createMany({
        data: DEFAULT_TAGS.map((t) => ({ ...t, restaurantId })),
        skipDuplicates: true,
      });
      tags = await prisma.menuItemTag.findMany({
        where:   { restaurantId },
        orderBy: { orden: "asc" },
      });
    }

    return NextResponse.json(tags);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { nombre, emoji = "", color = "gray" } = await request.json();
    if (!nombre?.trim()) {
      return NextResponse.json({ error: "Nombre requerido" }, { status: 400 });
    }

    const maxOrden = await prisma.menuItemTag.aggregate({
      where: { restaurantId },
      _max:  { orden: true },
    });

    const tag = await prisma.menuItemTag.create({
      data: {
        restaurantId,
        nombre: nombre.trim(),
        emoji:  emoji.trim(),
        color,
        orden: (maxOrden._max.orden ?? -1) + 1,
      },
    });

    return NextResponse.json(tag, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al crear etiqueta" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id requerido" }, { status: 400 });

    await prisma.menuItemTag.deleteMany({ where: { id, restaurantId } });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al eliminar" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { id, nombre, emoji, color } = await request.json();
    if (!id) return NextResponse.json({ error: "id requerido" }, { status: 400 });

    const tag = await prisma.menuItemTag.updateMany({
      where: { id, restaurantId },
      data: {
        ...(nombre !== undefined && { nombre: nombre.trim() }),
        ...(emoji  !== undefined && { emoji:  emoji.trim()  }),
        ...(color  !== undefined && { color                  }),
      },
    });

    return NextResponse.json(tag);
  } catch {
    return NextResponse.json({ error: "Error al actualizar" }, { status: 500 });
  }
}
