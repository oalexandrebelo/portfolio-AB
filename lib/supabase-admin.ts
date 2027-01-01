import { createClient } from "@supabase/supabase-js";

// Service role client — bypasses RLS, only used in API routes
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

let instance: ReturnType<typeof createClient> | undefined;
function getClient() {
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error("Supabase indisponível neste ambiente");
  }
  return instance ??= createClient(supabaseUrl, supabaseServiceKey, { auth: { autoRefreshToken: false, persistSession: false } });
}

// A prévia pode ser compilada sem copiar credenciais de produção para outro ambiente.
export const supabaseAdmin = new Proxy({} as ReturnType<typeof createClient>, {
  get(_target, property) {
    const db = getClient();
    const value = Reflect.get(db, property, db);
    return typeof value === "function" ? value.bind(db) : value;
  },
});
