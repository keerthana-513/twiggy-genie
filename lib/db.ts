import pg from "pg";

// One shared pool, so we do not open a new connection on every request.
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

// Always pass values through `params` ($1, $2). This blocks SQL injection.
export async function query<T extends pg.QueryResultRow>(sql: string, params: unknown[] = []) {
  const result = await pool.query<T>(sql, params);
  return result.rows;
}
