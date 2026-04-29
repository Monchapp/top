import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; grupoId: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, grupoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const original = await prisma.modificadorGrupo.findUnique({
      where: { id: grupoId },
      include: {
        opciones: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      },
    });

    if (!original || original.restaurantId !== restaurantId) {
      return NextResponse.json({ error: "Grupo no encontrado" }, { status: 404 });
    }

    const maxSort = await prisma.modificadorGrupo.findFirst({
      where: { restaurantId },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });

    const copia = await prisma.modificadorGrupo.create({
      data: {
        restaurantId,
        nombre: `${original.nombre} (copia)`,
        descripcion: original.descripcion,
        minSelects: original.minSelects,
        maxSelects: original.maxSelects,
        sortOrder: (maxSort?.sortOrder ?? -1) + 1,
        opciones: {
          create: original.opciones.map((op) => ({
            nombre: op.nombre,
            precio: op.precio,
            sortOrder: op.sortOrder,
          })),
        },
      },
      include: {
        opciones: { orderBy: { sortOrder: "asc" } },
        itemGrupos: {
          include: {
            menuItem: {
              select: {
                id: true,
                name: true,
                category: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
    });

    return NextResponse.json(copia, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al duplicar grupo" }, { status: 500 });
  }
}
