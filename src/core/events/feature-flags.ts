/** Returns true only when ENABLE_EVENT_RESET is explicitly set to "true" in env. */
export function isEventResetEnabled(): boolean {
  return process.env.ENABLE_EVENT_RESET?.trim().toLowerCase() === "true";
}
