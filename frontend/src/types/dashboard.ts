export type DashboardMetric = {
  label: string;
  value: string;
  tone: "blue" | "slate" | "yellow" | "red" | "green";
};

export type AttentionItem = {
  title: string;
  detail: string;
  status: string;
};

export type DashboardResponse = {
  operational: DashboardMetric[];
  commercial: DashboardMetric[];
  financial: DashboardMetric[];
  attention: AttentionItem[];
};
