import type { CurrentUser } from "@/types/auth";
import type { Customer, CustomerDetail, CustomerUnit, Demand, DemandDetail, Equipment, EquipmentDetail, FiscalInvoice, FiscalInvoicePreview, InventoryItem, InventoryItemDetail, Purchase, Quote, QuoteDetail, QuoteItem, ScheduleEntry, ScheduleEntryDetail, StockMovement, Supplier, WorkOrder, WorkOrderDetail, WorkOrderPart, WorkOrderReservation } from "@/types/crm";
import type { DashboardResponse } from "@/types/dashboard";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api";
const TOKEN_KEY = "clinserv_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function storeToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const url = `${API_BASE_URL}${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro de rede";
    throw new Error(`Falha de conexao com a API em ${url}: ${message}`);
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Erro inesperado" }));
    throw new Error(extractErrorMessage(error));
  }

  return response.json() as Promise<T>;
}

type JsonRecord = Record<string, unknown>;

function extractErrorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (Array.isArray(error)) return error.map(extractErrorMessage).filter(Boolean).join("; ") || "Erro inesperado";
  if (!error || typeof error !== "object") return "Erro inesperado";

  const record = error as Record<string, unknown>;
  const detail = record.detail ?? record.message ?? record.error;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map(extractErrorMessage).filter(Boolean).join("; ") || "Erro inesperado";
  if (detail && typeof detail === "object") {
    const nested = detail as Record<string, unknown>;
    const message = nested.msg ?? nested.message ?? nested.detail;
    if (typeof message === "string") return message;
    return JSON.stringify(detail);
  }

  return JSON.stringify(error);
}

async function requestWithoutBody(path: string): Promise<void> {
  await request<JsonRecord>(path);
}

export async function login(email: string, password: string): Promise<string> {
  const data = await request<{ access_token: string }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
  storeToken(data.access_token);
  return data.access_token;
}

export function fetchCurrentUser(): Promise<CurrentUser> {
  return request<CurrentUser>("/auth/me");
}

export function fetchDashboard(): Promise<DashboardResponse> {
  return request<DashboardResponse>("/dashboard");
}

export function fetchUsers() {
  return request<CurrentUser[]>("/users");
}

export function fetchCustomers(q?: string) {
  const suffix = q ? `?q=${encodeURIComponent(q)}` : "";
  return request<Customer[]>(`/customers${suffix}`);
}

export function createCustomer(payload: JsonRecord) {
  return request<Customer>("/customers", { method: "POST", body: JSON.stringify(payload) });
}

export function updateCustomer(customerId: number, payload: JsonRecord) {
  return request<Customer>(`/customers/${customerId}`, { method: "PATCH", body: JSON.stringify(payload) });
}

export function fetchCustomerDetail(customerId: number) {
  return request<CustomerDetail>(`/customers/${customerId}`);
}

export function fetchCustomerUnits(customerId: number) {
  return request<CustomerUnit[]>(`/customers/${customerId}/units`);
}

export function createCustomerUnit(payload: JsonRecord) {
  return request<CustomerUnit>("/customers/units", { method: "POST", body: JSON.stringify(payload) });
}

export function updateCustomerUnit(unitId: number, payload: JsonRecord) {
  return request<CustomerUnit>(`/customers/units/${unitId}`, { method: "PATCH", body: JSON.stringify(payload) });
}

export function fetchEquipments() {
  return request<Equipment[]>("/equipments");
}

export function createEquipment(payload: JsonRecord) {
  return request<Equipment>("/equipments", { method: "POST", body: JSON.stringify(payload) });
}

export function fetchEquipmentDetail(equipmentId: number) {
  return request<EquipmentDetail>(`/equipments/${equipmentId}`);
}

export function fetchSuppliers() {
  return request<Supplier[]>("/suppliers");
}

export function createSupplier(payload: JsonRecord) {
  return request<Supplier>("/suppliers", { method: "POST", body: JSON.stringify(payload) });
}

