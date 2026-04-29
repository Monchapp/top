/**
 * Seed: ingredientes de inventario + fichas técnicas para el restaurante Taiko
 * Run: npx tsx prisma/seed-taiko.ts
 */

import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as never);

const RESTAURANT_ID = "cmmjy2tpq0002cgij3ij72gph"; // Taiko

// ─── IDs de menu items ─────────────────────────────────────────────────────
const ITEMS = {
  // Sushi
  alaska:       "cmmjzzxjg0000dkijmm0q15p6",
  california:   "cmmjzzxm30001dkijwibyy7ls",
  tuna:         "cmmjzzxo90002dkijl5b2ackb",
  dragon:       "cmmjzzxqh0003dkijqx0ug06p",
  rainbow:      "cmmjzzxsl0004dkijhbszug2k",
  salmonSkin:   "cmmjzzxuq0005dkijhzqe4m42",
  tori:         "cmmjzzxwv0006dkij9u3ldtpc",
  sake:         "cmmjzzxyy0007dkijxhhmbxx6",
  salvaje:      "cmmjzzy0z0008dkijzqhn2zew",
  caribeno:     "cmmjzzy340009dkijn0zo7hwc",
  baby:         "cmmjzzy5c000adkij71yz9l7g",
  tico:         "cmmjzzy7e000bdkijkrijfixh",
  sakebi:       "cmmjzzy9h000cdkijkmzjuz7a",
  maroma:       "cmmjzzybm000ddkijrvtewpdt",
  smoked:       "cmmjzzydq000edkijzr9xs10o",
  nevado:       "cmmjzzyfs000fdkijj5af8fn9",
  // Alitas
  alitas2pzs:   "cmmjyfx300008cgijgwdtq2nk",
  // Bowls
  polloTeriyaki:"cmmll345l000394u5u7g1v2a5",
  spicyChicken: "cmmll3r2v000494u5agroyes5",
  dragonBowlZ:  "cmmlmi3ly0001vku5rwetzbi3",
  pokeBowl:     "cmmlmi4bk0002vku5am1visc0",
  ramen:        "cmmlmi4yb0003vku5f4sctwyk",
  // Promos
  taikoBoxReg:  "cmmlmk3o3000ivku5ee0wtz5c",
  taikoBoxSup:  "cmmlmk4gr000jvku5jkrzum98",
  // Entradas
  sopaMiso:     "cmmlmo17e000ovku5055grujy",
  edamame:      "cmmlmo1nt000pvku52b46yxxd",
  dedos6:       "cmmlmo24g000qvku5jmhqdk6x",
  dedos12:      "cmmlmo2l1000rvku5jmwr22h1",
  rollosPrimav: "cmmlmo320000svku5izpj5kfp",
  arosCebolla:  "cmmlmo3mp000tvku58akfiscj",
};

