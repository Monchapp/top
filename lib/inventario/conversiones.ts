// ─── Unidades de medida ───────────────────────────────────────────────────────

export const UNIDADES_COMPRA = [
  { value: "kg",      label: "Kilogramo (kg)"  },
  { value: "g",       label: "Gramo (g)"        },
  { value: "litro",   label: "Litro (L)"        },
  { value: "galon",   label: "Galón"            },
  { value: "unidad",  label: "Unidad"           },
  { value: "paquete", label: "Paquete"          },
  { value: "caja",    label: "Caja"             },
  { value: "botella", label: "Botella"          },
] as const;

export const UNIDADES_RECETA = [
  { value: "gramo",  label: "Gramo (g)"      },
  { value: "kg",     label: "Kilogramo (kg)" },
  { value: "libra",  label: "Libra (lb)"     },
  { value: "oz",     label: "Onza (oz)"      },
  { value: "ml",     label: "Mililitro (ml)" },
  { value: "litro",  label: "Litro (L)"      },
  { value: "unidad", label: "Unidad"         },
  { value: "mitad",  label: "Mitad (½)"      },
  { value: "cuarto", label: "Cuarto (¼)"     },
  { value: "porcion", label: "Porción"       },
] as const;

export type UnidadCompra  = typeof UNIDADES_COMPRA[number]["value"];
export type UnidadReceta  = typeof UNIDADES_RECETA[number]["value"];

// ─── Factores de conversión sugeridos ────────────────────────────────────────
// Factor = cuántas unidadReceta hay en 1 unidadCompra
// Ej: 1 kg → 1000 gramos  → factor 1000

export const FACTORES_SUGERIDOS: Record<string, number> = {
  // Peso — kg
  "kg→gramo":  1000,
  "kg→kg":     1,
  "kg→libra":  2.20462,
  "kg→oz":     35.274,
  // Peso — gramo
  "g→gramo":   1,
  "g→kg":      0.001,
  "g→libra":   0.00220462,
  "g→oz":      0.035274,
  // Peso — libra
  "libra→gramo": 453.592,
  "libra→kg":    0.453592,
  "libra→libra": 1,
  "libra→oz":    16,
  // Volumen
  "litro→ml":    1000,
  "litro→oz":    33.814,
  "litro→litro": 1,
  "litro→libra": 2.20462,   // litros → libras (aprox. para agua)
  "galon→ml":    3785.41,
  "galon→oz":    128,
  "galon→litro": 3.785,
  // Unidades con porciones
  "unidad→unidad": 1,
  "unidad→mitad":  2,
  "unidad→cuarto": 4,
  // Cajas / Botellas
  "caja→unidad": 1,
  "botella→ml":  750,
  "botella→oz":  25.36,
};

/**
 * Devuelve el factor de conversión sugerido para un par de unidades.
 * Si no hay sugerencia, devuelve 1.
 */
export function factorSugerido(
  unidadCompra: string,
  unidadReceta: string
): number {
  const key = `${unidadCompra}→${unidadReceta}`;
  return FACTORES_SUGERIDOS[key] ?? 1;
}

/**
 * Versión inteligente de factorSugerido que usa el factorConversion del producto
 * como base cuando no hay entrada en FACTORES_SUGERIDOS.
 *
 * Ej: producto Nori con unidadCompra="paquete", unidadReceta="unidad", factorConversion=50
 *   - "unidad" → 50          (1 paquete = 50 unidades)
 *   - "mitad"  → 100         (1 paquete = 100 mitades)
 *   - "cuarto" → 200         (1 paquete = 200 cuartos)
 *
 * Para unidades estándar (kg→gramo, etc.) sigue usando FACTORES_SUGERIDOS.
 */
export function factorSugeridoConBase(
  unidadCompra: string,
  unidadRecetaElegida: string,
  prodUnidadReceta: string,
  prodFactorConversion: number
): number {
  // 1. Intentar lookup directo en tabla
  const direct = FACTORES_SUGERIDOS[`${unidadCompra}→${unidadRecetaElegida}`];
  if (direct !== undefined) return direct;

  // 2. Si la unidad elegida es la unidad receta base del producto, usar factorConversion
  if (unidadRecetaElegida === prodUnidadReceta) return prodFactorConversion;

  // 3. Para subdivisiones de la unidad receta base (ej. "unidad" → "mitad", "cuarto")
  const subdivFactor = FACTORES_SUGERIDOS[`${prodUnidadReceta}→${unidadRecetaElegida}`];
  if (subdivFactor !== undefined) return prodFactorConversion * subdivFactor;

  // 4. Fallback: usar factorConversion del producto
  return prodFactorConversion;
}

// ─── Cálculos de precio ──────────────────────────────────────────────────────

/**
 * Calcula el precio por unidad de receta.
 *
 * Ej: producto comprado a ₡8,500/kg con factor 1000 (kg→gramo)
 *     → precio por gramo = 8,500 / 1000 = ₡8.5
 */
export function precioXUnidadReceta(
  costoUltimo: number | null | undefined,
  factorConversion: number
): number | null {
  if (!costoUltimo || factorConversion <= 0) return null;
  return costoUltimo / factorConversion;
}

/**
 * Calcula el costo de un ingrediente en una receta.
 *
 * Ej: 150 gramos de salmón a ₡8.5/gramo = ₡1,275
 */
export function costoIngrediente(
  cantidadReceta: number,
  costoUltimo: number | null | undefined,
  factorConversion: number
): number {
  const pxu = precioXUnidadReceta(costoUltimo, factorConversion);
  if (pxu === null) return 0;
  return cantidadReceta * pxu;
}

// ─── Helpers de display ──────────────────────────────────────────────────────

/**
 * Label amigable para mostrar la conversión.
 * Ej: "1 kg = 1,000 gramos" | "1 galón = 128 oz"
 */
export function labelConversion(
  unidadCompra: string,
  unidadReceta: string,
  factor: number
): string {
  const factorStr = factor >= 1
    ? factor.toLocaleString("es-CR")
    : factor.toString();
  return `1 ${unidadCompra} = ${factorStr} ${unidadReceta}`;
}

/**
 * Formatea el precio por unidad de receta para mostrar en tabla.
 * Ej: "₡8.50/gramo" | "₡93.75/oz"
 */
export function formatPrecioReceta(
  costoUltimo: number | null | undefined,
  factorConversion: number,
  unidadReceta: string,
  currency = "₡"
): string {
  const precio = precioXUnidadReceta(costoUltimo, factorConversion);
  if (precio === null) return "—";
  return `${currency}${precio.toFixed(2)}/${unidadReceta}`;
}

/**
 * Recalcula costoTotal y costoPorcion de una ficha dado su array de ingredientes.
 */
export function calcularCostoFicha(
  ingredientes: { cantidadReceta: number; costoCalculado: number }[],
  rendimiento: number
): { costoTotal: number; costoPorcion: number } {
  const costoTotal = ingredientes.reduce((sum, i) => sum + i.costoCalculado, 0);
  const costoPorcion = rendimiento > 0 ? costoTotal / rendimiento : 0;
  return { costoTotal, costoPorcion };
}
