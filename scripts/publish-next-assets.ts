import {
  copyFile,
  mkdir,
  mkdtemp,
  readdir,
  rename,
  rm,
} from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";

const assetDirectory = process.env.NEXT_STATIC_ASSET_DIR;
if (!assetDirectory) throw new Error("NEXT_STATIC_ASSET_DIR is required");

const buildDirectory = resolve(".next/static");
const entries = await readdir(buildDirectory, {
  recursive: true,
  withFileTypes: true,
});

// Another container can serve these paths while this build is publishing them.
const stagingDirectory = await mkdtemp(join(assetDirectory, ".publish-"));
const stagedFile = join(stagingDirectory, "asset");
try {
  for (const entry of entries) {
    if (!entry.isFile()) continue;

    const source = join(entry.parentPath, entry.name);
    const destination = join(assetDirectory, relative(buildDirectory, source));
    if (await Bun.file(destination).exists()) continue;

    await mkdir(dirname(destination), { recursive: true });
    await copyFile(source, stagedFile);
    await rename(stagedFile, destination);
  }
} finally {
  await rm(stagingDirectory, { recursive: true, force: true });
}
