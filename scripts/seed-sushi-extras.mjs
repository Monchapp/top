import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import "dotenv/config";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const SUSHI_CAT_ID = "cmmjy3aog0003cgij3beyxyq5";

// Delete existing extras
const deleted = await prisma.menuExtra.deleteMany({
  where: { categoryId: SUSHI_CAT_ID },
});
console.log(`Eliminados ${deleted.count} extras existentes`);

const extras = [
  { name: "Tempurizado", price: 1000 },
  { name: "Cobertura de aguacate", price: 1000 },
  { name: "Ahumado", price: 750 },
  { name: "Especial", price: 750 },
  { name: "Tempura", price: 750 },
  { name: "Empanizado", price: 750 },
  { name: "Picante", price: 350 },
  { name: "Tostado", price: 550 },
  { name: "Rojo", price: 600 },
  { name: "Cobertura Tempura", price: 1000 },
  { name: "Cobertura de Queso Crema", price: 750 },
  { name: "Salmón ahumado", price: 750 },
  { name: "Cobertura Plátano Maduro", price: 500 },
  { name: "Cobertura Panko con Queso Palmito Fundido", price: 1200 },
];

for (let i = 0; i < extras.length; i++) {
  const extra = extras[i];
  const created = await prisma.menuExtra.create({
    data: {
      categoryId: SUSHI_CAT_ID,
      name: extra.name,
      price: extra.price,
      sortOrder: i,
    },
  });
  console.log(`✓ ${created.name} +${created.price}`);
}

console.log(`\n✅ ${extras.length} extras insertados`);

await prisma.$disconnect();
await pool.end();
