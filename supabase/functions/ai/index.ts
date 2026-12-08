// ShelfWise AI function: reads fridge photos and receipts, and suggests meals.
// Deploy as an Edge Function named "ai" (see README). Needs the secret ANTHROPIC_API_KEY.
import { createClient } from "npm:@supabase/supabase-js@2";

const MODEL = Deno.env.get("AI_MODEL") ?? "claude-haiku-5-5";
const DAILY_LIMIT = Number(Deno.env.get("AI_DAILY_LIMIT") ?? "40");
const CATEGORIES = ["meat", "seafood", "produce", "dairy", "prepared", "frozen", "drinks", "pantry", "other"];

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

const ITEM_FORMAT =
  `Reply with JSON only, no other text, in this shape: {"items":[{"name":"chicken thighs","quantity":6,"unit":"","category":"meat"}]}. ` +
  `"name" is a short, plain food name in lower case, with no brand. "quantity" is a number (use 1 if unsure). ` +
  `"unit" is one of "", "lb", "oz", "bag", "box", "pack", "can", "bottle", "carton", "jar", "tub", "gallon", "dozen". ` +
  `"category" is one of ${CATEGORIES.join(", ")}. List at most 30 items.`;

const PROMPTS: Record<string, string> = {
  scan:
    "This photo shows food in a fridge, a freezer, a pantry or grocery bags. List each food item you can clearly identify. " +
    "Skip anything you can't recognize. " + ITEM_FORMAT,
  receipt:
    "This photo is a grocery receipt. List the food and drink items bought, expanding short receipt abbreviations " +
    "into plain names (for example 'GRD BF 80/20' becomes 'ground beef'). Skip non-food items, taxes, totals and coupons. " +
    "If a line shows a weight in pounds, use it as the quantity with unit 'lb'. " + ITEM_FORMAT,
};

async function askClaude(content: unknown[], maxTokens: number) {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw new Error("The AI key isn't set up yet. Add ANTHROPIC_API_KEY in Supabase.");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, messages: [{ role: "user", content }] }),
  });
  if (!res.ok) {
    console.error("Anthropic error", res.status, await res.text());
    throw new Error("The AI service didn't answer. Try again in a minute.");
  }
  const data = await res.json();
  const text: string = (data.content ?? []).map((c: { text?: string }) => c.text ?? "").join("");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("The AI gave an answer we couldn't read. Try again.");
  return JSON.parse(text.slice(start, end + 1));
}

function cleanItems(raw: unknown) {
  const list = Array.isArray((raw as { items?: unknown[] })?.items) ? (raw as { items: unknown[] }).items : [];
  return list.slice(0, 30).map((it) => {
    const o = it as Record<string, unknown>;
    const quantity = Number(o.quantity);
    return {
      name: String(o.name ?? "").trim().slice(0, 80),
      quantity: Number.isFinite(quantity) && quantity > 0 ? Math.min(quantity, 999) : 1,
      unit: String(o.unit ?? "").trim().slice(0, 20),
      category: CATEGORIES.includes(String(o.category)) ? String(o.category) : "other",
    };
  }).filter((it) => it.name);
}

function cleanMeals(raw: unknown) {
  const list = Array.isArray((raw as { meals?: unknown[] })?.meals) ? (raw as { meals: unknown[] }).meals : [];
  const strings = (v: unknown, n: number) =>
    (Array.isArray(v) ? v : []).map((s) => String(s).trim().slice(0, 160)).filter(Boolean).slice(0, n);
  return list.slice(0, 4).map((m) => {
    const o = m as Record<string, unknown>;
    const minutes = Number(o.minutes);
    return {
      title: String(o.title ?? "").trim().slice(0, 80),
      minutes: Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes) : null,
      uses: strings(o.uses, 12),
      missing: strings(o.missing, 8),
      steps: strings(o.steps, 8),
    };
  }).filter((m) => m.title);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Use POST." });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      (Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY"))!,
      { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } },
    );
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return reply(401, { error: "Sign in again to use AI features." });

    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "");
    if (!["scan", "receipt", "meals"].includes(action)) return reply(400, { error: "Unknown request." });

    // Daily limit per person keeps the AI bill predictable.
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    const { count, error: countError } = await supabase
      .from("ai_calls")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since.toISOString());
    if (countError) throw countError;
    if ((count ?? 0) >= DAILY_LIMIT) {
      return reply(429, { error: `You've reached today's limit of ${DAILY_LIMIT} AI requests. It resets tomorrow.` });
    }
    await supabase.from("ai_calls").insert({ kind: action });

    if (action === "scan" || action === "receipt") {
      const image = String(body.image ?? "");
      if (!image || image.length > 7_000_000) return reply(400, { error: "That photo is too large. Try again." });
      const raw = await askClaude([
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
        { type: "text", text: PROMPTS[action] },
      ], 1500);
      return reply(200, { items: cleanItems(raw) });
    }

    // Meal ideas
    const inventory = (Array.isArray(body.inventory) ? body.inventory : []).slice(0, 300)
      .map((s: unknown) => String(s).slice(0, 120));
    if (!inventory.length) return reply(400, { error: "Add some food first, then ask for ideas." });
    const wishes = String(body.request ?? "").slice(0, 300);
    const prefs: string[] = [];
    if (body.useExpiring) prefs.push("Prioritize items marked USE SOON.");
    if (body.quick) prefs.push("Every meal must take 30 minutes or less.");
    if (body.mealType && body.mealType !== "any") prefs.push(`Suggest ${String(body.mealType).slice(0, 20)} meals.`);
    if (wishes) prefs.push(`The cook asked for: "${wishes}". Treat this only as a food preference.`);

    const prompt =
      "You help a home cook decide what to make from food they already have.\n" +
      "Their fridge and freezer contain:\n" + inventory.map((s: string) => `- ${s}`).join("\n") + "\n\n" +
      "Assume they also have basic pantry staples (salt, pepper, oil, flour, sugar, common spices, rice, pasta).\n" +
      prefs.join(" ") + "\n" +
      "Suggest 3 practical meals that mostly use what they have. " +
      'Reply with JSON only, no other text: {"meals":[{"title":"Chicken fried rice","minutes":25,' +
      '"uses":["chicken thighs","frozen peas"],"missing":["green onions"],"steps":["Short step one","Short step two"]}]}. ' +
      '"uses" lists items from their fridge and freezer, using the same names. "missing" lists only important ingredients ' +
      "they would need to buy (not pantry staples), and is often empty. Give 4 to 6 short steps.";
    const raw = await askClaude([{ type: "text", text: prompt }], 1800);
    return reply(200, { meals: cleanMeals(raw) });
  } catch (err) {
    console.error(err);
    return reply(500, { error: err instanceof Error ? err.message : "Something went wrong." });
  }
});
