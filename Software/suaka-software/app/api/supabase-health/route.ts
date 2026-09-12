import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export async function GET() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json(
      { ok: false, error: "Supabase environment variables are not configured." },
      { status: 500 },
    );
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const { error } = await supabase.auth.getSession();

    if (error) {
      return NextResponse.json(
        { ok: false, error: "Supabase connection responded with an error." },
        { status: 502 },
      );
    }

    return NextResponse.json({ ok: true, service: "supabase", message: "Connection is available." });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Supabase connection could not be established." },
      { status: 502 },
    );
  }
}
