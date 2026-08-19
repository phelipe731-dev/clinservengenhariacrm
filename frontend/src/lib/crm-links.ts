type BuildWorkOrderCreateHrefOptions = {
  preview?: boolean;
  customerId?: number | null;
  unitId?: number | null;
  equipmentId?: number | null;
  demandId?: number | null;
};

export function buildWorkOrderCreateHref({
  preview = false,
  customerId,
  unitId,
  equipmentId,
  demandId,
}: BuildWorkOrderCreateHrefOptions): string {
  const params = new URLSearchParams();

  if (preview) params.set("preview", "1");
  params.set("create", "1");

  if (customerId) params.set("customer_id", String(customerId));
  if (unitId) params.set("unit_id", String(unitId));
  if (equipmentId) params.set("equipment_id", String(equipmentId));
  if (demandId) params.set("demand_id", String(demandId));

  return `/work-orders?${params.toString()}`;
}
