import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

// ─── Datos demo para restaurante asiático (Taiko) ─────────────────────────────

const PRODUCTOS_DEMO = [
  { nombre: "Salmón fresco",       unidad: "kg",     tipo: "INSUMO",   categoria: "Pescados",   stockMinimo: 2,   costoUltimo: 8500,  stockBodega: 15,  stockCocina: 3,  stockBar: 0  },
  { nombre: "Camarones 21-25",     unidad: "kg",     tipo: "INSUMO",   categoria: "Mariscos",   stockMinimo: 2,   costoUltimo: 9800,  stockBodega: 8,   stockCocina: 2,  stockBar: 0  },
  { nombre: "Tofu firme",          unidad: "kg",     tipo: "INSUMO",   categoria: "Proteínas",  stockMinimo: 1,   costoUltimo: 3200,  stockBodega: 6,   stockCocina: 2,  stockBar: 0  },
  { nombre: "Arroz de sushi",      unidad: "kg",     tipo: "INSUMO",   categoria: "Granos",     stockMinimo: 5,   costoUltimo: 1800,  stockBodega: 25,  stockCocina: 5,  stockBar: 0  },
  { nombre: "Aguacate",            unidad: "kg",     tipo: "INSUMO",   categoria: "Vegetales",  stockMinimo: 2,   costoUltimo: 2400,  stockBodega: 10,  stockCocina: 3,  stockBar: 0  },
  { nombre: "Pepino japonés",      unidad: "kg",     tipo: "INSUMO",   categoria: "Vegetales",  stockMinimo: 1,   costoUltimo: 1600,  stockBodega: 5,   stockCocina: 1,  stockBar: 0  },
  { nombre: "Salsa teriyaki",      unidad: "L",      tipo: "INSUMO",   categoria: "Salsas",     stockMinimo: 1,   costoUltimo: 3500,  stockBodega: 8,   stockCocina: 2,  stockBar: 1  },
  { nombre: "Aceite de ajonjolí",  unidad: "L",      tipo: "INSUMO",   categoria: "Aceites",    stockMinimo: 0.5, costoUltimo: 4200,  stockBodega: 4,   stockCocina: 1,  stockBar: 0  },
  { nombre: "Algas nori",          unidad: "unidad", tipo: "INSUMO",   categoria: "Secos",      stockMinimo: 20,  costoUltimo: 150,   stockBodega: 120, stockCocina: 30, stockBar: 0  },
  { nombre: "Jengibre encurtido",  unidad: "kg",     tipo: "INSUMO",   categoria: "Condimentos", stockMinimo: 0.5, costoUltimo: 5200, stockBodega: 3,   stockCocina: 1,  stockBar: 0  },
  { nombre: "Vinagre de arroz",    unidad: "L",      tipo: "INSUMO",   categoria: "Condimentos", stockMinimo: 1,  costoUltimo: 2800,  stockBodega: 5,   stockCocina: 1,  stockBar: 0  },
  { nombre: "Cajas empaque To-Go", unidad: "unidad", tipo: "PRODUCTO", categoria: "Empaque",    stockMinimo: 50,  costoUltimo: 120,   stockBodega: 200, stockCocina: 30, stockBar: 0  },
  // Bebidas / bar
  { nombre: "Sake",                unidad: "L",      tipo: "INSUMO",   categoria: "Bebidas",    stockMinimo: 2,   costoUltimo: 12000, stockBodega: 10,  stockCocina: 0,  stockBar: 4  },
  { nombre: "Cerveza Sapporo",     unidad: "unidad", tipo: "PRODUCTO", categoria: "Bebidas",    stockMinimo: 12,  costoUltimo: 1800,  stockBodega: 48,  stockCocina: 0,  stockBar: 24 },
  { nombre: "Refresco de lata",    unidad: "unidad", tipo: "PRODUCTO", categoria: "Bebidas",    stockMinimo: 12,  costoUltimo: 600,   stockBodega: 60,  stockCocina: 0,  stockBar: 30 },
];

// ─── POST — cargar datos demo de inventario ───────────────────────────────────

