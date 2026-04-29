/**
 * Script para crear usuario administrador y asignarle el restaurante Taiko.
 * Uso: node scripts/create-admin.mjs [email] [password] [nombre]
 *
 * Defaults:
 *   email:    admin@restroagent.local
 *   password: admin2024!
 *   nombre:   Administrador
 */

import { createClient } from "@supabase/supabase-js";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import "dotenv/config";

const ADMIN_EMAIL    = process.argv[2] ?? "admin@restroagent.local";
const ADMIN_PASSWORD = process.argv[3] ?? "admin2024!";
const ADMIN_NAME     = process.argv[4] ?? "Administrador";
const RESTAURANT_ID  = process.env.DEMO_RESTAURANT_ID ?? "cmmjy2tpq0002cgij3ij72gph";

const supabaseUrl      = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey   = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error("❌  Falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env");
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});
const adapter = new PrismaPg(pool);
const prisma  = new PrismaClient({ adapter });

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

console.log(`\n🔧  Creando usuario admin: ${ADMIN_EMAIL}\n`);

// 1. Crear (o reutilizar) usuario en Supabase Auth
let supabaseUserId;

const { data: existing } = await supabase.auth.admin.listUsers();
const found = existing?.users?.find((u) => u.email === ADMIN_EMAIL);

if (found) {
  console.log("ℹ️  El usuario ya existe en Supabase Auth — reutilizando.");
  supabaseUserId = found.id;
} else {
  const { data: created, error: createErr } = await supabase.auth.admin.createUser({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: ADMIN_NAME },
  });

  if (createErr) {
    console.error("❌  Error creando usuario en Supabase:", createErr.message);
    await pool.end();
    process.exit(1);
  }

  supabaseUserId = created.user.id;
  console.log("✅  Usuario creado en Supabase Auth:", supabaseUserId);
}

// 2. Crear (o upsert) registro en Prisma
const prismaUser = await prisma.user.upsert({
  where: { supabaseId: supabaseUserId },
  update: { name: ADMIN_NAME },
  create: {
    supabaseId: supabaseUserId,
    email: ADMIN_EMAIL,
    name: ADMIN_NAME,
    avatarUrl: null,
  },
});

console.log("✅  Usuario en base de datos:", prismaUser.id);

// 3. Transferir propiedad del restaurante Taiko
const restaurant = await prisma.restaurant.findUnique({
  where: { id: RESTAURANT_ID },
  select: { id: true, name: true, ownerId: true },
});

if (!restaurant) {
  console.error(`❌  Restaurante ${RESTAURANT_ID} no encontrado.`);
} else {
  await prisma.restaurant.update({
    where: { id: RESTAURANT_ID },
    data: { ownerId: prismaUser.id },
  });
  console.log(`✅  Restaurante "${restaurant.name}" transferido al admin.`);
}

await pool.end();

console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅  Admin listo. Iniciá sesión con:

   Email:      ${ADMIN_EMAIL}
   Contraseña: ${ADMIN_PASSWORD}

   URL: http://localhost:3000/login
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);