export function fetchInventoryItems(options?: { q?: string; low_stock?: boolean; movement_type?: string; work_order_id?: number }) {
  const params = new URLSearchParams();
  if (options?.q) params.set("q", options.q);
  if (options?.low_stock) params.set("low_stock", "true");
  if (options?.movement_type) params.set("movement_type", options.movement_type);
  if (options?.work_order_id) params.set("work_order_id", String(options.work_order_id));
  const suffix = params.toString() ? `?${params.toString()}` : "";
  return request<InventoryItem[]>(`/inventory${suffix}`);
}

export function createInventoryItem(payload: JsonRecord) {
  return request<InventoryItem>("/inventory", { method: "POST", body: JSON.stringify(payload) });
}

export function fetchInventoryItemDetail(itemId: number) {
  return request<InventoryItemDetail>(`/inventory/${itemId}`);
}

export function createStockMovement(itemId: number, payload: JsonRecord) {
  return request<StockMovement>(`/inventory/${itemId}/movements`, { method: "POST", body: JSON.stringify(payload) });
}

export function fetchItemMovements(itemId: number) {
  return request<StockMovement[]>(`/inventory/${itemId}/movements`);
}

export function reverseStockMovement(itemId: number, movementId: number) {
  return request<StockMovement>(`/inventory/${itemId}/movements/${movementId}/reverse`, { method: "POST", body: JSON.stringify({}) });
}

export function fetchPurchases(options?: { status?: string; supplier_id?: number; payment_status?: string }) {
  const params = new URLSearchParams();
  if (options?.status) params.set("status", options.status);
  if (options?.supplier_id) params.set("supplier_id", String(options.supplier_id));
  if (options?.payment_status) params.set("payment_status", options.payment_status);
  const suffix = params.toString() ? `?${params.toString()}` : "";
  return request<Purchase[]>(`/purchases${suffix}`);
}

export function createPurchase(payload: JsonRecord) {
  return request<Purchase>("/purchases", { method: "POST", body: JSON.stringify(payload) });
}

export function receivePurchase(purchaseId: number, payload: JsonRecord = {}) {
  return request<Purchase>(`/purchases/${purchaseId}/receive`, { method: "POST", body: JSON.stringify(payload) });
}

export function payPurchase(purchaseId: number, payload: JsonRecord = {}) {
  return request<Purchase>(`/purchases/${purchaseId}/pay`, { method: "POST", body: JSON.stringify(payload) });
}

export function fetchPurchase(purchaseId: number) {
  return request<Purchase>(`/purchases/${purchaseId}`);
}

export function createInstallmentPayment(purchaseId: number, installmentId: number, payload: JsonRecord) {
  return request<Purchase>(`/purchases/${purchaseId}/installments/${installmentId}/payments`, { method: "POST", body: JSON.stringify(payload) });
}

export function reversePurchasePayment(purchaseId: number, paymentId: number) {
  return request<Purchase>(`/purchases/${purchaseId}/payments/${paymentId}/reverse`, { method: "POST", body: JSON.stringify({}) });
}

export function fetchDemands() {
  return request<Demand[]>("/demands");
}

export function fetchDemandDetail(demandId: number) {
  return request<DemandDetail>(`/demands/${demandId}`);
}

export function createDemand(payload: JsonRecord) {
  return request<Demand>("/demands", { method: "POST", body: JSON.stringify(payload) });
}

export function fetchScheduleEntries() {
  return request<ScheduleEntry[]>("/schedule");
}

export function fetchScheduleEntryDetail(entryId: number) {
  return request<ScheduleEntryDetail>(`/schedule/${entryId}`);
}

export function createScheduleEntry(payload: JsonRecord) {
  return request<ScheduleEntry>("/schedule", { method: "POST", body: JSON.stringify(payload) });
}

export function fetchWorkOrders() {
  return request<WorkOrder[]>("/work-orders");
}

export function fetchWorkOrderDetail(workOrderId: number) {
  return request<WorkOrderDetail>(`/work-orders/${workOrderId}`);
}

