import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

// ─── Helper: actualizar stock en una transacción ───────────────────────────────

async function aplicarMovimientoStock(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  origenId: string,
  destinoId: string,
  items: { productoId: string; cantidad: number }[]
) {
  for (const item of items) {
    // Restar del origen
    await tx.stockDepartamento.upsert({
      where: {
        departamentoId_productoId: {
          departamentoId: origenId,
          productoId: item.productoId,
        },
      },
      update: { cantidad: { decrement: item.cantidad } },
      create: {
        departamentoId: origenId,
        productoId: item.productoId,
        cantidad: -item.cantidad,
      },
    });

    // Sumar al destino
    await tx.stockDepartamento.upsert({
      where: {
        departamentoId_productoId: {
          departamentoId: destinoId,
          productoId: item.productoId,
        },
      },
      update: { cantidad: { increment: item.cantidad } },
      create: {
        departamentoId: destinoId,
        productoId: item.productoId,
        cantidad: item.cantidad,
      },
    });
  }
}

// ─── GET — listar traslados ────────────────────────────────────────────────────

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { searchParams } = new URL(request.url);
    const desde     = searchParams.get("desde");
    const hasta     = searchParams.get("hasta");
    const origenId  = searchParams.get("origen");
    const destinoId = searchParams.get("destino");

    const traslados = await prisma.traslado.findMany({
      where: {
        restaurantId,
        deletedAt: null,
        ...(desde    && { fecha: { gte: new Date(desde + "T00:00:00.000Z") } }),
        ...(hasta    && { fecha: { lte: new Date(hasta  + "T23:59:59.999Z") } }),
        ...(origenId  && { origenId }),
        ...(destinoId && { destinoId }),
      },
      orderBy: { fecha: "desc" },
      include: {
        origen: { select: { id: true, nombre: true, tipo: true } },
        destino: { select: { id: true, nombre: true, tipo: true } },
        items: {
          include: { producto: { select: { nombre: true, unidad: true } } },
        },
      },
    });

    return NextResponse.json(traslados);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

// ─── POST — crear traslado ─────────────────────────────────────────────────────
// Si estado === "COMPLETADO", actualiza stock atómicamente en la misma transacción.

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { origenId, destinoId, fecha, items, notas, estado = "BORRADOR" } = body;

    if (!origenId || !destinoId || !fecha || !items?.length) {
      return NextResponse.json(
        { error: "Origen, destino, fecha e ítems son requeridos" },
        { status: 400 }
      );
    }

    const itemsData: { productoId: string; cantidad: number }[] = items.map(
      (i: { productoId: string; cantidad: number }) => ({
        productoId: i.productoId,
        cantidad: i.cantidad,
      })
    );

    // Si se envía como COMPLETADO, crear traslado Y actualizar stock en una transacción atómica
    if (estado === "COMPLETADO") {
      const traslado = await prisma.$transaction(async (tx) => {
        const t = await tx.traslado.create({
          data: {
            restaurantId,
            origenId,
            destinoId,
            estado: "COMPLETADO",
            fecha: new Date(fecha),
            notas: notas || null,
            items: { create: itemsData },
          },
          include: {
            origen: { select: { id: true, nombre: true, tipo: true } },
            destino: { select: { id: true, nombre: true, tipo: true } },
            items: { include: { producto: { select: { nombre: true, unidad: true } } } },
          },
        });

        await aplicarMovimientoStock(tx, origenId, destinoId, itemsData);

        return t;
      });

      return NextResponse.json(traslado, { status: 201 });
    }

    // BORRADOR — solo guardar, sin tocar stock
    const traslado = await prisma.traslado.create({
      data: {
        restaurantId,
        origenId,
        destinoId,
        estado: estado as "BORRADOR" | "PENDIENTE" | "EN_TRANSITO",
        fecha: new Date(fecha),
        notas: notas || null,
        items: { create: itemsData },
      },
      include: {
        origen: { select: { id: true, nombre: true, tipo: true } },
        destino: { select: { id: true, nombre: true, tipo: true } },
        items: { include: { producto: { select: { nombre: true, unidad: true } } } },
      },
    });

    return NextResponse.json(traslado, { status: 201 });
  } catch (error) {
    console.error("POST /traslados:", error);
    return NextResponse.json({ error: "Error al crear traslado" }, { status: 500 });
  }
}
