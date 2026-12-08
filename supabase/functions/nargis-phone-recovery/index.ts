import { recoveryHandler } from "./handler.mjs";
Deno.serve(recoveryHandler({base:Deno.env.get("SUPABASE_URL"),serviceKey:Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}));
