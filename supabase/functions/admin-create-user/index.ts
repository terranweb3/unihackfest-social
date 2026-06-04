import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

type AppRole = "admin" | "partner"

type CreateUserPayload = {
  email?: string
  password?: string
  full_name?: string
  app_role?: AppRole
  primary_partner_id?: string | null
  role_label_id?: string | null
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  })
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405)
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: "Supabase function environment is incomplete" }, 500)
  }

  const authorization = request.headers.get("Authorization")
  if (!authorization) {
    return json({ error: "Missing authorization header" }, 401)
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
  })
  const serviceClient = createClient(supabaseUrl, serviceRoleKey)

  const {
    data: { user: currentUser },
    error: authError,
  } = await userClient.auth.getUser()

  if (authError || !currentUser) {
    return json({ error: "Invalid session" }, 401)
  }

  const { data: currentProfile, error: profileError } = await serviceClient
    .from("profiles")
    .select("app_role")
    .eq("id", currentUser.id)
    .maybeSingle()

  if (profileError) {
    return json({ error: profileError.message }, 500)
  }

  if (currentProfile?.app_role !== "admin") {
    return json({ error: "Only admins can create users" }, 403)
  }

  let payload: CreateUserPayload
  try {
    payload = await request.json()
  } catch {
    return json({ error: "Invalid JSON body" }, 400)
  }

  const email = payload.email?.trim().toLowerCase()
  const password = payload.password ?? ""
  const appRole = payload.app_role ?? "partner"
  const fullName = payload.full_name?.trim() || null
  const primaryPartnerId = payload.primary_partner_id || null
  const roleLabelId = payload.role_label_id || null

  if (!email || !password) {
    return json({ error: "Email and password are required" }, 400)
  }

  if (!["admin", "partner"].includes(appRole)) {
    return json({ error: "Invalid app role" }, 400)
  }

  if (password.length < 6) {
    return json({ error: "Password must be at least 6 characters" }, 400)
  }

  if (roleLabelId && !primaryPartnerId) {
    return json({ error: "Role label requires a primary partner" }, 400)
  }

  const { data: authData, error: createError } =
    await serviceClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
      },
    })

  if (createError || !authData.user) {
    return json({ error: createError?.message ?? "Unable to create user" }, 400)
  }

  const profilePayload = {
    email,
    full_name: fullName,
    app_role: appRole,
    primary_partner_id: primaryPartnerId,
  }
  const { error: updateProfileError } = await serviceClient
    .from("profiles")
    .update(profilePayload)
    .eq("id", authData.user.id)

  if (updateProfileError) {
    return json({ error: updateProfileError.message }, 500)
  }

  if (primaryPartnerId) {
    const { error: membershipError } = await serviceClient
      .from("partner_memberships")
      .upsert(
        {
          user_id: authData.user.id,
          partner_id: primaryPartnerId,
          role_label_id: roleLabelId,
          is_primary: true,
        },
        { onConflict: "user_id,partner_id" }
      )

    if (membershipError) {
      return json({ error: membershipError.message }, 500)
    }
  }

  return json({ id: authData.user.id, email })
})
