import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { costoIngrediente } from "@/lib/inventario/conversiones";

type Params = { params: Promise<{ restaurantId: string }> };

// ─── GET — lista de fichas técnicas ──────────────────────────────────────────

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    // ?categorias=true → devuelve solo la lista de categorías únicas
    const { searchParams } = new URL(request.url);
    if (searchParams.get("categorias") === "true") {
      const rows = await prisma.fichaTecnica.findMany({
        where: { restaurantId, categoria: { not: null } },
        select: { categoria: true },
        distinct: ["categoria"],
        orderBy: { categoria: "asc" },
      });
      const categorias = rows.map((r) => r.categoria).filter(Boolean) as string[];
      return NextResponse.json(categorias);
    }

    const fichas = await prisma.fichaTecnica.findMany({
      where: { restaurantId },
      include: {
        departamento: { select: { id: true, nombre: true } },
        menuItem: { select: { id: true, name: true, price: true } },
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
        subRecetas: {
          include: {
            subReceta: { select: { id: true, nombre: true, costoPorcion: true, unidadRendimiento: true } },
          },
        },
      },
      orderBy: [{ categoria: "asc" }, { nombre: "asc" }],
    });

    return NextResponse.json(fichas);
  } catch {
    return NextResponse.json({ error: "Error al cargar fichas" }, { status: 500 });
  }
}

// ─── POST — crear ficha técnica ───────────────────────────────────────────────

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const {
      nombre, descripcion, categoria, departamentoId,
      rendimiento, unidadRendimiento, notas,
      isActive, esPreparacion,
      ingredientes = [],
      subRecetas = [],
    } = body;

    if (!nombre) {
      return NextResponse.json({ error: "El nombre es obligatorio" }, { status: 400 });
    }

    // Calcular costoCalculado por ingrediente y totales
    const ingredientesConCosto = await Promise.all(
      ingredientes.map(async (ing: {
        productoId: string;
        cantidadReceta: number;
        unidadReceta?: string;
        factorReceta?: number;
        notas?: string;
      }) => {
        const producto = await prisma.producto.findUnique({
          where: { id: ing.productoId },
          select: { costoUltimo: true, costoPromedio: true, factorConversion: true, unidadReceta: true },
        });

        const factorEfectivo = ing.factorReceta ?? producto?.factorConversion ?? 1;
        // Usar costoPromedio (últimas 5 compras) si está disponible; si no, costoUltimo
        const costoBase = producto?.costoPromedio ?? producto?.costoUltimo ?? null;
        const costo = producto
          ? costoIngrediente(ing.cantidadReceta, costoBase, factorEfectivo)
          : 0;

        return {
          productoId:     ing.productoId,
          cantidadReceta: ing.cantidadReceta,
          unidadReceta:   ing.unidadReceta ?? producto?.unidadReceta ?? "gramo",
          factorReceta:   ing.factorReceta ?? null,
          costoCalculado: costo,
          notas:          ing.notas ?? null,
        };
      })
    );

    // Calcular costos de sub-recetas
    const subRecetasConCosto = await Promise.all(
      (subRecetas as { subRecetaId: string; cantidadPorciones: number; notas?: string }[]).map(async (sr) => {
        const sub = await prisma.fichaTecnica.findUnique({
          where: { id: sr.subRecetaId },
          select: { costoPorcion: true },
        });
        return {
          subRecetaId:       sr.subRecetaId,
          cantidadPorciones: sr.cantidadPorciones,
          costoCalculado:    sub ? sr.cantidadPorciones * sub.costoPorcion : 0,
          notas:             sr.notas ?? null,
        };
      })
    );

    const costoIngredientes = ingredientesConCosto.reduce((s, i) => s + i.costoCalculado, 0);
    const costoSubRecetas   = subRecetasConCosto.reduce((s, i) => s + i.costoCalculado, 0);
    const costoTotal        = costoIngredientes + costoSubRecetas;
    const rend              = rendimiento ?? 1;
    const costoPorcion      = rend > 0 ? costoTotal / rend : 0;

    const ficha = await prisma.fichaTecnica.create({
      data: {
        restaurantId,
        nombre,
        descripcion:       descripcion ?? null,
        categoria:         categoria ?? null,
        departamentoId:    departamentoId ?? null,
        rendimiento:       rend,
        unidadRendimiento: unidadRendimiento ?? "porcion",
        costoTotal,
        costoPorcion,
        notas:             notas ?? null,
        isActive:          isActive !== undefined ? Boolean(isActive) : true,
        esPreparacion:     esPreparacion !== undefined ? Boolean(esPreparacion) : false,
        ingredientes: { create: ingredientesConCosto },
        subRecetas:   { create: subRecetasConCosto },
      },
      include: {
        departamento: { select: { id: true, nombre: true } },
        ingredientes: { include: { producto: true } },
        subRecetas:   { include: { subReceta: { select: { id: true, nombre: true, costoPorcion: true, unidadRendimiento: true } } } },
      },
    });

    return NextResponse.json(ficha, { status: 201 });
  } catch (error) {
    console.error("POST /fichas-tecnicas:", error);
    return NextResponse.json({ error: "Error al crear ficha" }, { status: 500 });
  }
}
