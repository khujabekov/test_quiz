// Runs every migration plus the SQL tests on an in-memory Postgres (PGlite,
// real Postgres compiled to WebAssembly): no Docker or database server needed,
// and the Supabase project is never touched.
//   npm run test:db
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const root = join(import.meta.dirname, "..");
const migrations = join(root, "supabase/migrations");
const tests = join(root, "supabase/tests");
const sqlFiles = (dir, filter) => readdirSync(dir).filter((f) => f.endsWith(".sql") && filter(f)).sort();

const db = await PGlite.create();
async function run(dir, file, label) {
  process.stdout.write(`${label} ${file}\n`);
  try {
    await db.exec(readFileSync(join(dir, file), "utf8"));
  } catch (e) {
    console.error(`\n✗ ${file}: ${e.message}`);
    if (e.where) console.error(e.where);
    process.exit(1);
  }
}

await run(tests, "00_supabase_stub.sql", "setup  ");
for (const f of sqlFiles(migrations, () => true)) await run(migrations, f, "migrate");
for (const f of sqlFiles(tests, (f) => !f.startsWith("00_"))) await run(tests, f, "test   ");
console.log("\n✓ All database tests passed.");
await db.close();
