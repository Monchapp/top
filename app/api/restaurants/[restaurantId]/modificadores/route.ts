import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const grupos = await prisma.modificadorGrupo.findMany({
      where: { restaurantId },
      orderBy: { sortOrder: "asc" },
      include: {
        opciones: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          include: {
            fichaTecnica: {
              include: {
                ingredientes: {
                  include: {
                    producto: {
                      select: {
                        id: true, nombre: true,
                        unidadReceta: true, unidadCompra: true,
                        factorConversion: true, costoUltimo: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        itemGrupos: {
          orderBy: { sortOrder: "asc" },
          select: {
            sortOrder: true,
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

    return NextResponse.json(grupos);
  } catch {
    return NextResponse.json({ error: "Error al obtener grupos" }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { nombre, descripcion, minSelects, maxSelects } = body;

    if (!nombre?.trim()) {
      return NextResponse.json({ error: "El nombre es requerido" }, { status: 400 });
    }

    const maxSort = await prisma.modificadorGrupo.findFirst({
      where: { restaurantId },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });

    const grupo = await prisma.modificadorGrupo.create({
      data: {
        restaurantId,
        nombre: nombre.trim(),
        descripcion: descripcion?.trim() || null,
        minSelects: minSelects ?? 0,
        maxSelects: maxSelects ?? 1,
        sortOrder: (maxSort?.sortOrder ?? -1) + 1,
      },
      include: {
        opciones: true,
        itemGrupos: { include: { menuItem: { select: { id: true, name: true } } } },
      },
    });

    return NextResponse.json(grupo, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al crear grupo" }, { status: 500 });
  }
}
