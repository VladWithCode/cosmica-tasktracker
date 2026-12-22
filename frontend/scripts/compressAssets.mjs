// Writes a .br file beside every built asset. Caddy serves it to browsers that accept brotli.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, constants } from "node:zlib";

const assets = join(import.meta.dirname, "../dist/assets");
const params = { [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY };

for (const name of readdirSync(assets).filter((name) => /\.(?:js|css|glb)$/.test(name))) {
    const path = join(assets, name);
    writeFileSync(`${path}.br`, brotliCompressSync(readFileSync(path), { params }));
}
