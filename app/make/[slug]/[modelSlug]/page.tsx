import type { Metadata } from "next";
import { ModelWorkspacePage } from "@/components/vehicle-workspace/ModelWorkspacePage";
import { getModelWorkspaceMetadata, loadModelWorkspace } from "@/modules/vehicle-workspace/application/model-workspace-loader";

type ModelPageProps = { params: Promise<{ slug: string; modelSlug: string }> };

export const revalidate = 900;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: ModelPageProps): Promise<Metadata> {
  const { slug, modelSlug } = await params;
  return getModelWorkspaceMetadata(slug, modelSlug);
}

export default async function ModelPage({ params }: ModelPageProps) {
  const { slug, modelSlug } = await params;
  const result = await loadModelWorkspace(slug, modelSlug);
  if (result.status === "NOT_FOUND") {
    return <main className="garage-page-shell auth-page-shell"><section className="auth-panel">
      <div className="garage-page-eyebrow">Explore</div>
      <h1>{result.makeExists ? "Model not found" : "Make not found"}</h1>
      <p>{result.makeExists ? "This model is not available in SUPERCAR DASH yet." : "This manufacturer is not available in SUPERCAR DASH yet."}</p>
    </section></main>;
  }
  return <ModelWorkspacePage view={result.view} />;
}
