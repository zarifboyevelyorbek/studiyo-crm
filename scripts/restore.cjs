// Zaxira nusxadan tiklaydi. DIQQAT: bazadagi hozirgi ma'lumotlar o'chadi.
// Ishlatish: node scripts/restore.cjs backups/studio_crm_2026-12-14-22-00.sql --yes
const fs = require("fs");
const { spawnSync } = require("child_process");

const CONTAINER = process.env.DB_CONTAINER || "studio-crm-db";
const DB = process.env.DB_NAME || "studio_crm";
const file = process.argv[2];

if (!file || !fs.existsSync(file)) {
  console.error("Ishlatish: node scripts/restore.cjs backups/<fayl>.sql --yes");
  process.exit(1);
}
if (!process.argv.includes("--yes")) {
  console.error(
    "Bu amal bazadagi HAMMA hozirgi ma'lumotni o'chirib, nusxadagisini tiklaydi.\nTasdiqlash uchun buyruq oxiriga --yes qo'shing.",
  );
  process.exit(1);
}

function run(args, input) {
  const r = spawnSync("docker", args, { input, maxBuffer: 1024 * 1024 * 1024 });
  if (r.status !== 0) {
    console.error(String(r.stderr || r.error));
    process.exit(1);
  }
}

run(["exec", CONTAINER, "psql", "-U", "postgres", "-d", DB, "-c", "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"]);
run(["exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", DB], fs.readFileSync(file));
console.log("Tiklandi: " + file);
