export type EventStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";

export interface EventSummary {
  id: string;
  title: string;
  description: string | null;
  status: EventStatus;
  eventDate: Date | null;
  totalPrice: number;
  createdAt: Date;
}

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  DRAFT: "Draf",
  ACTIVE: "Aktif",
  ARCHIVED: "Diarsipkan",
};

export function getEventStatusLabel(status: EventStatus): string {
  return EVENT_STATUS_LABELS[status];
}
