// Cria o primeiro usuário Administrador do Service MEPI.
// Uso: pnpm seed  (lê SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD do .env.local)
import { config } from "dotenv";
config({ path: ".env.local" });
import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;

  const missing = Object.entries({
    NEXT_PUBLIC_SUPABASE_URL: url,
    SUPABASE_SERVICE_ROLE_KEY: serviceKey,
    SEED_ADMIN_EMAIL: email,
    SEED_ADMIN_PASSWORD: password,
  })
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missing.length > 0) {
    console.error(`Faltando em .env.local: ${missing.join(", ")}`);
    console.error("Confira se o arquivo .env.local existe na raiz do projeto e se essas variáveis estão preenchidas.");
    process.exit(1);
    return;
  }

  const admin = createClient(url as string, serviceKey as string, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const adminEmail = email as string;
  const adminPassword = password as string;

  console.log(`Criando administrador ${adminEmail}...`);

  const { data: created, error } = await admin.auth.admin.createUser({
    email: adminEmail,
    password: adminPassword,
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
  console.log(`  E-mail: ${adminEmail}`);
  console.log(`  Senha:  ${adminPassword}`);
  console.log("O sistema vai pedir para trocar essa senha já no primeiro login.");
}

main();
