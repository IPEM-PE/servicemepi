// Cria o primeiro usuário Administrador do Service MEPI.
// Uso: pnpm seed  (lê SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD do .env.local)
import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!url || !serviceKey || !email || !password) {
    console.error(
      "Defina NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SEED_ADMIN_EMAIL e SEED_ADMIN_PASSWORD em .env.local"
    );
    process.exit(1);
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log(`Criando administrador ${email}...`);

  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: "Administrador Service MEPI" },
  });

  if (error) {
    console.error("Erro ao criar usuário:", error.message);
    process.exit(1);
  }

  const userId = created.user!.id;

  const { data: adminRole } = await admin.from("roles").select("id").eq("name", "admin").single();
  if (!adminRole) {
    console.error("Papel 'admin' não encontrado — rode as migrações antes do seed.");
    process.exit(1);
  }

  await admin.from("user_roles").insert({ user_id: userId, role_id: adminRole.id });

  console.log("Administrador criado com sucesso.");
  console.log(`  E-mail: ${email}`);
  console.log(`  Senha:  ${password}`);
  console.log("O sistema vai pedir para trocar essa senha já no primeiro login.");
}

main();
