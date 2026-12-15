import { createPublicKey, verify } from "node:crypto";
import { address, getAddressEncoder } from "@solana/kit";
import { book } from "../../../modules/circles/utils/interest-book.ts";
import { invitation } from "../../../modules/circles/utils/interest.ts";
import { env } from "../../../lib/env.ts";

const fail = (status: number) => Response.json({ error: "Search unavailable" }, { status });

export async function POST(request: Request) {
  if (env.cluster !== "devnet") return fail(404);
  const raw = await request.text();
  if (raw.length > 1024) return fail(413);
  try {
    const { ticket, owner, signature, token, action, matchId, closesAt, from, to, usd } = JSON.parse(raw);
    if (action === "request") {
      if (!Number.isFinite(usd) || usd < 1 || usd > 1_000_000) return fail(400);
      const issued = book.issue({ from, to, usd: Math.floor(usd * 100) / 100 }, Date.now());
      return issued ? Response.json(issued) : fail(400);
    }
    if (action === "join") {
      const entry = book.lookup(ticket);
      if (!entry || entry.expires <= Date.now()) return fail(410);
      const bytes = getAddressEncoder().encode(address(owner));
      const key = createPublicKey({
        key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(bytes)]),
        format: "der",
        type: "spki",
      });
      if (!verify(null, Buffer.from(invitation(entry)), key, Buffer.from(signature, "base64")))
        return fail(403);
      const result = book.join(entry, owner, Date.now());
      return result ? Response.json(result) : fail(410);
    }
    if (typeof token !== "string") return fail(400);
    if (action === "submitted") {
      const ok = book.submitted(token, matchId, closesAt, Date.now());
      return ok ? Response.json({ ok }) : fail(410);
    }
    if (action === "leave") {
      book.leave(token);
      return Response.json({ ok: true });
    }
    if (action !== "poll") return fail(400);
    const result = book.poll(token, Date.now());
    return result ? Response.json(result) : fail(410);
  } catch {
    return fail(400);
  }
}
