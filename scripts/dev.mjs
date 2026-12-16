// Starts the dev server on all interfaces and prints the address to open on a phone on the same Wi-Fi.
import { spawn } from "node:child_process";
import { networkInterfaces } from "node:os";

const PORT = process.env.PORT ?? "3200";
const lan = Object.values(networkInterfaces())
  .flat()
  .filter((n) => n && n.family === "IPv4" && !n.internal)
  .map((n) => `http://${n.address}:${PORT}`);

console.log("\n  SAMA dev server");
console.log(`  Local:    http://localhost:${PORT}`);
for (const url of lan) console.log(`  Network:  ${url}   <- open this on your phone (same Wi-Fi)`);
console.log("  Phone: browser menu > Add to Home screen to install it as an app.\n");

const child = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "dev", "--port", PORT, "-H", "0.0.0.0"],
  { stdio: "inherit" },
);
child.on("exit", (code) => process.exit(code ?? 0));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
