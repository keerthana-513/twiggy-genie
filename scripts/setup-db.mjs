// Creates the tables. Safe to run more than once.
import { readFileSync } from "node:fs";
import pg from "pg";

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query(readFileSync("db/schema.sql", "utf8"));
await client.end();
console.log("Database ready");
