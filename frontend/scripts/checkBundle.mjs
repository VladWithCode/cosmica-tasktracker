// Fails the build when three.js could reach someone who has not opened a page with the 3D character.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dist = join(import.meta.dirname, "../dist");
const read = (...path) => readFileSync(join(dist, ...path), "utf8");

const chunks = readdirSync(join(dist, "assets")).filter((name) => name.endsWith(".js"));
const sceneChunks = chunks.filter((name) => name.startsWith("characterScene-"));
const problems = [];

if (sceneChunks.length !== 1) {
    problems.push(`expected one characterScene chunk, found ${sceneChunks.length}`);
}
for (const name of chunks) {
    const code = read("assets", name);
    if (code.includes("THREE.WebGLRenderer") !== sceneChunks.includes(name)) {
        problems.push(
            sceneChunks.includes(name)
                ? `${name} does not contain three.js`
                : `${name} contains three.js`,
        );
    }
    if (/(?:from|import)\s*["']\.\/characterScene-/.test(code)) {
        problems.push(`${name} imports the scene statically`);
    }
}
for (const name of ["index.html", "service-worker.js"]) {
    if (read(name).includes("characterScene-")) {
        problems.push(`${name} loads the scene for everyone`);
    }
}

if (problems.length > 0) {
    console.error(`three.js must load only where the 3D character is shown:\n- ${problems.join("\n- ")}`);
    process.exit(1);
}
console.log("Bundle check passed: three.js loads only where the 3D character is shown.");
