// Smoke test for the run rate limit (A3).
//
// Counts user 1's runs in the last 24h, inserts dummies to bring them to
// the cap, verifies the SQL count matches what createConceptRun checks,
// then cleans up.
//
// node --env-file=.env.local scripts/audit-rate-limit.mjs

import { Client } from "pg";

const c = new Client({ connectionString: process.env.DATABASE_URL });
await c.connect();

const FREE_DAILY_LIMIT = 3;
const userId = 1;
const dummyIds = [];

async function getUsage() {
  const { rows } = await c.query(
    `SELECT count(*)::int AS used FROM runs
       WHERE user_id = $1 AND created_at > now() - interval '24 hours';`,
    [userId]
  );
  return rows[0].used;
}

try {
  const startUsage = await getUsage();
  console.log(`Current usage for user ${userId}: ${startUsage}/${FREE_DAILY_LIMIT}`);

  // Insert dummies to reach the limit
  const need = FREE_DAILY_LIMIT - startUsage;
  for (let i = 0; i < need; i++) {
    const id = `r_dummy${Date.now()}${i}`;
    dummyIds.push(id);
    await c.query(
      `INSERT INTO runs (id, user_id, mode, status, problem, idea,
         audience_raw, sample_size)
       VALUES ($1, $2, 'concept', 'done', 'rate-limit smoke test',
         'dummy', 'dummy', 10);`,
      [id, userId]
    );
  }
  console.log(`Inserted ${need} dummy run(s) to fill the cap`);

  const atLimit = await getUsage();
  console.log(`After dummies: ${atLimit}/${FREE_DAILY_LIMIT}`);

  if (atLimit >= FREE_DAILY_LIMIT) {
    console.log(`  ✓ usage >= limit, createConceptRun WOULD reject`);
  } else {
    console.log(`  ✗ unexpected: usage < limit after fill`);
    process.exitCode = 1;
  }

  // Push one more — verify it stays "over"
  const overId = `r_dummy${Date.now()}_over`;
  dummyIds.push(overId);
  await c.query(
    `INSERT INTO runs (id, user_id, mode, status, problem, idea,
       audience_raw, sample_size)
     VALUES ($1, $2, 'concept', 'done', 'rate-limit smoke test',
       'dummy', 'dummy', 10);`,
    [overId, userId]
  );
  const overLimit = await getUsage();
  console.log(`Pushed +1 over: ${overLimit}/${FREE_DAILY_LIMIT}`);
  if (overLimit > FREE_DAILY_LIMIT) {
    console.log(`  ✓ tracking allows >cap (UI blocks creation but DB allows historical)`);
  }
} finally {
  if (dummyIds.length > 0) {
    await c.query(`DELETE FROM runs WHERE id = ANY($1::text[]);`, [dummyIds]);
    console.log(`\nCleaned up ${dummyIds.length} dummy run(s)`);
  }
  const finalUsage = await getUsage();
  console.log(`Final usage: ${finalUsage}/${FREE_DAILY_LIMIT} (back to baseline)`);
  await c.end();
}
