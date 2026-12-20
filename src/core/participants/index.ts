export interface ParticipantInput {
  eventId: string;
  name: string;
  code: string;
}

export interface ParticipantRecord extends ParticipantInput {
  id: string;
  createdAt: Date;
}

export function normalizeParticipantCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, "-");
}

export function generateParticipantCode(index: number, prefix = "P"): string {
  const padded = String(Math.max(1, index)).padStart(3, "0");
  return `${prefix.toUpperCase()}-${padded}`;
}

/** Natural numeric sort for participant codes/nomor urut (e.g. 1, 2, 10). */
export function compareParticipantCode(a: string, b: string): number {
  return a.localeCompare(b, "id", { numeric: true, sensitivity: "base" });
}
