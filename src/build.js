import { constants } from "node:fs";
import { copyFile, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { documentMarkup } from "./scenes.js";
import { validateStory } from "./story.js";

export const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);
const font = "assets/fonts/barlow-condensed-900.woff2";
const fontLicense = "assets/fonts/OFL-Barlow.txt";

export async function writeGenerated(file, content) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, content);
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function compileStory(story, output) {
  const target = resolve(output);
  const [template, css, runtime] = await Promise.all([
    readFile(resolve(root, "src/composition.html"), "utf8"),
    readFile(resolve(root, "src/studio.css"), "utf8"),
    build({
      entryPoints: [resolve(root, "src/timeline.js")],
      absWorkingDir: root, bundle: true, write: false, format: "iife", globalName: "StoryStudio",
      target: "chrome120",
    }),
  ]);
  const html = documentMarkup(template, story, css);
  const vendor = resolve(target, "assets/vendor/gsap.min.js");
  await mkdir(dirname(vendor), { recursive: true });
  const gsap = await readFile(require.resolve("gsap/dist/gsap.min.js"));
  await Promise.all([
    writeGenerated(vendor, gsap),
    writeGenerated(resolve(target, "assets/studio.js"), runtime.outputFiles[0].text),
  ]);

  if (target !== resolve(root)) {
    await mkdir(resolve(target, "assets/fonts"), { recursive: true });
    await Promise.all([font, fontLicense].map(async (file) => {
      await writeGenerated(resolve(target, file), await readFile(resolve(root, file)));
    }));
    try {
      await copyFile(resolve(root, "hyperframes.json"), resolve(target, "hyperframes.json"), constants.COPYFILE_EXCL);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  }
  await writeGenerated(resolve(target, "index.html"), html);
  return resolve(target, "index.html");
}

async function main() {
  const [storyFile = resolve(root, "scenes/stickman-demo.json"), output = root, ...extra] = process.argv.slice(2);
  if (extra.length) throw new Error("Usage: npm run build -- [story.json] [output-project-directory]");
  const story = validateStory(JSON.parse(await readFile(resolve(storyFile), "utf8")));
  if (story.audio?.length) throw new Error("Use the generate command to stage local audio.");
  const path = await compileStory(story, output);
  console.log(`Generated ${path} (${story.scenes.length} scenes)`);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
