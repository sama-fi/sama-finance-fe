// Runs every *.test.mjs under modules/ one after another and stops with a failing code if any of them fails.
import { spawnSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const found = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name.endsWith(".test.mjs")) found.push(p);
  }
};
walk("modules");
let failed = 0;
for (const f of found.sort()) {
  const r = spawnSync(process.execPath, ["--experimental-strip-types", "--no-warnings", f], {
    encoding: "utf8",
  });
  const ok = r.status === 0;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${f}`);
  if (!ok) console.log((r.stdout + r.stderr).split("\n").slice(-12).join("\n"));
}
console.log(`\n${found.length - failed}/${found.length} test files passed`);
process.exit(failed ? 1 : 0);
