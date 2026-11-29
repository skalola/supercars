"use client";

import { PartDetailBuildActions, type PartDetailFitmentOption, type PartDetailGarageCar } from "./PartDetailBuildActions";
import { usePrivateViewer } from "@/components/site/use-private-viewer";

type Props = {
  partId: string;
  partName: string;
  fitmentOptions: PartDetailFitmentOption[];
  compatibleMakeIds: string[];
  compatibleModelIds: string[];
};

export function PartDetailBuildActionsSession(props: Props) {
  const { data, userId } = usePrivateViewer<{ garageCars: PartDetailGarageCar[] }>("/api/account/part-build-cars");
  const garageCars = data?.garageCars ?? [];
  return <PartDetailBuildActions key={`${userId ?? "public"}:${garageCars.map((car) => car.id).join(":")}`} {...props} garageCars={garageCars} />;
}
