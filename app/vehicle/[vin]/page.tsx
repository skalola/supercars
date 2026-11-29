import type { Metadata } from "next";
import { Suspense } from "react";
import { VehicleWorkspacePage } from "@/components/vehicle-workspace/VehicleWorkspacePage";
import { getVehicleWorkspaceMetadata, loadVehicleWorkspace } from "@/modules/vehicle-workspace/application/vehicle-workspace-loader";
import { VehicleOwnerServiceAction } from "./VehicleOwnerServiceAction";
import { VehicleStatusAlert } from "./VehicleStatusAlert";
import { VehicleUserActions } from "./VehicleUserActions";

type VehiclePageProps = { params: Promise<{ vin: string }> };

export const revalidate = 900;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: VehiclePageProps): Promise<Metadata> {
  const { vin } = await params;
  return getVehicleWorkspaceMetadata(vin);
}

export default async function VehiclePage({ params }: VehiclePageProps) {
  const { vin } = await params;
  const result = await loadVehicleWorkspace(vin);
  if (result.status === "NOT_FOUND") return <main className="page-shell"><h1>Vehicle not found</h1></main>;
  const { view } = result;
  return <VehicleWorkspacePage
    view={view}
    statusAlert={<Suspense fallback={null}><VehicleStatusAlert /></Suspense>}
    serviceActions={<VehicleOwnerServiceAction vin={view.vin} />}
    userActions={<VehicleUserActions
      vin={view.vin}
      modelId={view.modelId}
      year={view.year}
      make={view.makeName}
      model={view.modelName}
      mileage={view.actions.mileage}
      color={view.actions.color}
      matchingPartsHref={view.actions.partsHref}
      listing={view.actions.listing}
      defaultRule={view.actions.defaultRule}
    />}
  />;
}
