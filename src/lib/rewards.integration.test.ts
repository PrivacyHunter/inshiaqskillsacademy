import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";

const url = process.env["SUPABASE_DB_URL"];
const sql = url ? postgres(url, { max: 1, prepare: false }) : null;
afterAll(async () => { await sql?.end(); });
async function rollback(run: (tx: postgres.TransactionSql) => Promise<void>) {
  if (!sql) throw new Error("Database connection required");
  const stop = new Error("rollback reward test");
  try { await sql.begin(async (tx) => { await run(tx); throw stop; }); }
  catch (e) { if (e !== stop) throw e; }
}
describe.skipIf(!url)("Installed reward rules", () => {
  it("students cannot modify balances or invoke privileged payout functions", async () => rollback(async (tx) => {
    const [row] = await tx`select has_table_privilege('authenticated','public.reward_wallets','UPDATE') as edit,has_function_privilege('authenticated','public.reward_request_for_user(uuid,bigint,text,numeric,numeric,date,text)','EXECUTE') as payout`;
    expect(row).toMatchObject({ edit: false, payout: false });
  }));
  it("first approved paid referral credits 10 percent only once", async () => rollback(async (tx) => {
    const ref = crypto.randomUUID();
    const [profile] = await tx`select id from public.profiles where id not in (select user_id from public.reward_wallets) limit 1`;
    if (!profile) throw new Error("Unused profile needed for isolated purchase test");
    const uid = String(profile['id']), course = crypto.randomUUID(), second = crypto.randomUUID();
    await tx`insert into public.reward_wallets(user_id) values(${ref})`;
    await tx`insert into public.reward_wallets(user_id,referred_by) values(${uid},${ref})`;
    await tx`insert into public.courses(id,title,slug,is_free,price,published) values(${course},'Reward test',${course},false,2000,true)`;
    await tx`insert into public.enrollments(user_id,course_id,status,amount,approved_by) values(${uid},${course},'approved',2000,${uid})`;
    await tx`insert into public.courses(id,title,slug,is_free,price,published) values(${second},'Second reward test',${second},false,3000,true)`;
    await tx`insert into public.enrollments(user_id,course_id,status,amount,approved_by) values(${uid},${second},'approved',3000,${uid})`;
    const [wallet] = await tx`select balance from public.reward_wallets where user_id=${ref}`;
    expect(Number(wallet?.['balance'])).toBe(200000);
  }));
});