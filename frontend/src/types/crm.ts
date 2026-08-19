export type Customer = {
  id: number;
  legal_name: string;
  trade_name: string | null;
  document: string;
  state_registration: string | null;
  municipal_registration: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  customer_type: string;
  retains_iss: boolean;
  fiscal_notes: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  notes: string | null;
  average_payment_term: string | null;
  created_at: string;
  is_active: boolean;
};

export type CustomerDetail = Customer & {
  units_count: number;
  equipments_count: number;
  open_demands_count: number;
  open_work_orders_count: number;
};

export type CustomerUnit = {
  id: number;
  customer_id: number;
  name: string;
  address: string | null;
  contact_name: string | null;
  phone: string | null;
  notes: string | null;
  created_at: string;
};

export type Equipment = {
  id: number;
  customer_id: number;
  unit_id: number | null;
  name: string;
  category: string;
  manufacturer: string | null;
  model: string | null;
  serial_number: string | null;
  asset_tag: string | null;
  status: string;
  supplier_name: string | null;
  created_at: string;
};

export type EquipmentDetail = Equipment & {
  customer_name: string;
  unit_name: string | null;
  open_work_orders_count: number;
  demands_count: number;
};

export type Supplier = {
  id: number;
  legal_name: string;
  document: string | null;
  contact_name: string | null;
  vendor_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  lead_time_days: number | null;
  notes: string | null;
  created_at: string;
};

export type InventoryItem = {
  id: number;
  name: string;
  sku: string;
  category: string | null;
  manufacturer: string | null;
  compatibility: string | null;
  default_cost: number;
  default_price: number;
  current_stock: number;
  reserved_stock: number;
  available_stock: number;
  minimum_stock: number;
  location: string | null;
  supplier_id: number | null;
  supplier_name: string | null;
  unit: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
};

export type StockMovement = {
  id: number;
  item_id: number;
  movement_type: string;
  quantity: number;
  unit_cost: number;
  notes: string | null;
  work_order_id: number | null;
  created_by_user_id: number | null;
  reversed_at: string | null;
  reversed_by_user_id: number | null;
  created_at: string;
};

export type InventoryItemDetail = InventoryItem & {
  recent_movements: StockMovement[];
};

export type PurchaseItem = {
  id: number;
  purchase_id: number;
  item_id: number;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  item_name: string;
  item_sku: string;
};

export type PurchasePayment = {
  id: number;
  installment_id: number;
  amount: number;
  paid_at: string;
  notes: string | null;
  created_by_user_id: number | null;
  created_by_user_name: string | null;
  reversed_at: string | null;
  reversed_by_user_id: number | null;
  created_at: string;
};

export type PurchaseInstallment = {
  id: number;
  purchase_id: number;
  sequence: number;
  amount: number;
  due_date: string;
  paid_amount: number;
  remaining_amount: number;
  paid_at: string | null;
  payments: PurchasePayment[];
};

export type Purchase = {
  id: number;
  code: string;
  supplier_id: number;
  supplier_name: string;
  status: string;
  notes: string | null;
  total_value: number;
  payment_due_date: string | null;
  created_at: string;
  received_at: string | null;
  paid_at: string | null;
  payment_status: string;
  paid_total: number;
  outstanding_total: number;
  items: PurchaseItem[];
  installments: PurchaseInstallment[];
};

export type Demand = {
  id: number;
  code: string;
  customer_id: number;
  unit_id: number | null;
  equipment_id: number | null;
  requester_name: string | null;
  requester_phone: string | null;
  title: string;
  description: string | null;
  origin: string;
  priority: string;
  status: string;
  assigned_user_id: number | null;
  created_by_user_id: number | null;
  created_at: string;
  updated_at: string;
};

export type DemandDetail = Demand & {
  customer_name: string;
  unit_name: string | null;
  equipment_name: string | null;
  assigned_user_name: string | null;
  created_by_user_name: string | null;
};

export type ScheduleEntry = {
  id: number;
  title: string;
  customer_id: number;
  unit_id: number | null;
  equipment_id: number | null;
  demand_id: number | null;
  technician_id: number | null;
  visit_type: string;
  status: string;
  start_at: string;
  end_at: string | null;
  address: string | null;
  notes: string | null;
  created_at: string;
};

export type ScheduleEntryDetail = ScheduleEntry & {
  customer_name: string;
  unit_name: string | null;
  equipment_name: string | null;
  technician_name: string | null;
  demand_code: string | null;
};

export type WorkOrder = {
  id: number;
  code: string;
  customer_id: number;
  unit_id: number | null;
  equipment_id: number | null;
  demand_id: number | null;
  technician_id: number | null;
  status: string;
  parts_status: string;
  reported_issue: string | null;
  inspection_notes: string | null;
  diagnosis: string | null;
  probable_cause: string | null;
  recommended_service: string | null;
  executed_service: string | null;
  technical_notes: string | null;
  future_recommendations: string | null;
  total_value: number;
  opened_at: string;
  service_date: string | null;
  concluded_at: string | null;
};

export type WorkOrderDetail = WorkOrder & {
  customer_name: string;
  unit_name: string | null;
  equipment_name: string | null;
  technician_name: string | null;
  demand_code: string | null;
  parts_cost_total: number;
  parts_revenue_total: number;
  gross_profit: number;
  margin_percent_real: number;
  reserved_parts_total: number;
};

export type FiscalInvoice = {
  id: number;
  work_order_id: number;
  provider: string;
  status: string;
  service_description: string;
  service_value: number;
  tax_rate: number | null;
  tax_value: number | null;
  number: string | null;
  series: string | null;
  access_key: string | null;
  protocol: string | null;
  error_message: string | null;
  issued_at: string | null;
  authorized_at: string | null;
  created_by_user_id: number | null;
  created_at: string;
};

export type FiscalInvoicePreview = {
  invoice_id: number;
  is_valid: boolean;
  errors: string[];
  warnings: string[];
  provider_request_xml: string;
  soap_preview_xml: string;
};

export type WorkOrderPart = {
  id: number;
  work_order_id: number;
  item_id: number;
  quantity: number;
  unit_cost_snapshot: number;
  unit_price_snapshot: number;
  notes: string | null;
  reversed_at: string | null;
  reversed_by_user_id: number | null;
  created_at: string;
  item_name: string;
  item_sku: string;
};

export type WorkOrderReservation = {
  id: number;
  work_order_id: number;
  item_id: number;
  quantity: number;
  notes: string | null;
  created_at: string;
  consumed_at: string | null;
  released_at: string | null;
  item_name: string;
  item_sku: string;
};

export type QuoteItem = {
  id?: number;
  item_type: string;
  description: string;
  quantity: number;
  unit_cost: number;
  unit_price: number;
  discount_value: number;
};

export type Quote = {
  id: number;
  code: string;
  customer_id: number;
  work_order_id: number | null;
  status: string;
  valid_until: string | null;
  lead_time: string | null;
  notes: string | null;
  payment_terms: string | null;
  subtotal: number;
  discount_value: number;
  total_value: number;
  total_cost: number;
  margin_percent: number;
  created_at: string;
  items: QuoteItem[];
};

export type QuoteDetail = Quote & {
  customer_name: string;
  work_order_code: string | null;
};
