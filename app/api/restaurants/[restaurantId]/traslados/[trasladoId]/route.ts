import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; trasladoId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, trasladoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const traslado = await prisma.traslado.findFirst({
      where: { id: trasladoId, restaurantId, deletedAt: null },
      include: {
        origen: true,
        destino: true,
        items: {
          include: { producto: { select: { nombre: true, unidad: true } } },
        },
      },
    });

    if (!traslado) {
      return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    }

    return NextResponse.json(traslado);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, trasladoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { estado, notas } = body;

    // Si se confirma el traslado, actualizar el stock
    if (estado === "COMPLETADO") {
      const traslado = await prisma.traslado.findFirst({
        where: { id: trasladoId, restaurantId },
        include: { items: true },
      });

      if (!traslado) {
        return NextResponse.json({ error: "No encontrado" }, { status: 404 });
      }

      // Actualizar stock en una transacción
      await prisma.$transaction(async (tx) => {
        for (const item of traslado.items) {
          // Restar del origen
          await tx.stockDepartamento.upsert({
            where: {
              departamentoId_productoId: {
                departamentoId: traslado.origenId,
                productoId: item.productoId,
              },
            },
            update: { cantidad: { decrement: item.cantidad } },
            create: {
              departamentoId: traslado.origenId,
              productoId: item.productoId,
              cantidad: -item.cantidad,
            },
          });

          // Sumar al destino
          await tx.stockDepartamento.upsert({
            where: {
              departamentoId_productoId: {
                departamentoId: traslado.destinoId,
                productoId: item.productoId,
              },
            },
            update: { cantidad: { increment: item.cantidad } },
            create: {
              departamentoId: traslado.destinoId,
              productoId: item.productoId,
              cantidad: item.cantidad,
            },
          });
        }

        await tx.traslado.update({
          where: { id: trasladoId },
          data: { estado: "COMPLETADO", ...(notas !== undefined && { notas }) },
        });
      });

      return NextResponse.json({ ok: true, estado: "COMPLETADO" });
    }

    const updated = await prisma.traslado.update({
      where: { id: trasladoId },
      data: {
        ...(estado !== undefined && { estado }),
        ...(notas !== undefined && { notas }),
      },
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Error al actualizar traslado" }, { status: 500 });
  }
}
