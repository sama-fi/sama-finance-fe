import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { getAddressDecoder } from "@solana/kit";
import { invitation } from "./interest.ts";

test("two signed Devnet interests share a capped match, reject altered terms and replay", async () => {
  process.env.NEXT_PUBLIC_CLUSTER = "devnet";
  const { POST } = await import("../../../app/api/circle-match/route.ts");
  const post = (payload) =>
    POST(
      new Request("http://localhost/api/circle-match", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    );
  async function join(from, to, usd) {
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    const owner = getAddressDecoder().decode(publicKey.export({ format: "der", type: "spki" }).subarray(-32));
    const ticket = await (await post({ action: "request", from, to, usd })).json();
    const signed = (terms) => ({
      action: "join",
      owner,
      ticket: ticket.id,
      signature: sign(null, Buffer.from(invitation(terms)), privateKey).toString("base64"),
    });
    assert.equal((await post(signed({ ...ticket, usd: usd + 10 }))).status, 403);
    const result = await post(signed(ticket));
    assert.equal(result.status, 200);
    assert.equal((await post(signed(ticket))).status, 410);
    return result.json();
  }
  const left = await join("NVDAX", "USDC", 100);
  assert.equal(left.match, null);
  const right = await join("USDC", "NVDAX", 70);
  assert.equal(right.match.usd, 70);
  const poll = async () => (await post({ action: "poll", token: left.token })).json();
  assert.deepEqual((await poll()).match, right.match);
  await post({ action: "leave", token: right.token });
  assert.equal((await poll()).match, null);
});
