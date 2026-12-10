import { permanentRedirect } from "next/navigation";

export default async function RetiredWorkflowsPage({ searchParams }: { searchParams: Promise<{ workflow?: string }> }) {
  const { workflow } = await searchParams;
  permanentRedirect(workflow === "service-shop" ? "/developers#ecosystem" : "/developers/assistant");
}
