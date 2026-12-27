export function ticketCode(eventId: string, key: string): string {
  return `YORIAI:1:${eventId}:${key}`;
}

export function parseTicketCode(value: string, eventId: string): string | null {
  const prefix = `YORIAI:1:${eventId}:`;
  if (!value.startsWith(prefix)) return null;
  const key = value.slice(prefix.length);
  return /^[a-f0-9]{64}$/.test(key) ? key : null;
}
