import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const DEMO_EMAIL = process.env.DEMO_EMAIL ?? "demo@restroagent.local";
const DEMO_PASSWORD = "demo-password-2024!";
const DEMO_RESTAURANT_ID = process.env.DEMO_RESTAURANT_ID ?? "cmmjy2tpq0002cgij3ij72gph";

export async function POST() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl) {
    return NextResponse.json({ error: "Not configured" }, { status: 500 });
  }

  // Use service role if available (can create users without email confirmation)
  const adminKey = serviceRoleKey || supabaseKey;
  if (!adminKey) {
    return NextResponse.json({ error: "Not configured" }, { status: 500 });
  }

  const supabase = createClient(supabaseUrl, adminKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Try sign in first
  const { data: signInData, error: signInError } =
    await supabase.auth.signInWithPassword({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
    });

  if (!signInError && signInData.session) {
    return NextResponse.json({
      access_token: signInData.session.access_token,
      refresh_token: signInData.session.refresh_token,
      restaurantId: DEMO_RESTAURANT_ID,
    });
  }

  // Create user if service role key available
  if (serviceRoleKey) {
    await supabase.auth.admin.createUser({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: "Usuario Demo" },
    });

    const { data: newSession, error: newError } =
      await supabase.auth.signInWithPassword({
        email: DEMO_EMAIL,
        password: DEMO_PASSWORD,
      });

    if (!newError && newSession.session) {
      return NextResponse.json({
        access_token: newSession.session.access_token,
        refresh_token: newSession.session.refresh_token,
        restaurantId: DEMO_RESTAURANT_ID,
      });
    }

    return NextResponse.json({ error: newError?.message }, { status: 500 });
  }

  // No service role key — try signUp with anon key (needs email confirmation disabled or auto-confirm)
  const { error: signUpError } = await supabase.auth.signUp({
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    options: { data: { full_name: "Usuario Demo" } },
  });

  if (signUpError) {
    return NextResponse.json({ error: signUpError.message }, { status: 500 });
  }

  // Try to sign in immediately (works if email confirmation is disabled)
  const { data: postSignUp, error: postSignUpError } =
    await supabase.auth.signInWithPassword({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
    });

  if (!postSignUpError && postSignUp.session) {
    return NextResponse.json({
      access_token: postSignUp.session.access_token,
      refresh_token: postSignUp.session.refresh_token,
      restaurantId: DEMO_RESTAURANT_ID,
    });
  }

  return NextResponse.json(
    { error: "Usuario demo creado pero necesita confirmar email. Deshabilita 'Confirm email' en Supabase > Auth > Providers, o agrega SUPABASE_SERVICE_ROLE_KEY al .env" },
    { status: 400 }
  );
}
