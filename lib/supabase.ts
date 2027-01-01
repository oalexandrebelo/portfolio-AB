import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

let instance: ReturnType<typeof createClient> | undefined;
function getClient() {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Supabase indisponível neste ambiente");
  }
  return instance ??= createClient(supabaseUrl, supabaseAnonKey);
}

// A prévia pode ser compilada sem copiar credenciais de produção para outro ambiente.
export const supabase = new Proxy({} as ReturnType<typeof createClient>, {
  get(_target, property) {
    const db = getClient();
    const value = Reflect.get(db, property, db);
    return typeof value === "function" ? value.bind(db) : value;
  },
});
