import { openDb, migrate } from "./db";
import { ROLES } from "./auth";

// الاستخدام: npm run grant -- you@example.com admin
const [cmd, email, role] = process.argv.slice(2);
if (cmd !== "grant" || !email || !role || !ROLES.includes(role as never)) {
  console.error(`الاستخدام: npm run grant -- <email> <${ROLES.join("|")}>`);
  process.exit(1);
}
const db = await openDb();
await migrate(db);
const rows = await db.query(`update users set role=$2 where email=$1 returning id`, [email.toLowerCase(), role]);
console.log(rows.length ? `تم منح ${email} دور ${role}.` : `لا يوجد حساب بالبريد ${email}.`);
await db.close();