// ─── Ingredientes base (unidadCompra → unidadReceta, factorConversion) ───────
async function seedProductos() {
  const productos = [
    { nombre: "Arroz para Sushi",      unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 1200,  categoria: "Granos", tipo: "INSUMO" },
    { nombre: "Salmón Fresco",         unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 13000, categoria: "Proteínas", tipo: "INSUMO" },
    { nombre: "Atún Fresco",           unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 16000, categoria: "Proteínas", tipo: "INSUMO" },
    { nombre: "Langostino",            unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 9500,  categoria: "Proteínas", tipo: "INSUMO" },
    { nombre: "Camarón",               unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 8000,  categoria: "Proteínas", tipo: "INSUMO" },
    { nombre: "Pollo",                 unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 3500,  categoria: "Proteínas", tipo: "INSUMO" },
    { nombre: "Alitas de Pollo",       unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 2800,  categoria: "Proteínas", tipo: "INSUMO" },
    { nombre: "Nori (Alga Marina)",    unidad: "paquete",unidadCompra:"paquete",unidadReceta: "hoja",    factorConversion: 50,   costoUltimo: 9000,  categoria: "Insumos Sushi", tipo: "INSUMO" },
    { nombre: "Queso Crema",           unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 3800,  categoria: "Lácteos", tipo: "INSUMO" },
    { nombre: "Queso Palmito",         unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 5500,  categoria: "Lácteos", tipo: "INSUMO" },
    { nombre: "Aguacate",              unidad: "unidad",unidadCompra: "unidad",unidadReceta: "mitad",   factorConversion: 2,    costoUltimo: 800,   categoria: "Vegetales", tipo: "INSUMO" },
    { nombre: "Pepino",                unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 600,   categoria: "Vegetales", tipo: "INSUMO" },
    { nombre: "Mango",                 unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 1800,  categoria: "Frutas", tipo: "INSUMO" },
    { nombre: "Cebolla Morada",        unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 700,   categoria: "Vegetales", tipo: "INSUMO" },
    { nombre: "Salsa Teriyaki",        unidad: "litro", unidadCompra: "litro", unidadReceta: "ml",       factorConversion: 1000, costoUltimo: 4500,  categoria: "Salsas", tipo: "INSUMO" },
    { nombre: "Mayonesa Spicy",        unidad: "litro", unidadCompra: "litro", unidadReceta: "ml",       factorConversion: 1000, costoUltimo: 3200,  categoria: "Salsas", tipo: "INSUMO" },
    { nombre: "Salsa Eel (Unagi)",     unidad: "litro", unidadCompra: "litro", unidadReceta: "ml",       factorConversion: 1000, costoUltimo: 6000,  categoria: "Salsas", tipo: "INSUMO" },
    { nombre: "Salsa Soya",            unidad: "litro", unidadCompra: "litro", unidadReceta: "ml",       factorConversion: 1000, costoUltimo: 2000,  categoria: "Salsas", tipo: "INSUMO" },
    { nombre: "Vinagre de Arroz",      unidad: "litro", unidadCompra: "litro", unidadReceta: "ml",       factorConversion: 1000, costoUltimo: 2200,  categoria: "Condimentos", tipo: "INSUMO" },
    { nombre: "Masago",                unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 38000, categoria: "Insumos Sushi", tipo: "INSUMO" },
    { nombre: "Tobiko",                unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 42000, categoria: "Insumos Sushi", tipo: "INSUMO" },
    { nombre: "Topping Tempura",       unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 6500,  categoria: "Insumos Sushi", tipo: "INSUMO" },
    { nombre: "Panko",                 unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 2800,  categoria: "Harinas", tipo: "INSUMO" },
    { nombre: "Miso Paste",            unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 5500,  categoria: "Condimentos", tipo: "INSUMO" },
    { nombre: "Tofu",                  unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 3000,  categoria: "Proteínas", tipo: "INSUMO" },
    { nombre: "Cebolla de Verdeo",     unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 900,   categoria: "Vegetales", tipo: "INSUMO" },
    { nombre: "Edamame (congelado)",   unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 3800,  categoria: "Vegetales", tipo: "INSUMO" },
    { nombre: "Fideos Ramen",          unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 2600,  categoria: "Granos", tipo: "INSUMO" },
    { nombre: "Caldo Dashi",           unidad: "litro", unidadCompra: "litro", unidadReceta: "ml",       factorConversion: 1000, costoUltimo: 1600,  categoria: "Bases", tipo: "INSUMO" },
    { nombre: "Jengibre Encurtido",    unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 4000,  categoria: "Condimentos", tipo: "INSUMO" },
    { nombre: "Aceite de Sésamo",      unidad: "litro", unidadCompra: "litro", unidadReceta: "ml",       factorConversion: 1000, costoUltimo: 5500,  categoria: "Aceites", tipo: "INSUMO" },
    { nombre: "Alga Wakame",           unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 8000,  categoria: "Insumos Sushi", tipo: "INSUMO" },
    { nombre: "Harina Tempura",        unidad: "kg",    unidadCompra: "kg",    unidadReceta: "gramo",    factorConversion: 1000, costoUltimo: 2400,  categoria: "Harinas", tipo: "INSUMO" },
    { nombre: "Aceite (fritura)",      unidad: "litro", unidadCompra: "litro", unidadReceta: "ml",       factorConversion: 1000, costoUltimo: 1200,  categoria: "Aceites", tipo: "INSUMO" },
    { nombre: "Palillo de Bambú",      unidad: "caja",  unidadCompra: "caja",  unidadReceta: "unidad",   factorConversion: 100,  costoUltimo: 1500,  categoria: "Empaques", tipo: "INSUMO" },
  ];

  const created: Record<string, string> = {};
  for (const p of productos) {
    // Check if already exists
    const existing = await prisma.producto.findFirst({
      where: { restaurantId: RESTAURANT_ID, nombre: p.nombre, deletedAt: null },
    });
    if (existing) {
      created[p.nombre] = existing.id;
      console.log(`  ✓ Ya existe: ${p.nombre}`);
      continue;
    }
    const prod = await prisma.producto.create({
      data: {
        restaurantId: RESTAURANT_ID,
        nombre: p.nombre,
        unidad: p.unidad,
        unidadCompra: p.unidadCompra,
        unidadReceta: p.unidadReceta,
        factorConversion: p.factorConversion,
        costoUltimo: p.costoUltimo,
        categoria: p.categoria,
        tipo: p.tipo as "INSUMO",
        stockMinimo: 0,
      },
    });
    created[p.nombre] = prod.id;
    console.log(`  + Creado: ${p.nombre}`);
  }
  return created;
}

// ─── Fichas Técnicas ──────────────────────────────────────────────────────────

function costoIngrediente(cantidad: number, costoUltimo: number, factorConversion: number) {
  return (cantidad * costoUltimo) / factorConversion;
}

function calcFicha(ingredientes: { cantidad: number; costoUltimo: number; factorConversion: number }[], rendimiento = 1) {
  const costoTotal = ingredientes.reduce(
    (s, i) => s + costoIngrediente(i.cantidad, i.costoUltimo, i.factorConversion), 0
  );
  return { costoTotal, costoPorcion: costoTotal / rendimiento };
}