export async function POST(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    // Buscar todos los departamentos del restaurante
    const departamentos = await prisma.departamento.findMany({
      where: { restaurantId, deletedAt: null },
      orderBy: { nombre: "asc" },
    });

    if (departamentos.length === 0) {
      return NextResponse.json(
        { error: "No hay departamentos. Crea al menos uno primero." },
        { status: 400 }
      );
    }

    // Identificar Bodega, Cocina y Bar por tipo o nombre
    const bodega = departamentos.find((d) =>
      d.tipo === "BODEGA" || d.nombre.toLowerCase().includes("bodega")
    ) ?? departamentos[0];

    const cocina = departamentos.find((d) =>
      d.tipo === "COCINA" || d.nombre.toLowerCase().includes("cocina")
    );

    const bar = departamentos.find((d) =>
      d.tipo === "BAR" || d.nombre.toLowerCase().includes("bar")
    );

    // Obtener productos existentes para no duplicar
    const existentes = await prisma.producto.findMany({
      where: { restaurantId, deletedAt: null },
      select: { id: true, nombre: true },
    });
    const nombresExistentes = new Map(
      existentes.map((p) => [p.nombre.toLowerCase(), p.id])
    );

    const creados: string[] = [];
    const saltados: string[] = [];

    for (const demo of PRODUCTOS_DEMO) {
      let productoId: string;

      if (nombresExistentes.has(demo.nombre.toLowerCase())) {
        // Producto ya existe — solo actualizar stock
        productoId = nombresExistentes.get(demo.nombre.toLowerCase())!;
        saltados.push(demo.nombre);
      } else {
        // Crear producto nuevo
        const producto = await prisma.producto.create({
          data: {
            restaurantId,
            nombre:           demo.nombre,
            unidad:           demo.unidad,
            tipo:             demo.tipo as "INSUMO" | "PRODUCTO" | "AMBOS",
            categoria:        demo.categoria,
            stockMinimo:      demo.stockMinimo,
            costoUltimo:      demo.costoUltimo,
            unidadCompra:     demo.unidad,
            unidadReceta:     demo.unidad === "kg" ? "gramo" : demo.unidad === "L" ? "mL" : demo.unidad,
            factorConversion: demo.unidad === "kg" ? 1000 : demo.unidad === "L" ? 1000 : 1,
          },
        });
        productoId = producto.id;
        creados.push(demo.nombre);
      }

      // ── Upsert stock en Bodega ─────────────────────────────────────────────
      if (demo.stockBodega > 0) {
        await prisma.stockDepartamento.upsert({
          where:  { departamentoId_productoId: { departamentoId: bodega.id, productoId } },
          create: { departamentoId: bodega.id, productoId, cantidad: demo.stockBodega },
          update: { cantidad: demo.stockBodega },
        });
      }

      // ── Upsert stock en Cocina ─────────────────────────────────────────────
      if (cocina && demo.stockCocina > 0) {
        await prisma.stockDepartamento.upsert({
          where:  { departamentoId_productoId: { departamentoId: cocina.id, productoId } },
          create: { departamentoId: cocina.id, productoId, cantidad: demo.stockCocina },
          update: { cantidad: demo.stockCocina },
        });
      }

      // ── Upsert stock en Bar ────────────────────────────────────────────────
      if (bar && demo.stockBar > 0) {
        await prisma.stockDepartamento.upsert({
          where:  { departamentoId_productoId: { departamentoId: bar.id, productoId } },
          create: { departamentoId: bar.id, productoId, cantidad: demo.stockBar },
          update: { cantidad: demo.stockBar },
        });
      }
    }

    const deptosConStock = [
      bodega.nombre,
      ...(cocina ? [cocina.nombre] : []),
      ...(bar    ? [bar.nombre]    : []),
    ];

    return NextResponse.json({
      ok:         true,
      departamento: bodega.nombre,
      departamentos: deptosConStock,
      creados,
      saltados,
      mensaje: `${creados.length} productos creados, ${saltados.length} actualizados · stock distribuido en: ${deptosConStock.join(", ")}.`,
    });
  } catch (error) {
    console.error("POST /inventario/seed:", error);
    return NextResponse.json({ error: "Error al cargar datos demo" }, { status: 500 });
  }
}
