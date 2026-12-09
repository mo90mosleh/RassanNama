import {createSignInHandler} from './handler.ts';

Deno.serve(createSignInHandler({
  url:Deno.env.get('SUPABASE_URL') ?? '',
  publishableKey:Deno.env.get('SUPABASE_ANON_KEY') ?? '',
  serviceKey:Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  allowedOrigins:(Deno.env.get('RASSAN_PORTAL_ORIGINS') ?? '').split(',').map(origin=>origin.trim()).filter(Boolean),
}));