async function seedFichas(productos: Record<string, string>) {
  // Helper: get producto data
  const getP = (nombre: string) => ({ id: productos[nombre] });

  // Mapping: ficha definition for each menu item
  const fichas = [
    // ── SUSHI ROLLS (1 rollo = 8 piezas, rendimiento = 1 rollo) ───────────
    {
      menuItemId: ITEMS.alaska,
      nombre: "Sushi Alaska",
      categoria: "sushi",
      descripcion: "Roll de salmón con queso crema y aguacate",
      rendimiento: 1, unidadRendimiento: "rollo",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 200, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Nori (Alga Marina)",  cantidad: 1,   unidadReceta: "hoja",   costoUltimo: 9000,  factorConversion: 50   },
        { nombre: "Salmón Fresco",       cantidad: 80,  unidadReceta: "gramo",  costoUltimo: 13000, factorConversion: 1000 },
        { nombre: "Queso Crema",         cantidad: 40,  unidadReceta: "gramo",  costoUltimo: 3800,  factorConversion: 1000 },
        { nombre: "Aguacate",            cantidad: 0.5, unidadReceta: "mitad",  costoUltimo: 800,   factorConversion: 2    },
        { nombre: "Vinagre de Arroz",    cantidad: 20,  unidadReceta: "ml",     costoUltimo: 2200,  factorConversion: 1000 },
        { nombre: "Masago",              cantidad: 10,  unidadReceta: "gramo",  costoUltimo: 38000, factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.california,
      nombre: "Sushi California",
      categoria: "sushi",
      descripcion: "Roll clásico con kanikama, aguacate y masago",
      rendimiento: 1, unidadRendimiento: "rollo",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 200, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Nori (Alga Marina)",  cantidad: 1,   unidadReceta: "hoja",   costoUltimo: 9000,  factorConversion: 50   },
        { nombre: "Camarón",             cantidad: 70,  unidadReceta: "gramo",  costoUltimo: 8000,  factorConversion: 1000 },
        { nombre: "Aguacate",            cantidad: 0.5, unidadReceta: "mitad",  costoUltimo: 800,   factorConversion: 2    },
        { nombre: "Pepino",              cantidad: 30,  unidadReceta: "gramo",  costoUltimo: 600,   factorConversion: 1000 },
        { nombre: "Masago",              cantidad: 15,  unidadReceta: "gramo",  costoUltimo: 38000, factorConversion: 1000 },
        { nombre: "Mayonesa Spicy",      cantidad: 15,  unidadReceta: "ml",     costoUltimo: 3200,  factorConversion: 1000 },
        { nombre: "Vinagre de Arroz",    cantidad: 20,  unidadReceta: "ml",     costoUltimo: 2200,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.tuna,
      nombre: "Sushi Tuna",
      categoria: "sushi",
      descripcion: "Roll de atún fresco con pepino y topping de masago",
      rendimiento: 1, unidadRendimiento: "rollo",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 200, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Nori (Alga Marina)",  cantidad: 1,   unidadReceta: "hoja",   costoUltimo: 9000,  factorConversion: 50   },
        { nombre: "Atún Fresco",         cantidad: 90,  unidadReceta: "gramo",  costoUltimo: 16000, factorConversion: 1000 },
        { nombre: "Pepino",              cantidad: 30,  unidadReceta: "gramo",  costoUltimo: 600,   factorConversion: 1000 },
        { nombre: "Masago",              cantidad: 10,  unidadReceta: "gramo",  costoUltimo: 38000, factorConversion: 1000 },
        { nombre: "Vinagre de Arroz",    cantidad: 20,  unidadReceta: "ml",     costoUltimo: 2200,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.dragon,
      nombre: "Sushi Dragon",
      categoria: "sushi",
      descripcion: "Roll con langostino tempura, aguacate por encima y salsa eel",
      rendimiento: 1, unidadRendimiento: "rollo",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 200, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Nori (Alga Marina)",  cantidad: 1,   unidadReceta: "hoja",   costoUltimo: 9000,  factorConversion: 50   },
        { nombre: "Langostino",          cantidad: 90,  unidadReceta: "gramo",  costoUltimo: 9500,  factorConversion: 1000 },
        { nombre: "Aguacate",            cantidad: 1,   unidadReceta: "mitad",  costoUltimo: 800,   factorConversion: 2    },
        { nombre: "Queso Crema",         cantidad: 30,  unidadReceta: "gramo",  costoUltimo: 3800,  factorConversion: 1000 },
        { nombre: "Salsa Eel (Unagi)",   cantidad: 20,  unidadReceta: "ml",     costoUltimo: 6000,  factorConversion: 1000 },
        { nombre: "Topping Tempura",     cantidad: 20,  unidadReceta: "gramo",  costoUltimo: 6500,  factorConversion: 1000 },
        { nombre: "Vinagre de Arroz",    cantidad: 20,  unidadReceta: "ml",     costoUltimo: 2200,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.rainbow,
      nombre: "Sushi Rainbow",
      categoria: "sushi",
      descripcion: "Roll con variedad de salmón, atún, camarón y aguacate por encima",
      rendimiento: 1, unidadRendimiento: "rollo",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 200, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Nori (Alga Marina)",  cantidad: 1,   unidadReceta: "hoja",   costoUltimo: 9000,  factorConversion: 50   },
        { nombre: "Salmón Fresco",       cantidad: 40,  unidadReceta: "gramo",  costoUltimo: 13000, factorConversion: 1000 },
        { nombre: "Atún Fresco",         cantidad: 40,  unidadReceta: "gramo",  costoUltimo: 16000, factorConversion: 1000 },
        { nombre: "Camarón",             cantidad: 40,  unidadReceta: "gramo",  costoUltimo: 8000,  factorConversion: 1000 },
        { nombre: "Aguacate",            cantidad: 1,   unidadReceta: "mitad",  costoUltimo: 800,   factorConversion: 2    },
        { nombre: "Tobiko",              cantidad: 10,  unidadReceta: "gramo",  costoUltimo: 42000, factorConversion: 1000 },
        { nombre: "Vinagre de Arroz",    cantidad: 20,  unidadReceta: "ml",     costoUltimo: 2200,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.salmonSkin,
      nombre: "Sushi Salmon Skin",
      categoria: "sushi",
      descripcion: "Roll de piel de salmón crocante con pepino y mayonesa spicy",
      rendimiento: 1, unidadRendimiento: "rollo",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 200, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Nori (Alga Marina)",  cantidad: 1,   unidadReceta: "hoja",   costoUltimo: 9000,  factorConversion: 50   },
        { nombre: "Salmón Fresco",       cantidad: 80,  unidadReceta: "gramo",  costoUltimo: 13000, factorConversion: 1000 },
        { nombre: "Pepino",              cantidad: 30,  unidadReceta: "gramo",  costoUltimo: 600,   factorConversion: 1000 },
        { nombre: "Mayonesa Spicy",      cantidad: 20,  unidadReceta: "ml",     costoUltimo: 3200,  factorConversion: 1000 },
        { nombre: "Aceite de Sésamo",    cantidad: 5,   unidadReceta: "ml",     costoUltimo: 5500,  factorConversion: 1000 },
        { nombre: "Vinagre de Arroz",    cantidad: 20,  unidadReceta: "ml",     costoUltimo: 2200,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.tori,
      nombre: "Sushi Tori",
      categoria: "sushi",
      descripcion: "Roll de pollo teriyaki con aguacate y cebolla de verdeo",
      rendimiento: 1, unidadRendimiento: "rollo",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 200, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Nori (Alga Marina)",  cantidad: 1,   unidadReceta: "hoja",   costoUltimo: 9000,  factorConversion: 50   },
        { nombre: "Pollo",               cantidad: 90,  unidadReceta: "gramo",  costoUltimo: 3500,  factorConversion: 1000 },
        { nombre: "Salsa Teriyaki",      cantidad: 25,  unidadReceta: "ml",     costoUltimo: 4500,  factorConversion: 1000 },
        { nombre: "Aguacate",            cantidad: 0.5, unidadReceta: "mitad",  costoUltimo: 800,   factorConversion: 2    },
        { nombre: "Cebolla de Verdeo",   cantidad: 10,  unidadReceta: "gramo",  costoUltimo: 900,   factorConversion: 1000 },
        { nombre: "Vinagre de Arroz",    cantidad: 20,  unidadReceta: "ml",     costoUltimo: 2200,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.sake,
      nombre: "Sushi Sake",
      categoria: "sushi",
      descripcion: "Roll de salmón puro con queso crema y masago",
      rendimiento: 1, unidadRendimiento: "rollo",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 200, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Nori (Alga Marina)",  cantidad: 1,   unidadReceta: "hoja",   costoUltimo: 9000,  factorConversion: 50   },
        { nombre: "Salmón Fresco",       cantidad: 100, unidadReceta: "gramo",  costoUltimo: 13000, factorConversion: 1000 },
        { nombre: "Queso Crema",         cantidad: 35,  unidadReceta: "gramo",  costoUltimo: 3800,  factorConversion: 1000 },
        { nombre: "Masago",              cantidad: 15,  unidadReceta: "gramo",  costoUltimo: 38000, factorConversion: 1000 },
        { nombre: "Vinagre de Arroz",    cantidad: 20,  unidadReceta: "ml",     costoUltimo: 2200,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.salvaje,
      nombre: "Sushi Salvaje",
      categoria: "sushi",
      descripcion: "Roll premium con langostino, tobiko, aguacate y salsa eel flameada",
      rendimiento: 1, unidadRendimiento: "rollo",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 200, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Nori (Alga Marina)",  cantidad: 1,   unidadReceta: "hoja",   costoUltimo: 9000,  factorConversion: 50   },
        { nombre: "Langostino",          cantidad: 100, unidadReceta: "gramo",  costoUltimo: 9500,  factorConversion: 1000 },
        { nombre: "Salmón Fresco",       cantidad: 50,  unidadReceta: "gramo",  costoUltimo: 13000, factorConversion: 1000 },
        { nombre: "Aguacate",            cantidad: 1,   unidadReceta: "mitad",  costoUltimo: 800,   factorConversion: 2    },
        { nombre: "Tobiko",              cantidad: 20,  unidadReceta: "gramo",  costoUltimo: 42000, factorConversion: 1000 },
        { nombre: "Salsa Eel (Unagi)",   cantidad: 25,  unidadReceta: "ml",     costoUltimo: 6000,  factorConversion: 1000 },
        { nombre: "Mayonesa Spicy",      cantidad: 15,  unidadReceta: "ml",     costoUltimo: 3200,  factorConversion: 1000 },
        { nombre: "Vinagre de Arroz",    cantidad: 20,  unidadReceta: "ml",     costoUltimo: 2200,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.caribeno,
      nombre: "Sushi Caribeño",
      categoria: "sushi",
      descripcion: "Roll tropical con camarón, mango y coco rallado",
      rendimiento: 1, unidadRendimiento: "rollo",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 200, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Nori (Alga Marina)",  cantidad: 1,   unidadReceta: "hoja",   costoUltimo: 9000,  factorConversion: 50   },
        { nombre: "Camarón",             cantidad: 80,  unidadReceta: "gramo",  costoUltimo: 8000,  factorConversion: 1000 },
        { nombre: "Mango",               cantidad: 60,  unidadReceta: "gramo",  costoUltimo: 1800,  factorConversion: 1000 },
        { nombre: "Aguacate",            cantidad: 0.5, unidadReceta: "mitad",  costoUltimo: 800,   factorConversion: 2    },
        { nombre: "Mayonesa Spicy",      cantidad: 20,  unidadReceta: "ml",     costoUltimo: 3200,  factorConversion: 1000 },
        { nombre: "Masago",              cantidad: 10,  unidadReceta: "gramo",  costoUltimo: 38000, factorConversion: 1000 },
        { nombre: "Vinagre de Arroz",    cantidad: 20,  unidadReceta: "ml",     costoUltimo: 2200,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.baby,
      nombre: "Sushi Baby",
      categoria: "sushi",
      descripcion: "Mini roll de salmón y queso crema, ideal para compartir",
      rendimiento: 1, unidadRendimiento: "rollo",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 150, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Nori (Alga Marina)",  cantidad: 0.5, unidadReceta: "hoja",   costoUltimo: 9000,  factorConversion: 50   },
        { nombre: "Salmón Fresco",       cantidad: 60,  unidadReceta: "gramo",  costoUltimo: 13000, factorConversion: 1000 },
        { nombre: "Queso Crema",         cantidad: 30,  unidadReceta: "gramo",  costoUltimo: 3800,  factorConversion: 1000 },
        { nombre: "Masago",              cantidad: 10,  unidadReceta: "gramo",  costoUltimo: 38000, factorConversion: 1000 },
        { nombre: "Vinagre de Arroz",    cantidad: 15,  unidadReceta: "ml",     costoUltimo: 2200,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.tico,
      nombre: "Sushi Tico",
      categoria: "sushi",
      descripcion: "Roll tico con pollo, queso palmito y salsa lizano",
      rendimiento: 1, unidadRendimiento: "rollo",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 200, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Nori (Alga Marina)",  cantidad: 1,   unidadReceta: "hoja",   costoUltimo: 9000,  factorConversion: 50   },
        { nombre: "Pollo",               cantidad: 80,  unidadReceta: "gramo",  costoUltimo: 3500,  factorConversion: 1000 },
        { nombre: "Queso Palmito",       cantidad: 40,  unidadReceta: "gramo",  costoUltimo: 5500,  factorConversion: 1000 },
        { nombre: "Pepino",              cantidad: 30,  unidadReceta: "gramo",  costoUltimo: 600,   factorConversion: 1000 },
        { nombre: "Vinagre de Arroz",    cantidad: 20,  unidadReceta: "ml",     costoUltimo: 2200,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.sakebi,
      nombre: "Sushi Sakebi",
      categoria: "sushi",
      descripcion: "Roll de salmón flameado con tobiko y salsa eel",
      rendimiento: 1, unidadRendimiento: "rollo",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 200, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Nori (Alga Marina)",  cantidad: 1,   unidadReceta: "hoja",   costoUltimo: 9000,  factorConversion: 50   },
        { nombre: "Salmón Fresco",       cantidad: 100, unidadReceta: "gramo",  costoUltimo: 13000, factorConversion: 1000 },
        { nombre: "Queso Crema",         cantidad: 35,  unidadReceta: "gramo",  costoUltimo: 3800,  factorConversion: 1000 },
        { nombre: "Tobiko",              cantidad: 15,  unidadReceta: "gramo",  costoUltimo: 42000, factorConversion: 1000 },
        { nombre: "Salsa Eel (Unagi)",   cantidad: 20,  unidadReceta: "ml",     costoUltimo: 6000,  factorConversion: 1000 },
        { nombre: "Vinagre de Arroz",    cantidad: 20,  unidadReceta: "ml",     costoUltimo: 2200,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.maroma,
      nombre: "Sushi Maroma",
      categoria: "sushi",
      descripcion: "Roll invertido (uramaki) de langostino con crocante y mayonesa",
      rendimiento: 1, unidadRendimiento: "rollo",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 220, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Nori (Alga Marina)",  cantidad: 1,   unidadReceta: "hoja",   costoUltimo: 9000,  factorConversion: 50   },
        { nombre: "Langostino",          cantidad: 100, unidadReceta: "gramo",  costoUltimo: 9500,  factorConversion: 1000 },
        { nombre: "Queso Crema",         cantidad: 40,  unidadReceta: "gramo",  costoUltimo: 3800,  factorConversion: 1000 },
        { nombre: "Topping Tempura",     cantidad: 25,  unidadReceta: "gramo",  costoUltimo: 6500,  factorConversion: 1000 },
        { nombre: "Mayonesa Spicy",      cantidad: 20,  unidadReceta: "ml",     costoUltimo: 3200,  factorConversion: 1000 },
        { nombre: "Masago",              cantidad: 10,  unidadReceta: "gramo",  costoUltimo: 38000, factorConversion: 1000 },
        { nombre: "Vinagre de Arroz",    cantidad: 20,  unidadReceta: "ml",     costoUltimo: 2200,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.smoked,
      nombre: "Sushi Smoked",
      categoria: "sushi",
      descripcion: "Roll de salmón ahumado con topping especial y tobiko",
      rendimiento: 1, unidadRendimiento: "rollo",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 200, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Nori (Alga Marina)",  cantidad: 1,   unidadReceta: "hoja",   costoUltimo: 9000,  factorConversion: 50   },
        { nombre: "Salmón Fresco",       cantidad: 90,  unidadReceta: "gramo",  costoUltimo: 13000, factorConversion: 1000 },
        { nombre: "Queso Crema",         cantidad: 40,  unidadReceta: "gramo",  costoUltimo: 3800,  factorConversion: 1000 },
        { nombre: "Tobiko",              cantidad: 15,  unidadReceta: "gramo",  costoUltimo: 42000, factorConversion: 1000 },
        { nombre: "Topping Tempura",     cantidad: 20,  unidadReceta: "gramo",  costoUltimo: 6500,  factorConversion: 1000 },
        { nombre: "Salsa Eel (Unagi)",   cantidad: 20,  unidadReceta: "ml",     costoUltimo: 6000,  factorConversion: 1000 },
        { nombre: "Vinagre de Arroz",    cantidad: 20,  unidadReceta: "ml",     costoUltimo: 2200,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.nevado,
      nombre: "Sushi Nevado",
      categoria: "sushi",
      descripcion: "Roll cubierto de aguacate en láminas con camarón y masago",
      rendimiento: 1, unidadRendimiento: "rollo",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 200, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Nori (Alga Marina)",  cantidad: 1,   unidadReceta: "hoja",   costoUltimo: 9000,  factorConversion: 50   },
        { nombre: "Camarón",             cantidad: 80,  unidadReceta: "gramo",  costoUltimo: 8000,  factorConversion: 1000 },
        { nombre: "Aguacate",            cantidad: 1,   unidadReceta: "mitad",  costoUltimo: 800,   factorConversion: 2    },
        { nombre: "Queso Crema",         cantidad: 30,  unidadReceta: "gramo",  costoUltimo: 3800,  factorConversion: 1000 },
        { nombre: "Masago",              cantidad: 15,  unidadReceta: "gramo",  costoUltimo: 38000, factorConversion: 1000 },
        { nombre: "Vinagre de Arroz",    cantidad: 20,  unidadReceta: "ml",     costoUltimo: 2200,  factorConversion: 1000 },
      ],
    },
    // ── ALITAS ───────────────────────────────────────────────────────────────
    {
      menuItemId: ITEMS.alitas2pzs,
      nombre: "Alitas 2 Piezas",
      categoria: "entradas",
      descripcion: "Alitas de pollo fritas con salsa a elección",
      rendimiento: 1, unidadRendimiento: "porcion",
      ingredientes: [
        { nombre: "Alitas de Pollo",     cantidad: 250, unidadReceta: "gramo",  costoUltimo: 2800,  factorConversion: 1000 },
        { nombre: "Harina Tempura",      cantidad: 40,  unidadReceta: "gramo",  costoUltimo: 2400,  factorConversion: 1000 },
        { nombre: "Aceite (fritura)",    cantidad: 100, unidadReceta: "ml",     costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Salsa Teriyaki",      cantidad: 30,  unidadReceta: "ml",     costoUltimo: 4500,  factorConversion: 1000 },
      ],
    },
    // ── BOWLS ────────────────────────────────────────────────────────────────
    {
      menuItemId: ITEMS.polloTeriyaki,
      nombre: "Pollo Teriyaki Bowl",
      categoria: "bowls",
      descripcion: "Bowl de arroz con pollo en salsa teriyaki y vegetales",
      rendimiento: 1, unidadRendimiento: "porcion",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 180, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Pollo",               cantidad: 150, unidadReceta: "gramo",  costoUltimo: 3500,  factorConversion: 1000 },
        { nombre: "Salsa Teriyaki",      cantidad: 40,  unidadReceta: "ml",     costoUltimo: 4500,  factorConversion: 1000 },
        { nombre: "Cebolla de Verdeo",   cantidad: 15,  unidadReceta: "gramo",  costoUltimo: 900,   factorConversion: 1000 },
        { nombre: "Aceite de Sésamo",    cantidad: 8,   unidadReceta: "ml",     costoUltimo: 5500,  factorConversion: 1000 },
        { nombre: "Masago",              cantidad: 10,  unidadReceta: "gramo",  costoUltimo: 38000, factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.spicyChicken,
      nombre: "Spicy Chicken Bowl",
      categoria: "bowls",
      descripcion: "Bowl con pollo frito crocante, mayonesa spicy y pepino",
      rendimiento: 1, unidadRendimiento: "porcion",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 180, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Pollo",               cantidad: 150, unidadReceta: "gramo",  costoUltimo: 3500,  factorConversion: 1000 },
        { nombre: "Mayonesa Spicy",      cantidad: 35,  unidadReceta: "ml",     costoUltimo: 3200,  factorConversion: 1000 },
        { nombre: "Panko",               cantidad: 30,  unidadReceta: "gramo",  costoUltimo: 2800,  factorConversion: 1000 },
        { nombre: "Pepino",              cantidad: 40,  unidadReceta: "gramo",  costoUltimo: 600,   factorConversion: 1000 },
        { nombre: "Aceite (fritura)",    cantidad: 50,  unidadReceta: "ml",     costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Masago",              cantidad: 10,  unidadReceta: "gramo",  costoUltimo: 38000, factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.dragonBowlZ,
      nombre: "Dragon Bowl Z",
      categoria: "bowls",
      descripcion: "Bowl premium con langostino tempura, aguacate y salsa eel",
      rendimiento: 1, unidadRendimiento: "porcion",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 180, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Langostino",          cantidad: 140, unidadReceta: "gramo",  costoUltimo: 9500,  factorConversion: 1000 },
        { nombre: "Aguacate",            cantidad: 1,   unidadReceta: "mitad",  costoUltimo: 800,   factorConversion: 2    },
        { nombre: "Salsa Eel (Unagi)",   cantidad: 30,  unidadReceta: "ml",     costoUltimo: 6000,  factorConversion: 1000 },
        { nombre: "Topping Tempura",     cantidad: 20,  unidadReceta: "gramo",  costoUltimo: 6500,  factorConversion: 1000 },
        { nombre: "Masago",              cantidad: 15,  unidadReceta: "gramo",  costoUltimo: 38000, factorConversion: 1000 },
        { nombre: "Cebolla de Verdeo",   cantidad: 10,  unidadReceta: "gramo",  costoUltimo: 900,   factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.pokeBowl,
      nombre: "Poke Bowl",
      categoria: "bowls",
      descripcion: "Bowl hawaiano con atún, edamame, aguacate y alga wakame",
      rendimiento: 1, unidadRendimiento: "porcion",
      ingredientes: [
        { nombre: "Arroz para Sushi",    cantidad: 180, unidadReceta: "gramo",  costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Atún Fresco",         cantidad: 120, unidadReceta: "gramo",  costoUltimo: 16000, factorConversion: 1000 },
        { nombre: "Edamame (congelado)", cantidad: 50,  unidadReceta: "gramo",  costoUltimo: 3800,  factorConversion: 1000 },
        { nombre: "Aguacate",            cantidad: 0.5, unidadReceta: "mitad",  costoUltimo: 800,   factorConversion: 2    },
        { nombre: "Alga Wakame",         cantidad: 20,  unidadReceta: "gramo",  costoUltimo: 8000,  factorConversion: 1000 },
        { nombre: "Salsa Soya",          cantidad: 20,  unidadReceta: "ml",     costoUltimo: 2000,  factorConversion: 1000 },
        { nombre: "Aceite de Sésamo",    cantidad: 8,   unidadReceta: "ml",     costoUltimo: 5500,  factorConversion: 1000 },
        { nombre: "Masago",              cantidad: 10,  unidadReceta: "gramo",  costoUltimo: 38000, factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.ramen,
      nombre: "Ramen",
      categoria: "bowls",
      descripcion: "Ramen japonés con caldo dashi, fideos, tofu y alga wakame",
      rendimiento: 1, unidadRendimiento: "porcion",
      ingredientes: [
        { nombre: "Fideos Ramen",        cantidad: 120, unidadReceta: "gramo",  costoUltimo: 2600,  factorConversion: 1000 },
        { nombre: "Caldo Dashi",         cantidad: 400, unidadReceta: "ml",     costoUltimo: 1600,  factorConversion: 1000 },
        { nombre: "Miso Paste",          cantidad: 30,  unidadReceta: "gramo",  costoUltimo: 5500,  factorConversion: 1000 },
        { nombre: "Tofu",                cantidad: 80,  unidadReceta: "gramo",  costoUltimo: 3000,  factorConversion: 1000 },
        { nombre: "Alga Wakame",         cantidad: 15,  unidadReceta: "gramo",  costoUltimo: 8000,  factorConversion: 1000 },
        { nombre: "Cebolla de Verdeo",   cantidad: 15,  unidadReceta: "gramo",  costoUltimo: 900,   factorConversion: 1000 },
        { nombre: "Aceite de Sésamo",    cantidad: 5,   unidadReceta: "ml",     costoUltimo: 5500,  factorConversion: 1000 },
        { nombre: "Jengibre Encurtido",  cantidad: 10,  unidadReceta: "gramo",  costoUltimo: 4000,  factorConversion: 1000 },
      ],
    },
    // ── ENTRADAS ─────────────────────────────────────────────────────────────
    {
      menuItemId: ITEMS.sopaMiso,
      nombre: "Sopa Miso",
      categoria: "entradas",
      descripcion: "Sopa miso tradicional con tofu, wakame y cebolla de verdeo",
      rendimiento: 1, unidadRendimiento: "porcion",
      ingredientes: [
        { nombre: "Caldo Dashi",         cantidad: 300, unidadReceta: "ml",     costoUltimo: 1600,  factorConversion: 1000 },
        { nombre: "Miso Paste",          cantidad: 25,  unidadReceta: "gramo",  costoUltimo: 5500,  factorConversion: 1000 },
        { nombre: "Tofu",                cantidad: 60,  unidadReceta: "gramo",  costoUltimo: 3000,  factorConversion: 1000 },
        { nombre: "Alga Wakame",         cantidad: 10,  unidadReceta: "gramo",  costoUltimo: 8000,  factorConversion: 1000 },
        { nombre: "Cebolla de Verdeo",   cantidad: 8,   unidadReceta: "gramo",  costoUltimo: 900,   factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.edamame,
      nombre: "Edamame",
      categoria: "entradas",
      descripcion: "Vainas de edamame al vapor con sal y aceite de sésamo",
      rendimiento: 1, unidadRendimiento: "porcion",
      ingredientes: [
        { nombre: "Edamame (congelado)", cantidad: 200, unidadReceta: "gramo",  costoUltimo: 3800,  factorConversion: 1000 },
        { nombre: "Aceite de Sésamo",    cantidad: 5,   unidadReceta: "ml",     costoUltimo: 5500,  factorConversion: 1000 },
        { nombre: "Salsa Soya",          cantidad: 10,  unidadReceta: "ml",     costoUltimo: 2000,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.dedos6,
      nombre: "Dedos de Queso Palmito (6 uds)",
      categoria: "entradas",
      descripcion: "Dedos de queso palmito empanizados y fritos — 6 unidades",
      rendimiento: 6, unidadRendimiento: "unidad",
      ingredientes: [
        { nombre: "Queso Palmito",       cantidad: 150, unidadReceta: "gramo",  costoUltimo: 5500,  factorConversion: 1000 },
        { nombre: "Panko",               cantidad: 60,  unidadReceta: "gramo",  costoUltimo: 2800,  factorConversion: 1000 },
        { nombre: "Harina Tempura",      cantidad: 40,  unidadReceta: "gramo",  costoUltimo: 2400,  factorConversion: 1000 },
        { nombre: "Aceite (fritura)",    cantidad: 80,  unidadReceta: "ml",     costoUltimo: 1200,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.dedos12,
      nombre: "Dedos de Queso Palmito (12 uds)",
      categoria: "entradas",
      descripcion: "Dedos de queso palmito empanizados y fritos — 12 unidades",
      rendimiento: 12, unidadRendimiento: "unidad",
      ingredientes: [
        { nombre: "Queso Palmito",       cantidad: 300, unidadReceta: "gramo",  costoUltimo: 5500,  factorConversion: 1000 },
        { nombre: "Panko",               cantidad: 120, unidadReceta: "gramo",  costoUltimo: 2800,  factorConversion: 1000 },
        { nombre: "Harina Tempura",      cantidad: 80,  unidadReceta: "gramo",  costoUltimo: 2400,  factorConversion: 1000 },
        { nombre: "Aceite (fritura)",    cantidad: 150, unidadReceta: "ml",     costoUltimo: 1200,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.rollosPrimav,
      nombre: "Rollos Primavera",
      categoria: "entradas",
      descripcion: "Rollos de primavera fritos rellenos de vegetales y pollo",
      rendimiento: 4, unidadRendimiento: "unidad",
      ingredientes: [
        { nombre: "Pollo",               cantidad: 80,  unidadReceta: "gramo",  costoUltimo: 3500,  factorConversion: 1000 },
        { nombre: "Cebolla Morada",      cantidad: 40,  unidadReceta: "gramo",  costoUltimo: 700,   factorConversion: 1000 },
        { nombre: "Pepino",              cantidad: 40,  unidadReceta: "gramo",  costoUltimo: 600,   factorConversion: 1000 },
        { nombre: "Harina Tempura",      cantidad: 60,  unidadReceta: "gramo",  costoUltimo: 2400,  factorConversion: 1000 },
        { nombre: "Aceite (fritura)",    cantidad: 100, unidadReceta: "ml",     costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Salsa Soya",          cantidad: 15,  unidadReceta: "ml",     costoUltimo: 2000,  factorConversion: 1000 },
      ],
    },
    {
      menuItemId: ITEMS.arosCebolla,
      nombre: "Aros de Cebolla",
      categoria: "entradas",
      descripcion: "Aros de cebolla rebozados y fritos con salsa dipping",
      rendimiento: 1, unidadRendimiento: "porcion",
      ingredientes: [
        { nombre: "Cebolla Morada",      cantidad: 200, unidadReceta: "gramo",  costoUltimo: 700,   factorConversion: 1000 },
        { nombre: "Harina Tempura",      cantidad: 80,  unidadReceta: "gramo",  costoUltimo: 2400,  factorConversion: 1000 },
        { nombre: "Aceite (fritura)",    cantidad: 120, unidadReceta: "ml",     costoUltimo: 1200,  factorConversion: 1000 },
        { nombre: "Mayonesa Spicy",      cantidad: 20,  unidadReceta: "ml",     costoUltimo: 3200,  factorConversion: 1000 },
      ],
    },
  ];

  let creadas = 0;
  for (const f of fichas) {
    // Check if already exists
    const existing = await prisma.fichaTecnica.findFirst({
      where: { restaurantId: RESTAURANT_ID, menuItemId: f.menuItemId },
    });
    if (existing) {
      console.log(`  ✓ Ya existe ficha: ${f.nombre}`);
      continue;
    }

    // Calculate costs
    const costoTotal = f.ingredientes.reduce((sum, ing) => {
      return sum + costoIngrediente(ing.cantidad, ing.costoUltimo, ing.factorConversion);
    }, 0);
    const costoPorcion = costoTotal / f.rendimiento;

    await prisma.fichaTecnica.create({
      data: {
        restaurantId: RESTAURANT_ID,
        nombre:           f.nombre,
        descripcion:      f.descripcion,
        categoria:        f.categoria,
        rendimiento:      f.rendimiento,
        unidadRendimiento:f.unidadRendimiento,
        costoTotal,
        costoPorcion,
        menuItemId:       f.menuItemId,
        ingredientes: {
          create: f.ingredientes.map((ing) => ({
            productoId:    productos[ing.nombre],
            cantidadReceta: ing.cantidad,
            unidadReceta:  ing.unidadReceta,
            costoCalculado: costoIngrediente(ing.cantidad, ing.costoUltimo, ing.factorConversion),
          })),
        },
      },
    });

    console.log(`  + Ficha creada: ${f.nombre} (costo: ₡${costoPorcion.toFixed(0)}/porción)`);
    creadas++;
  }
  return creadas;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log("\n🌿 Creando ingredientes de inventario para Taiko...");
  const productos = await seedProductos();
  console.log(`\n✅ ${Object.keys(productos).length} productos en inventario\n`);

  console.log("📋 Creando fichas técnicas...");
  const creadas = await seedFichas(productos);
  console.log(`\n✅ ${creadas} fichas técnicas creadas\n`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
