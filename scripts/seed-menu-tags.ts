/**
 * Seed: crea etiquetas por defecto para el restaurante Taiko
 * y asigna algunas al azar a items del menú.
 * Ejecutar: npx tsx scripts/seed-menu-tags.ts
 */
import { PrismaClient } from "@prisma/client";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as never);

const RESTAURANT_ID = "cmmjy2tpq0002cgij3ij72gph";

const DEFAULT_TAGS = [
  { nombre: "Picante Leve",      emoji: "🌶️",      color: "orange", orden: 0  },
  { nombre: "Picante Medio",     emoji: "🌶️🌶️",    color: "red",    orden: 1  },
  { nombre: "Picante Fuerte",    emoji: "🌶️🌶️🌶️", color: "red",    orden: 2  },
  { nombre: "Vegano",            emoji: "🌱",       color: "green",  orden: 3  },
  { nombre: "Vegetariano",       emoji: "🥗",       color: "green",  orden: 4  },
  { nombre: "Contiene Mariscos", emoji: "🦐",       color: "blue",   orden: 5  },
  { nombre: "Sin Gluten",        emoji: "🌾",       color: "yellow", orden: 6  },
  { nombre: "Crudo",             emoji: "🥩",       color: "purple", orden: 7  },
  { nombre: "Caliente",          emoji: "🔥",       color: "orange", orden: 8  },
  { nombre: "Frío",              emoji: "❄️",       color: "teal",   orden: 9  },
  { nombre: "Frito",             emoji: "🍳",       color: "yellow", orden: 10 },
];

async function main() {
  console.log("🏷️  Sembrando etiquetas para restaurante:", RESTAURANT_ID);

  // 1. Crear etiquetas (skip si ya existen)
  let created = 0;
  for (const tag of DEFAULT_TAGS) {
    try {
      await prisma.menuItemTag.upsert({
        where:  { restaurantId_nombre: { restaurantId: RESTAURANT_ID, nombre: tag.nombre } },
        update: {},
        create: { ...tag, restaurantId: RESTAURANT_ID },
      });
      created++;
    } catch (e) {
      console.warn("  skip:", tag.nombre, e);
    }
  }
  console.log(`  ✓ ${created} etiquetas creadas/verificadas`);

  // 2. Obtener etiquetas recién creadas
  const tags = await prisma.menuItemTag.findMany({
    where:   { restaurantId: RESTAURANT_ID },
    orderBy: { orden: "asc" },
  });
  console.log("  Tags disponibles:", tags.map(t => `${t.emoji} ${t.nombre}`).join(" | "));

  // 3. Obtener todos los items del menú
  const categories = await prisma.menuCategory.findMany({
    where:   { restaurantId: RESTAURANT_ID },
    include: { items: { select: { id: true, name: true } } },
  });

  const allItems = categories.flatMap(c => c.items);
  console.log(`  Items en el menú: ${allItems.length}`);

  // 4. Asignar etiquetas al azar a ~60% de los items
  const tagMap: Record<string, string[]> = {
    // Reglas semi-lógicas según nombre del item
    "sushi":      ["Crudo", "Contiene Mariscos", "Frío"],
    "salmón":     ["Crudo", "Contiene Mariscos"],
    "tempura":    ["Frito", "Contiene Mariscos"],
    "gyoza":      ["Caliente", "Frito"],
    "ramen":      ["Caliente", "Picante Leve"],
    "picante":    ["Picante Medio"],
    "vegano":     ["Vegano"],
    "vegetarian": ["Vegetariano"],
    "bowl":       ["Caliente"],
    "california": ["Contiene Mariscos", "Frío"],
    "edamame":    ["Vegano", "Caliente"],
    "miso":       ["Caliente", "Sin Gluten"],
    "yakitori":   ["Caliente", "Sin Gluten"],
    "spicy":      ["Picante Fuerte"],
    "alitas":     ["Caliente", "Frito"],
    "entrante":   ["Caliente"],
    "promo":      [],
  };

  let assigned = 0;
  for (const item of allItems) {
    const nameLower = item.name.toLowerCase();

    // Determinar etiquetas aplicables
    let matchedTagNames: string[] = [];
    for (const [keyword, tagNames] of Object.entries(tagMap)) {
      if (nameLower.includes(keyword)) matchedTagNames.push(...tagNames);
    }

    // Si no coincide nada, asignar 1 etiqueta aleatoria al 40% de items
    if (matchedTagNames.length === 0 && Math.random() < 0.4) {
      const randomTag = tags[Math.floor(Math.random() * tags.length)];
      matchedTagNames = [randomTag.nombre];
    }

    // Deduplicar
    matchedTagNames = [...new Set(matchedTagNames)];
    if (matchedTagNames.length === 0) continue;

    // Encontrar IDs
    const tagIds = matchedTagNames
      .map(nombre => tags.find(t => t.nombre === nombre)?.id)
      .filter(Boolean) as string[];

    // Asignar (upsert)
    for (const tagId of tagIds) {
      try {
        await prisma.menuItemTagAssignment.upsert({
          where:  { menuItemId_tagId: { menuItemId: item.id, tagId } },
          update: {},
          create: { menuItemId: item.id, tagId },
        });
        assigned++;
      } catch { /* skip duplicates */ }
    }

    console.log(`  ${item.name}: [${matchedTagNames.join(", ")}]`);
  }

  console.log(`\n  ✓ ${assigned} asignaciones creadas`);
  console.log("🎉 Seed completado!");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
