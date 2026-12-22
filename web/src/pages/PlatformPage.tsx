import { ConveyorPage } from "@/pages/platform/ConveyorPage";
import { GatesPage } from "@/pages/platform/GatesPage";
import { SignalsPage } from "@/pages/platform/SignalsPage";
import { StackPage } from "@/pages/platform/StackPage";
import type { PlatformPage as PlatformPageData } from "@/content/platform";
import type { usePublicStatus } from "@/hooks/usePublicStatus";

interface PlatformPageProps {
  page: PlatformPageData;
  status: ReturnType<typeof usePublicStatus>;
}

/** Kubernetes, CI/CD & GitOps, DevSecOps and Observability: the same content file, a different layout for each. */
export function PlatformPage({ page, status }: PlatformPageProps) {
  switch (page.path) {
    case "/kubernetes": return <StackPage page={page} />;
    case "/ci-cd": return <ConveyorPage page={page} />;
    case "/devsecops": return <GatesPage page={page} />;
    case "/observability": return <SignalsPage page={page} status={status} />;
  }
}
