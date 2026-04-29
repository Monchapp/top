import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string; cajaId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, cajaId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const sesion = await prisma.sesionCaja.findFirst({
      where: { id: cajaId, restaurantId },
      include: {
        responsable: { select: { id: true, nombre: true, apellido: true, puesto: true } },
        movimientos: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!sesion) {
      return NextResponse.json({ error: "Sesión de caja no encontrada" }, { status: 404 });
    }

    // Calcular ventas del período
    const ventas = await prisma.venta.findMany({
      where: {
        restaurantId,
        deletedAt: null,
        fecha: {
          gte: sesion.fechaApertura,
          ...(sesion.fechaCierre ? { lte: sesion.fechaCierre } : {}),
        },
      },
      select: {
        totalEfectivo: true,
        totalTarjeta: true,
        totalSinpe: true,
        totalOtros: true,
        total: true,
      },
    });

    const resumenVentas = ventas.reduce(
      (acc, v) => ({
        efectivo: acc.efectivo + v.totalEfectivo,
        tarjeta: acc.tarjeta + v.totalTarjeta,
        sinpe: acc.sinpe + v.totalSinpe,
        otros: acc.otros + v.totalOtros,
        total: acc.total + v.total,
        cantidad: acc.cantidad + 1,
      }),
      { efectivo: 0, tarjeta: 0, sinpe: 0, otros: 0, total: 0, cantidad: 0 }
    );

    const totalEntradas = sesion.movimientos
      .filter((m) => m.tipo === "ENTRADA")
      .reduce((s, m) => s + m.monto, 0);
    const totalSalidas = sesion.movimientos
      .filter((m) => m.tipo === "SALIDA")
      .reduce((s, m) => s + m.monto, 0);

    const efectivoEsperado =
      sesion.montoInicial + resumenVentas.efectivo + totalEntradas - totalSalidas;

    return NextResponse.json({
      ...sesion,
      resumenVentas,
      totalEntradas,
      totalSalidas,
      efectivoEsperado,
    });
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, cajaId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const sesion = await prisma.sesionCaja.findFirst({
      where: { id: cajaId, restaurantId },
      include: {
        movimientos: true,
        responsable: { select: { pin: true } },
      },
    });

    if (!sesion) {
      return NextResponse.json({ error: "Sesión no encontrada" }, { status: 404 });
    }

    if (sesion.estado === "CERRADA") {
      return NextResponse.json({ error: "La caja ya está cerrada" }, { status: 400 });
    }

    const body = await request.json();
    const { montoContado, notasCierre, pin } = body;

    // Verificar PIN si el empleado tiene uno configurado
    if (sesion.responsable.pin) {
      if (!pin || pin !== sesion.responsable.pin) {
        return NextResponse.json({ error: "PIN incorrecto" }, { status: 403 });
      }
    }

    // Calcular ventas del período
    const ventas = await prisma.venta.findMany({
      where: {
        restaurantId,
        deletedAt: null,
        fecha: { gte: sesion.fechaApertura },
      },
      select: {
        totalEfectivo: true,
        totalTarjeta: true,
        totalSinpe: true,
        totalOtros: true,
        total: true,
      },
    });

    const totalVentasEfectivo = ventas.reduce((s, v) => s + v.totalEfectivo, 0);
    const totalVentasTarjeta = ventas.reduce((s, v) => s + v.totalTarjeta, 0);
    const totalVentasSinpe = ventas.reduce((s, v) => s + v.totalSinpe, 0);
    const totalVentasOtros = ventas.reduce((s, v) => s + v.totalOtros, 0);
    const totalVentas = ventas.reduce((s, v) => s + v.total, 0);

    const totalEntradas = sesion.movimientos
      .filter((m) => m.tipo === "ENTRADA")
      .reduce((s, m) => s + m.monto, 0);
    const totalSalidas = sesion.movimientos
      .filter((m) => m.tipo === "SALIDA")
      .reduce((s, m) => s + m.monto, 0);

    const efectivoEsperado =
      sesion.montoInicial + totalVentasEfectivo + totalEntradas - totalSalidas;
    const diferencia = (montoContado ?? 0) - efectivoEsperado;

    const sesionCerrada = await prisma.sesionCaja.update({
      where: { id: cajaId },
      data: {
        estado: "CERRADA",
        fechaCierre: new Date(),
        montoContado: montoContado ?? 0,
        totalVentasEfectivo,
        totalVentasTarjeta,
        totalVentasSinpe,
        totalVentasOtros,
        totalVentas,
        diferencia,
        notasCierre: notasCierre || null,
      },
      include: {
        responsable: { select: { id: true, nombre: true, apellido: true, puesto: true } },
        movimientos: true,
      },
    });

    return NextResponse.json(sesionCerrada);
  } catch {
    return NextResponse.json({ error: "Error al cerrar caja" }, { status: 500 });
  }
}
