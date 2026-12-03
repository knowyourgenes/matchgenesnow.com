"use client";

import { useSearchParams } from "next/navigation";
import type { ArchiveEntry, HomepageContent, SectionChip } from "../sanity/fetch";
import ArchiveView from "./ArchiveView";

// Reads ?section= in the browser and filters the archive here, instead of on
// the server for every request. That lets /archive be prerendered once and
// served as a static file (per-request rendering is what used up the Vercel
// Hobby CPU allowance).
// The page wraps this in <Suspense> with an unfiltered <ArchiveView> fallback,
// so the prerendered HTML still lists every entry for crawlers.
export default function ArchiveFromUrl({
  entries,
  chips,
  homepage,
}: {
  entries: ArchiveEntry[];
  chips: SectionChip[];
  homepage: HomepageContent;
}) {
  const activeSection = useSearchParams().get("section") || null;

  const filtered: ArchiveEntry[] = activeSection
    ? entries.filter((e) => {
        if (e.kind === "roundup") {
          return e.category === activeSection;
        }
        // Editor's picks don't have a category; bucket them under "explainers"
        // by convention so they still appear in that filter view.
        return activeSection === "explainers" || activeSection === "archive";
      })
    : entries;

  return (
    <ArchiveView entries={filtered} chips={chips} homepage={homepage} activeSection={activeSection} />
  );
}
