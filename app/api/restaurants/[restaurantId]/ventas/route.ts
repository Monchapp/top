import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { searchParams } = new URL(request.url);
    const desde = searchParams.get("desde");
    const hasta = searchParams.get("hasta");
    const departamentoId = searchParams.get("departamento");
    const turno = searchParams.get("turno");

    const ventas = await prisma.venta.findMany({
      where: {
        restaurantId,
        deletedAt: null,
        ...(desde && { fecha: { gte: new Date(desde) } }),
        ...(hasta && { fecha: { lte: new Date(hasta) } }),
        ...(departamentoId && { departamentoId }),
        ...(turno && { turno }),
      },
      orderBy: { fecha: "desc" },
      include: {
        departamento: { select: { nombre: true } },
        items: true,
      },
    });

    return NextResponse.json(ventas);
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const {
      fecha,
      turno,
      departamentoId,
      items,
      totalEfectivo,
      totalTarjeta,
      totalSinpe,
      totalOtros,
      notas,
    } = body;

    if (!fecha || !items?.length) {
      return NextResponse.json({ error: "Fecha e ítems son requeridos" }, { status: 400 });
    }

    const total =
      (totalEfectivo ?? 0) +
      (totalTarjeta ?? 0) +
      (totalSinpe ?? 0) +
      (totalOtros ?? 0);

    const venta = await prisma.venta.create({
      data: {
        restaurantId,
        fecha: new Date(fecha),
        turno: turno || null,
        departamentoId: departamentoId || null,
        totalEfectivo: totalEfectivo ?? 0,
        totalTarjeta: totalTarjeta ?? 0,
        totalSinpe: totalSinpe ?? 0,
        totalOtros: totalOtros ?? 0,
        total,
        notas: notas || null,
        items: {
          create: items.map((item: {
            productoId?: string;
            menuItemId?: string;
            nombre: string;
            cantidad: number;
            precio: number;
          }) => ({
            productoId: item.productoId || null,
            menuItemId: item.menuItemId || null,
            nombre: item.nombre,
            cantidad: item.cantidad,
            precio: item.precio,
            total: item.cantidad * item.precio,
          })),
        },
      },
      include: {
        departamento: { select: { nombre: true } },
        items: true,
      },
    });

    return NextResponse.json(venta, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al registrar venta" }, { status: 500 });
  }
}
