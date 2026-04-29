import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { costoIngrediente } from "@/lib/inventario/conversiones";

type Params = { params: Promise<{ restaurantId: string; grupoId: string; opcionId: string }> };

// ─── GET — obtener ficha técnica de una opción ────────────────────────────────

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, opcionId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const ficha = await prisma.fichaTecnica.findUnique({
      where: { modificadorOpcionId: opcionId },
      include: {
        ingredientes: {
          include: {
            producto: {
              select: {
                id: true, nombre: true,
                unidadCompra: true, unidadReceta: true,
                factorConversion: true, costoUltimo: true,
              },
            },
          },
          orderBy: { id: "asc" },
        },
      },
    });

    return NextResponse.json(ficha ?? null);
  } catch {
    return NextResponse.json({ error: "Error al obtener ficha" }, { status: 500 });
  }
}

// ─── POST — crear ficha técnica para una opción ───────────────────────────────

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, opcionId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    // Verificar que la opción existe y pertenece al restaurante
    const opcion = await prisma.modificadorOpcion.findFirst({
      where: { id: opcionId, grupo: { restaurantId } },
    });
    if (!opcion) {
      return NextResponse.json({ error: "Opción no encontrada" }, { status: 404 });
    }

    // Verificar que no tenga ya una ficha
    const existing = await prisma.fichaTecnica.findUnique({
      where: { modificadorOpcionId: opcionId },
    });
    if (existing) {
      return NextResponse.json({ error: "Ya tiene ficha técnica" }, { status: 409 });
    }

    const body = await request.json();
    const { nombre, ingredientes = [] } = body;

    const ingredientesConCosto = await calcularIngredientes(ingredientes);
    const costoTotal = ingredientesConCosto.reduce((s, i) => s + i.costoCalculado, 0);

    const ficha = await prisma.fichaTecnica.create({
      data: {
        restaurantId,
        nombre: nombre ?? opcion.nombre,
        modificadorOpcionId: opcionId,
        rendimiento: 1,
        unidadRendimiento: "porcion",
        costoTotal,
        costoPorcion: costoTotal,
        ingredientes: { create: ingredientesConCosto },
      },
      include: {
        ingredientes: {
          include: {
            producto: {
              select: {
                id: true, nombre: true,
                unidadCompra: true, unidadReceta: true,
                factorConversion: true, costoUltimo: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json(ficha, { status: 201 });
  } catch (err) {
    console.error("POST /ficha opcion:", err);
    return NextResponse.json({ error: "Error al crear ficha" }, { status: 500 });
  }
}

// ─── PUT — actualizar ficha técnica de una opción ────────────────────────────

export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, opcionId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const ficha = await prisma.fichaTecnica.findUnique({
      where: { modificadorOpcionId: opcionId },
    });
    if (!ficha) {
      return NextResponse.json({ error: "Ficha no encontrada" }, { status: 404 });
    }

    const body = await request.json();
    const { nombre, ingredientes } = body;

    let costoTotal = ficha.costoTotal;

    if (Array.isArray(ingredientes)) {
      const ingredientesConCosto = await calcularIngredientes(ingredientes);
      costoTotal = ingredientesConCosto.reduce((s, i) => s + i.costoCalculado, 0);

      await prisma.fichaTecnicaIngrediente.deleteMany({ where: { fichaTecnicaId: ficha.id } });
      await prisma.fichaTecnicaIngrediente.createMany({
        data: ingredientesConCosto.map((i) => ({ ...i, fichaTecnicaId: ficha.id })),
      });
    }

    const updated = await prisma.fichaTecnica.update({
      where: { id: ficha.id },
      data: {
        ...(nombre !== undefined && { nombre }),
        costoTotal,
        costoPorcion: costoTotal,
      },
      include: {
        ingredientes: {
          include: {
            producto: {
              select: {
                id: true, nombre: true,
                unidadCompra: true, unidadReceta: true,
                factorConversion: true, costoUltimo: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error("PUT /ficha opcion:", err);
    return NextResponse.json({ error: "Error al actualizar ficha" }, { status: 500 });
  }
}

// ─── DELETE — eliminar ficha técnica de una opción ───────────────────────────

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, opcionId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const ficha = await prisma.fichaTecnica.findUnique({
      where: { modificadorOpcionId: opcionId },
    });
    if (!ficha) {
      return NextResponse.json({ error: "Ficha no encontrada" }, { status: 404 });
    }

    await prisma.fichaTecnica.delete({ where: { id: ficha.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /ficha opcion:", err);
    return NextResponse.json({ error: "Error al eliminar ficha" }, { status: 500 });
  }
}

// ─── Helper ───────────────────────────────────────────────────────────────────

async function calcularIngredientes(
  ingredientes: { productoId: string; cantidadReceta: number; unidadReceta?: string; notas?: string }[]
) {
  return Promise.all(
    ingredientes.map(async (ing) => {
      const producto = await prisma.producto.findUnique({
        where: { id: ing.productoId },
        select: { costoUltimo: true, factorConversion: true, unidadReceta: true },
      });
      const costo = producto
        ? costoIngrediente(ing.cantidadReceta, producto.costoUltimo, producto.factorConversion)
        : 0;
      return {
        productoId: ing.productoId,
        cantidadReceta: ing.cantidadReceta,
        unidadReceta: ing.unidadReceta ?? producto?.unidadReceta ?? "gramo",
        costoCalculado: costo,
        notas: ing.notas ?? null,
      };
    })
  );
}
