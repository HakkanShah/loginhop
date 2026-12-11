import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
const size = gzipSync(readFileSync("packages/core/dist/index.js")).length;
console.log(`Browser entry: ${size} bytes gzipped`);
if (size >= 3000) process.exitCode = 1;
