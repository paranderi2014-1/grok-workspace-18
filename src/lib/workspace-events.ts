export type DashboardTab =
  | "casos"
  | "ia"
  | "docs"
  | "calendar"
  | "tasks"
  | "forms"
  | "alertas"
  | "finanzas";

export interface NavigateTabDetail {
  tab: DashboardTab;
  caseId?: string;
}

export const LEXIA_NAVIGATE_EVENT = "lexia:navigate-tab";

export function navigateToWorkspaceTab(tab: DashboardTab, caseId?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<NavigateTabDetail>(LEXIA_NAVIGATE_EVENT, {
      detail: { tab, caseId },
    }),
  );
  const target = document.getElementById("plataforma");
  if (target) {
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}
