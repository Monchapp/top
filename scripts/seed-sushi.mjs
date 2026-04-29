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

const RESTAURANT_ID = "cmmjy2tpq0002cgij3ij72gph";

// Get sushi category
const cats = await prisma.menuCategory.findMany({
  where: { restaurantId: RESTAURANT_ID },
  select: { id: true, name: true },
});
console.log("Categorias:", cats);

const sushiCat = cats.find((c) => c.name.toLowerCase() === "sushi");
if (!sushiCat) {
  console.error("No se encontro la categoria sushi");
  process.exit(1);
}

console.log("Sushi category ID:", sushiCat.id);

const items = [
  { name: "Alaska", price: 5950, description: "Cobertura de aguacate, salmón fresco, pepino y queso crema." },
  { name: "California", price: 3950, description: "Palito de cangrejo, aguacate, spicy mayo, pepino y ajonjolí." },
  { name: "Tuna", price: 4750, description: "Atún curado, aguacate, pepino y spicy mayo. Cobertura de ajonjolí." },
  { name: "Dragon", price: 5950, description: "Cobertura de aguacate, camarones tempura, zanahoria, pepino, una pizca de picante y ajonjolí." },
  { name: "Rainbow", price: 5750, description: "Cobertura de aguacate, salmón y atún. Palito de cangrejo, pepino, spicy mayo y más aguacate." },
  { name: "Salmon Skin", price: 4750, description: "Piel de salmón tempurizada, aguacate, salsa de anguila, queso crema y ajonjolí." },
  { name: "Tori", price: 5250, description: "Pollo tempura, aguacate, cebollino y cobertura crujiente de panko. Bañado en salsa mostaza miel." },
  { name: "Sake", price: 4950, description: "Salmón curado, aguacate, pepino y spicy mayo. Cobertura de ajonjolí." },
  { name: "Salvaje", price: 7250, description: "Mitad tempura y mitad con ajonjolí. Aguacate, queso crema y pepino. Cubierto con dados de salmón, atún o pollo crispy teriyaki y cebollino." },
  { name: "Caribeño", price: 5500, description: "Camarones con cobertura crujiente de coco, miel naranjibre, plátano maduro, aguacate y una pizca de picante. Cobertura de chips de plátano verde." },
  { name: "Baby", price: 5750, description: "Rollos baby con cobertura crispy rellenos de queso crema, aguacate y pepino. Coronados con dados de pollo teriyaki o camarones al ajillo." },
  { name: "Tico", price: 4500, description: "Cobertura de plátano maduro. Relleno con queso crema, queso palmito y crujiente culantro coyote tempurizado." },
  { name: "Sakebi", price: 6750, description: "Camarones tempura, salmón ahumado y queso crema con sabor a albahaca. Roll con cobertura crujiente de panko." },
  { name: "Maroma", price: 6500, description: "Camarones empanizados con panko, aguacate, queso mozzarella. Cobertura de atún y queso crema con cebollino." },
  { name: "Smoked", price: 6750, description: "Salmón ahumado, aguacate, cebollino y jengibre rosado. Roll con cobertura de ajonjolí flameado y ahumado." },
  { name: "Nevado", price: 4750, description: "Cobertura de queso crema. Palito de cangrejo, pepino, una pizca de spicy mayo y aguacate." },
];

// Delete existing items in sushi category first
const deleted = await prisma.menuItem.deleteMany({
  where: { categoryId: sushiCat.id },
});
console.log(`Eliminados ${deleted.count} items existentes`);

// Insert all items
for (let i = 0; i < items.length; i++) {
  const item = items[i];
  const created = await prisma.menuItem.create({
    data: {
      categoryId: sushiCat.id,
      name: item.name,
      price: item.price,
      description: item.description,
      sortOrder: i,
    },
  });
  console.log(`✓ ${created.name} - ${created.price}`);
}

console.log(`\n✅ ${items.length} platos insertados en la categoria sushi`);

await prisma.$disconnect();
await pool.end();
