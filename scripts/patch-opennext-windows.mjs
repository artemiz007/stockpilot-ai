/**
 * Windows fix for the OpenNext Cloudflare build.
 *
 * On Windows, Next.js writes junction points into `.next/standalone` for traced
 * node_modules folders, because creating a real symlink needs Developer Mode.
 * The Cloudflare bundler reads each traced path (a junction reads as a symlink)
 * and calls symlinkSync, which fails with EPERM and stops the build.
 *
 * This patch makes that step copy the folder instead. It is idempotent and only
 * touches the installed `@opennextjs/aws` copy.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MARKER = "Freebuff: copy Windows junctions";
const target = join(
  process.cwd(),
  "node_modules",
  "@opennextjs",
  "aws",
  "dist",
  "build",
  "copyTracedFiles.js"
);

if (process.platform !== "win32") {
  process.exit(0);
}

if (!existsSync(target)) {
  console.log("OpenNext is not installed; nothing to patch.");
  process.exit(0);
}

const source = readFileSync(target, "utf8");
if (source.includes(MARKER)) {
  process.exit(0);
}

const before = `        if (symlink) {
            try {
                symlinkSync(symlink, to);
            }
            catch (e) {
                if (e.code !== "EEXIST") {
                    throw e;
                }
            }
        }`;

const after = `        if (symlink) {
            try {
                symlinkSync(symlink, to);
            }
            catch (e) {
                if (e.code === "EPERM") {
                    // ${MARKER}: copying needs no privileges.
                    cpSync(from, to, { recursive: true, dereference: true });
                }
                else if (e.code !== "EEXIST") {
                    throw e;
                }
            }
        }`;

if (!source.includes(before)) {
  console.log("OpenNext code has changed; the patch was not applied.");
  process.exit(1);
}

writeFileSync(target, source.replace(before, after));
console.log("Patched OpenNext to copy traced junctions on Windows.");
