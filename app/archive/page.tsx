import type { Metadata } from "next";
import { Suspense } from "react";
import ArchiveFromUrl from "../../components/ArchiveFromUrl";
import ArchiveView from "../../components/ArchiveView";
import { getArchive, getHomepageData } from "../../sanity/fetch";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Archive · matchgenesnow.com",
  description:
    "Every roundup and editor's pick we've published, dated and individually linkable. India-aware. Sourced. Free.",
};

// No searchParams here: reading them would render this page on every request.
// ?section= is read and applied in the browser by ArchiveFromUrl instead.
export default async function ArchivePage() {
  const [entries, homepageData] = await Promise.all([getArchive(), getHomepageData()]);

  return (
    <Suspense
      fallback={
        <ArchiveView
          entries={entries}
          chips={homepageData.chips}
          homepage={homepageData.homepage}
          activeSection={null}
        />
      }
    >
      <ArchiveFromUrl
        entries={entries}
        chips={homepageData.chips}
        homepage={homepageData.homepage}
      />
    </Suspense>
  );
}