export function fetchWorkOrderParts(workOrderId: number) {
  return request<WorkOrderPart[]>(`/work-orders/${workOrderId}/parts`);
}

export function createWorkOrderPart(workOrderId: number, payload: JsonRecord) {
  return request<WorkOrderPart>(`/work-orders/${workOrderId}/parts`, { method: "POST", body: JSON.stringify(payload) });
}

export function reverseWorkOrderPart(workOrderId: number, partId: number) {
  return request<WorkOrderPart>(`/work-orders/${workOrderId}/parts/${partId}/reverse`, { method: "POST", body: JSON.stringify({}) });
}

export function fetchWorkOrderReservations(workOrderId: number) {
  return request<WorkOrderReservation[]>(`/work-orders/${workOrderId}/reservations`);
}

export function fetchWorkOrderFiscalInvoices(workOrderId: number) {
  return request<FiscalInvoice[]>(`/work-orders/${workOrderId}/nfse`);
}

export function createWorkOrderReservation(workOrderId: number, payload: JsonRecord) {
  return request<WorkOrderReservation>(`/work-orders/${workOrderId}/reservations`, { method: "POST", body: JSON.stringify(payload) });
}

export function createWorkOrderFiscalInvoice(workOrderId: number) {
  return request<FiscalInvoice>(`/work-orders/${workOrderId}/nfse`, { method: "POST", body: JSON.stringify({}) });
}

export function fetchFiscalInvoicePreview(invoiceId: number) {
  return request<FiscalInvoicePreview>(`/fiscal-invoices/${invoiceId}/preview`);
}

export function sendFiscalInvoice(invoiceId: number) {
  return request<FiscalInvoice>(`/fiscal-invoices/${invoiceId}/send`, { method: "POST", body: JSON.stringify({}) });
}

export function releaseWorkOrderReservation(workOrderId: number, reservationId: number) {
  return request<WorkOrderReservation>(`/work-orders/${workOrderId}/reservations/${reservationId}/release`, { method: "POST", body: JSON.stringify({}) });
}

export function createWorkOrder(payload: JsonRecord) {
  return request<WorkOrder>("/work-orders", { method: "POST", body: JSON.stringify(payload) });
}

export function updateWorkOrder(workOrderId: number, payload: JsonRecord) {
  return request<WorkOrder>(`/work-orders/${workOrderId}`, { method: "PATCH", body: JSON.stringify(payload) });
}

export function fetchQuotes() {
  return request<Quote[]>("/quotes");
}

export function fetchQuoteDetail(quoteId: number) {
  return request<QuoteDetail>(`/quotes/${quoteId}`);
}

export function createQuote(payload: JsonRecord) {
  return request<Quote>("/quotes", { method: "POST", body: JSON.stringify(payload) });
}

export function workOrderPdfUrl(workOrderId: number): string {
  return `${API_BASE_URL}/work-orders/${workOrderId}/pdf`;
}

export function quotePdfUrl(quoteId: number): string {
  return `${API_BASE_URL}/quotes/${quoteId}/pdf`;
}

async function openProtectedFile(path: string): Promise<void> {
  const token = getStoredToken();
  const url = `${API_BASE_URL}${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro de rede";
    throw new Error(`Falha de conexao com a API em ${url}: ${message}`);
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Erro inesperado" }));
    throw new Error(extractErrorMessage(error));
  }

  const blob = await response.blob();
  const blobUrl = URL.createObjectURL(blob);
  const opened = window.open(blobUrl, "_blank", "noopener,noreferrer");
  if (!opened) {
    const anchor = document.createElement("a");
    anchor.href = blobUrl;
    anchor.target = "_blank";
    anchor.rel = "noreferrer";
    anchor.click();
  }
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}

export function openWorkOrderPdf(workOrderId: number): Promise<void> {
  return openProtectedFile(`/work-orders/${workOrderId}/pdf`);
}

export function openQuotePdf(quoteId: number): Promise<void> {
  return openProtectedFile(`/quotes/${quoteId}/pdf`);
}
