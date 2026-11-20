import { NextResponse } from "next/server";
import { usdRates } from "@/lib/fx";

export async function GET(req: Request) {
  const to = (new URL(req.url).searchParams.get("to") ?? "USD").toUpperCase();
  const rates = await usdRates();
  return NextResponse.json({ currency: to, rate: rates[to] ?? null });
}
