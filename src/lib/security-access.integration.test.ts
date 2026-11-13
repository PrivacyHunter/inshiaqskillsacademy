import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";

const databaseUrl = process.env["SUPABASE_DB_URL"];
const sql = databaseUrl ? postgres(databaseUrl, { max: 1, prepare: false }) : null;
afterAll(async () => { await sql?.end(); });

async function rolledBack(run: (tx: postgres.TransactionSql) => Promise<void>) {
  if (!sql) throw new Error("SUPABASE_DB_URL is required for access tests");
  const rollback = new Error("rollback test fixtures");
  try {
    await sql.begin(async (tx) => { await run(tx); throw rollback; });
  } catch (error) { if (error !== rollback) throw error; }
}

describe.skipIf(!databaseUrl)("live security access policies", () => {
  it("anonymous visitors only see public settings, never internal or ad settings", async () => {
    await rolledBack(async (tx) => {
      await tx`insert into public.site_settings (key,value) values ('security_test_internal','private')`;
      const [policy] = await tx`select qual from pg_policies where schemaname='public' and policyname='Public site display settings'`;
      if (!policy || typeof policy["qual"] !== "string") throw new Error("Settings policy missing");
      const rows = await tx.unsafe(`select key from public.site_settings where ${policy["qual"]}`);
      const keys = rows.map((row) => row["key"]);
      expect(keys).toContain("courses_notice");
      expect(keys).toContain("certificate_delivery");
      expect(keys).not.toContain("security_test_internal");
      expect(keys).not.toContain("ad_videos");
      expect(keys).not.toContain("approved_message");
    });
  });

  it("accepts valid contact submissions but rejects invalid content and forged metadata", async () => {
    await rolledBack(async (tx) => {
      const [policy] = await tx`select with_check from pg_policies where schemaname='public' and policyname='Validated public contact submissions'`;
      if (!policy || typeof policy["with_check"] !== "string") throw new Error("Contact policy missing");
      const valid = async (name: string, email: string, message: string, isRead: boolean) => {
        const [result] = await tx.unsafe(`select (${policy["with_check"]}) as valid from (select $1::text as name,$2::text as email,''::text as subject,$3::text as message,$4::boolean as is_read) contact_messages`, [name,email,message,isRead]);
        return result?.["valid"];
      };
      expect(await valid('Security test','security-test@example.org','Valid test message',false)).toBe(true);
      expect(await valid('A','not-an-email','bad',false)).toBe(false);
      expect(await valid('Security test','security-test@example.org','Valid test message',true)).toBe(false);
      const [grants] = await tx`select has_column_privilege('anon','public.contact_messages','name','INSERT') as submit, has_column_privilege('anon','public.contact_messages','is_read','INSERT') as metadata, has_table_privilege('anon','public.contact_messages','SELECT') as read`;
      expect(grants).toMatchObject({ submit: true, metadata: false, read: false });
    });
  });

  it("only permits exact saved paid lectures for approved, unexpired enrolled students", async () => {
    await rolledBack(async (tx) => {
      const [profile] = await tx`select id from public.profiles limit 1`;
      if (!profile) throw new Error("An existing profile is required");
      const userId = String(profile["id"]);
      const [policy] = await tx`select qual from pg_policies where schemaname='storage' and policyname='Students read authorized lecture videos'`;
      if (!policy || typeof policy["qual"] !== "string") throw new Error("Lecture policy is missing");
      // The migration connection cannot enter managed auth roles/schema. Evaluate
      // the installed policy with an explicit caller UUID; browser checks cover auth.
      const allowed = async (path: string) => {
        const expression = policy["qual"].replace(/auth\.uid\(\)/g, "current_setting('request.jwt.claim.sub')::uuid").replace(/\bbucket_id\b/g, "'lecture-videos'").replace(/(?:storage\.)?objects\.name|\bname\b/g, "'" + path + "'");
        const [result] = await tx.unsafe(`select (${expression}) as allowed`);
        return result?.["allowed"];
      };
      for (const scenario of ['approved','expired','unpublished','unlinked']) {
        const courseId = crypto.randomUUID();
        const path = `${courseId}/security-test.mp4`;
        await tx`insert into public.courses (id,title,slug,is_free,price,published) values (${courseId},'Security test',${`security-test-${courseId}`},false,100,${scenario !== 'unpublished'})`;
        await tx`insert into public.lectures (course_id,title,video_url,is_preview) values (${courseId},'Security lecture',${scenario === 'unlinked' ? null : `storage:${path}`},false)`;
        await tx`insert into public.enrollments (user_id,course_id,status,access_expires_at) values (${userId},${courseId},'approved',${new Date(Date.now() + (scenario === 'expired' ? -86400000 : 86400000))})`;
        await tx`select set_config('request.jwt.claim.sub',${crypto.randomUUID()},true)`;
        expect(await allowed(path)).toBe(false);
        await tx`select set_config('request.jwt.claim.sub',${userId},true)`;
        expect(await allowed(path)).toBe(scenario === 'approved');
      }
    });
  });
});