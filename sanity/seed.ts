/**
 * Push seed-data.ts into the configured Sanity dataset.
 *
 * Required env vars (in .env.local or .env):
 *   NEXT_PUBLIC_SANITY_PROJECT_ID
 *   NEXT_PUBLIC_SANITY_DATASET
 *   SANITY_API_TOKEN     (Editor permissions)
 *
 * Run:  pnpm seed
 */

import { createClient } from "@sanity/client";
import { editorsPicks, homepageContent, roundupItems, sectionChips } from "./seed-data";

function loadDotEnv() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require("fs");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require("path");
    const candidates = [".env.local", ".env"];
    for (const file of candidates) {
      const p = path.join(process.cwd(), file);
      if (!fs.existsSync(p)) continue;
      const lines = fs.readFileSync(p, "utf8").split(/\r?\n/);
      for (const raw of lines) {
        const line = raw.trim();
        if (!line || line.startsWith("#")) continue;
        const eq = line.indexOf("=");
        if (eq === -1) continue;
        const key = line.slice(0, eq).trim();
        let val = line.slice(eq + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        if (!process.env[key]) process.env[key] = val;
      }
    }
  } catch {
    // best-effort
  }
}

loadDotEnv();

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET;
const token = process.env.SANITY_API_TOKEN;

if (!projectId || !dataset || !token) {
  console.error(
    "Missing env vars. Set NEXT_PUBLIC_SANITY_PROJECT_ID, NEXT_PUBLIC_SANITY_DATASET, SANITY_API_TOKEN in .env.local",
  );
  process.exit(1);
}

const client = createClient({
  projectId,
  dataset,
  token,
  apiVersion: "2024-10-01",
  useCdn: false,
});

function paragraphsToBlocks(paragraphs: string[]) {
  return paragraphs.map((text, i) => ({
    _type: "block",
    _key: `b${i}`,
    style: "normal",
    markDefs: [],
    children: [{ _type: "span", _key: `s${i}`, text, marks: [] }],
  }));
}

// ---------------------------------------------------------------------------
// SAFETY GUARD
// This script DELETES every existing content document before recreating it
// from the seed data. Without these checks a single `pnpm seed` pointed at a
// live dataset destroys all editorial work, with no undo.
//   --dry-run            show the target and exit without writing anything
//   --force-production   required to run against the "production" dataset
// ---------------------------------------------------------------------------
const seedArgv = process.argv.slice(2);
const DRY_RUN = seedArgv.includes("--dry-run");
const FORCE_PRODUCTION = seedArgv.includes("--force-production");

async function confirmDestructive(): Promise<void> {
  const ds = String(dataset);
  console.log("");
  console.log("  ***  DESTRUCTIVE OPERATION  ***");
  console.log("  project : " + String(projectId));
  console.log("  dataset : " + ds);
  console.log("  This deletes ALL existing content documents in that dataset,");
  console.log("  then recreates them from seed-data. Editorial changes are lost.");
  console.log("");

  if (DRY_RUN) {
    console.log("  --dry-run given: nothing will be written. Exiting.");
    process.exit(0);
  }

  if (ds === "production" && !FORCE_PRODUCTION) {
    console.error("  REFUSING to run against the \"production\" dataset.");
    console.error("  Back up first:  npx sanity dataset export " + ds + " backup.tar.gz");
    console.error("  Then re-run with --force-production if you really mean it.");
    process.exit(1);
  }

  if (!process.stdin.isTTY) {
    console.error("  No interactive terminal, so no confirmation is possible.");
    console.error("  Re-run from a terminal, or use --dry-run to preview.");
    process.exit(1);
  }

  const readline = await import("node:readline/promises");
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question('  Type the dataset name ("' + ds + '") to continue: ');
  rl.close();
  if (answer.trim() !== ds) {
    console.error("  Confirmation did not match. Aborted.");
    process.exit(1);
  }
}

async function run() {
  await confirmDestructive();

  console.log(`Seeding project=${projectId} dataset=${dataset}`);

  // Drop existing roundupItem + editorsPick docs so renamed slugs don't linger.
  const oldRoundupIds = await client.fetch<string[]>(`*[_type == "roundupItem"]._id`);
  const oldPickIds = await client.fetch<string[]>(`*[_type == "editorsPick"]._id`);
  if (oldRoundupIds.length > 0) {
    console.log(`Deleting ${oldRoundupIds.length} existing roundupItem docs.`);
  }
  if (oldPickIds.length > 0) {
    console.log(`Deleting ${oldPickIds.length} existing editorsPick docs.`);
  }

  const tx = client.transaction();
  for (const id of oldRoundupIds) tx.delete(id);
  for (const id of oldPickIds) tx.delete(id);

  // Homepage singleton
  tx.createOrReplace({
    _id: "homepage.singleton",
    _type: "homepage",
    ...homepageContent,
  });

  // Section chips
  for (const c of sectionChips) {
    tx.createOrReplace({
      _id: `sectionChip.${c.slug}`,
      _type: "sectionChip",
      label: c.label,
      slug: { _type: "slug", current: c.slug },
      category: c.category,
      order: c.order,
    });
  }

  // Roundup items
  for (const r of roundupItems) {
    tx.createOrReplace({
      _id: `roundupItem.${r.slug}`,
      _type: "roundupItem",
      title: r.title,
      slug: { _type: "slug", current: r.slug },
      summary: r.summary,
      whyItMatters: r.whyItMatters,
      sourceNote: r.sourceNote,
      sourceUrl: r.sourceUrl,
      category: r.category,
      week: r.week,
      publishedAt: r.publishedAt,
      order: r.order,
    });
  }

  // Editor's picks
  for (const p of editorsPicks) {
    tx.createOrReplace({
      _id: `editorsPick.${p.slug}`,
      _type: "editorsPick",
      title: p.title,
      slug: { _type: "slug", current: p.slug },
      deck: p.deck,
      body: paragraphsToBlocks(p.body),
      sources: p.sources,
      week: p.week,
      publishedAt: p.publishedAt,
    });
  }

  const result = await tx.commit();
  console.log(`Seeded ${result.results.length} documents.`);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
