import { NextResponse } from "next/server";
import { supabase } from "../lib/supabase";

export async function GET() {
  const { data, error } = await supabase
    .from("expenses")
    .select("id, title, amount, type, category, date, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ expenses: data ?? [] });
}

export async function POST(request: Request) {
  const body = await request.json();
  const isoDate =
    typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
      ? body.date
      : new Date().toISOString().split("T")[0];

  const { data, error } = await supabase
    .from("expenses")
    .insert({
      title: String(body.title ?? "").trim(),
      amount: Number(body.amount),
      type: body.type === "income" ? "income" : "expense",
      category: String(body.category ?? "Other"),
      date: isoDate,
    })
    .select("id, title, amount, type, category, date, created_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ expense: data }, { status: 201 });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const { error } = await supabase.from("expenses").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}