export type ServiceRecordSource = {
  id: string;
  serviceDate: Date | string;
  mileage: number | null;
  shopName: string | null;
  description: string | null;
  cost: number | null;
};

export type ServiceRecordRow = {
  id: string;
  dateLabel: string;
  mileageLabel: string;
  shopLabel: string;
  descriptionLabel: string;
  documentLabel: string;
};

export function projectServiceRecordRows(records: ReadonlyArray<ServiceRecordSource>): ServiceRecordRow[] {
  return records.map((record) => ({
    id: record.id,
    dateLabel: new Date(record.serviceDate).toLocaleDateString(),
    mileageLabel: record.mileage ? `${record.mileage.toLocaleString()} mi` : "Mileage pending",
    shopLabel: record.shopName || "Shop pending",
    descriptionLabel: record.description || "Service record",
    documentLabel: record.cost ? `$${record.cost.toLocaleString()}` : "Invoice",
  }));
}
