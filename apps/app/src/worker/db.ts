import * as schema from "@carga/db";
import { drizzle } from "drizzle-orm/d1";

export function criarDb(d1: D1Database) {
  return drizzle(d1, { schema });
}

export type Db = ReturnType<typeof criarDb>;
