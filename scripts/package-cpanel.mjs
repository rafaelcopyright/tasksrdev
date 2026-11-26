import { readFile, readdir, writeFile } from "node:fs/promises";
// Cache hashed assets with the shell during installation, including for first offline launch.
const assets = (await readdir("dist-cpanel/assets"))
  .filter((name) => /\.(js|css)$/.test(name))
  .map((name) => `/assets/${name}`);
const sw = await readFile("dist-cpanel/sw.js", "utf8");
const version = (await import("node:crypto"))
  .createHash("sha256")
  .update(assets.join(","))
  .digest("hex")
  .slice(0, 12);
await writeFile(
  "dist-cpanel/sw.js",
  sw
    .replace("rafael-shell-v1", `rafael-shell-${version}`)
    .replace(
      /const PRECACHE = \[[\s\S]*?\];/,
      `const PRECACHE = ${JSON.stringify(["/", "/icon-192.png", "/icon-512.png", "/manifest.php", ...assets])};`,
    ),
);
console.log("Pacote cPanel pronto em dist-cpanel.");
