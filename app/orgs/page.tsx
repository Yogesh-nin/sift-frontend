import type { Metadata } from "next";
import { OrgLandingStub } from "@/components/orgs/org-landing-stub";

export const metadata: Metadata = {
  title: "Organizations · Sift",
};

/**
 * Placeholder for the org switcher — see `OrgLandingStub`. It only exists so
 * signing in lands somewhere real; the actual screen is still on the list in
 * CLAUDE.md.
 */
export default function OrgsPage() {
  return <OrgLandingStub />;
}
