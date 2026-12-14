"use server";

import { createHash, randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { requireUser } from "@/lib/session";

export type NewKey = { ok: true; token: string } | { ok: false } | null;

/** Creates a personal API key. The key is returned once; only its hash is stored. */
export async function createApiKey(_prev: NewKey, formData: FormData): Promise<NewKey> {
  const name = String(formData.get("name") ?? "").trim().slice(0, 60) || "Apple Pay";
  const token = `ld_${randomBytes(24).toString("base64url")}`;
  const hash = createHash("sha256").update(token, "utf8").digest("hex");

  const { supabase } = await requireUser();
  const { error } = await supabase.from("api_tokens").insert({ name, token_hash: hash });
  if (error) return { ok: false };

  refresh();
  return { ok: true, token };
}

export async function revokeApiKey(id: string) {
  const { supabase } = await requireUser();
  await supabase.from("api_tokens").delete().eq("id", id);
  refresh();
}
