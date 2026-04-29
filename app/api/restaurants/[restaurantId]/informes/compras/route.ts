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
    const proveedorId = searchParams.get("proveedor");

    const facturas = await prisma.facturaCompra.findMany({
      where: {
        restaurantId,
        deletedAt: null,
        fecha: { gte: new Date(desde), lte: new Date(hasta) },
        ...(proveedorId && { proveedorId }),
      },
      include: {
        proveedor: { select: { nombre: true } },
        items: {
          include: { producto: { select: { nombre: true } } },
        },
      },
      orderBy: { fecha: "asc" },
    });

    const totalGeneral = facturas.reduce((s, f) => s + f.total, 0);
    const totalIva = facturas.reduce((s, f) => s + f.iva, 0);
    const totalSubtotal = facturas.reduce((s, f) => s + f.subtotal, 0);

    // Agrupar por proveedor
    const byProveedor: Record<string, number> = {};
    for (const f of facturas) {
      const nombre = f.proveedor.nombre;
      byProveedor[nombre] = (byProveedor[nombre] ?? 0) + f.total;
    }

    // Agrupar por día
    const byDay: Record<string, number> = {};
    for (const f of facturas) {
      const day = f.fecha.toISOString().split("T")[0];
      byDay[day] = (byDay[day] ?? 0) + f.total;
    }

    return NextResponse.json({
      facturas,
      resumen: {
        total: totalGeneral,
        subtotal: totalSubtotal,
        iva: totalIva,
        cantidadFacturas: facturas.length,
        byProveedor,
        byDay,
      },
    });
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}
