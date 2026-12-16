// Bazaning nusxasini backups/ papkasiga saqlaydi, oxirgi 30 tasini qoldiradi.
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const CONTAINER = process.env.DB_CONTAINER || "studio-crm-db";
const DB = process.env.DB_NAME || "studio_crm";
const KEEP = 30;

const dir = path.join(__dirname, "..", "backups");
fs.mkdirSync(dir, { recursive: true });

const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const file = path.join(dir, "studio_crm_" + stamp + ".sql");
const out = fs.createWriteStream(file);

const dump = spawn("docker", ["exec", CONTAINER, "pg_dump", "-U", "postgres", DB]);
dump.stdout.pipe(out);

let err = "";
dump.stderr.on("data", (d) => (err += d));

dump.on("error", (e) => {
  console.error("Docker topilmadi yoki ishlamayapti:", e.message);
  process.exit(1);
});

out.on("close", () => {
  dump.on("close", (code) => {
    const size = fs.existsSync(file) ? fs.statSync(file).size : 0;
    if (code !== 0 || size < 1000) {
      fs.rmSync(file, { force: true });
      console.error("Zaxira nusxa olinmadi.", err || "Chiqish kodi: " + code);
      process.exit(1);
    }

    const all = fs
      .readdirSync(dir)
      .filter((f) => f.startsWith("studio_crm_") && f.endsWith(".sql"))
      .sort();
    for (const f of all.slice(0, Math.max(0, all.length - KEEP))) {
      fs.rmSync(path.join(dir, f));
    }
    console.log("Zaxira nusxa tayyor: " + file + " (" + Math.round(size / 1024) + " KB)");
  });
});
