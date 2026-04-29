import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { registrarEntradaStock } from "@/lib/inventario/stock";

type Params = { params: Promise<{ restaurantId: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { searchParams } = new URL(request.url);
    const desde = searchParams.get("desde");
    const hasta = searchParams.get("hasta");
    const proveedorId = searchParams.get("proveedor");
    const estado = searchParams.get("estado");

    const facturas = await prisma.facturaCompra.findMany({
      where: {
        restaurantId,
        deletedAt: null,
        ...(desde && { fecha: { gte: new Date(desde) } }),
        ...(hasta && { fecha: { lte: new Date(hasta) } }),
        ...(proveedorId && { proveedorId }),
        ...(estado && { estado: estado as "PENDIENTE" | "PAGADA" | "CANCELADA" }),
      },
      orderBy: { fecha: "desc" },
      include: {
        proveedor: { select: { nombre: true } },
        items: {
          include: { producto: { select: { nombre: true, unidad: true } } },
        },
      },
    });

    return NextResponse.json(facturas);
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
      proveedorId, folio, fecha, items, iva, notas,
      condicion, fechaVencimiento, metodoPago, comprobante,
      departamentoId,   // opcional: departamento receptor (Bodega por defecto)
    } = body;

    if (!proveedorId || !fecha || !items?.length) {
      return NextResponse.json(
        { error: "Proveedor, fecha e ítems son requeridos" },
        { status: 400 }
      );
    }

    const subtotal = items.reduce(
      (sum: number, item: { cantidad: number; precioUnit: number }) =>
        sum + item.cantidad * item.precioUnit,
      0
    );
    const ivaAmount = iva ?? 0;
    const total = subtotal + ivaAmount;

    const factura = await prisma.facturaCompra.create({
      data: {
        restaurantId,
        proveedorId,
        folio: folio || null,
        fecha: new Date(fecha),
        condicion: condicion ?? "CONTADO",
        fechaVencimiento: fechaVencimiento ? new Date(fechaVencimiento) : null,
        // Si es CONTADO y se pagó de inmediato → PAGADA; si es CRÉDITO → PENDIENTE
        estado: condicion === "CREDITO" ? "PENDIENTE" : "PAGADA",
        metodoPago: metodoPago || null,
        comprobante: comprobante || null,
        subtotal,
        iva: ivaAmount,
        total,
        notas: notas || null,
        items: {
          create: items.map((item: {
            productoId: string;
            cantidad: number;
            precioUnit: number;
          }) => ({
            productoId: item.productoId,
            cantidad: item.cantidad,
            precioUnit: item.precioUnit,
            total: item.cantidad * item.precioUnit,
          })),
        },
      },
      include: {
        proveedor: { select: { nombre: true } },
        items: {
          include: { producto: { select: { nombre: true } } },
        },
      },
    });

    // Actualizar costoUltimo y costoPromedio (últimas 5 compras) de cada producto
    for (const item of items) {
      // Obtener las últimas 5 compras incluyendo la recién registrada
      const ultimas = await prisma.facturaCompraItem.findMany({
        where: { productoId: item.productoId },
        orderBy: { factura: { fecha: "desc" } },
        take: 5,
        select: { precioUnit: true },
      });
      const costoPromedio = ultimas.length > 0
        ? ultimas.reduce((s, i) => s + i.precioUnit, 0) / ultimas.length
        : item.precioUnit;

      await prisma.producto.update({
        where: { id: item.productoId },
        data: { costoUltimo: item.precioUnit, costoPromedio },
      });
    }

    // Incrementar stock en el departamento receptor (Bodega por defecto)
    await registrarEntradaStock(
      restaurantId,
      items.map((i: { productoId: string; cantidad: number }) => ({
        productoId: i.productoId,
        cantidad: i.cantidad,
      })),
      departamentoId || null
    );

    return NextResponse.json(factura, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al crear factura" }, { status: 500 });
  }
}
