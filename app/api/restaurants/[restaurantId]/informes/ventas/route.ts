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
    const desde = searchParams.get("desde") ?? new Date(Date.now() - 30 * 86400000).toISOString();
    const hasta = searchParams.get("hasta") ?? new Date().toISOString();
    const departamentoId = searchParams.get("departamento");

    const ventas = await prisma.venta.findMany({
      where: {
        restaurantId,
        deletedAt: null,
        fecha: { gte: new Date(desde), lte: new Date(hasta) },
        ...(departamentoId && { departamentoId }),
      },
      include: {
        departamento: { select: { nombre: true } },
        items: true,
      },
      orderBy: { fecha: "asc" },
    });

    const totalGeneral = ventas.reduce((s, v) => s + v.total, 0);
    const totalEfectivo = ventas.reduce((s, v) => s + v.totalEfectivo, 0);
    const totalTarjeta = ventas.reduce((s, v) => s + v.totalTarjeta, 0);
    const totalSinpe = ventas.reduce((s, v) => s + v.totalSinpe, 0);

    // Agrupar por día
    const byDay: Record<string, number> = {};
    for (const v of ventas) {
      const day = v.fecha.toISOString().split("T")[0];
      byDay[day] = (byDay[day] ?? 0) + v.total;
    }

    return NextResponse.json({
      ventas,
      resumen: {
        total: totalGeneral,
        totalEfectivo,
        totalTarjeta,
        totalSinpe,
        cantidadVentas: ventas.length,
        byDay,
      },
    });
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}
