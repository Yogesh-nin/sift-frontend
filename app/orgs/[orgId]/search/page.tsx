import type { Metadata } from "next";
import { Suspense } from "react";
import { ContentSurface } from "@/components/app/app-shell";
import { SearchScreen } from "@/components/search/search-screen";

export const metadata: Metadata = {
  title: "Search · Sift",
  robots: { index: false, follow: false },
};

/**
 * `/orgs/[orgId]/search`.
 *
 * The `Suspense` boundary is required rather than decorative: the screen reads
 * the query out of `useSearchParams`, and Next refuses to prerender a page that
 * does so without one - search params aren't known until the request arrives.
 * Putting it here keeps the shell and heading static.
 */
export default async function SearchPage({
  params,
}: PageProps<"/orgs/[orgId]/search">) {
  const { orgId } = await params;

  return (
    <ContentSurface>
      <Suspense>
        <SearchScreen orgId={orgId} />
      </Suspense>
    </ContentSurface>
  );
}
