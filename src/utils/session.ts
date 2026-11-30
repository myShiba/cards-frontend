// The logged-in user, saved in the browser's localStorage so it survives
// page reloads. The token proves to the API who the user is.
export interface Session {
  token: string;
  id: string;
  firstName?: string;
  lastName?: string;
  shelterName?: string;
  role?: string;
}

const STORAGE_KEY = "user_data";

export function getSession(): Session | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    const session = JSON.parse(stored) as Session;
    return session.token && session.id ? session : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function getSessionName(session: Session): string {
  const personalName = `${session.firstName ?? ""} ${session.lastName ?? ""}`.trim();
  if (session.role === "shelter") return session.shelterName || personalName || "Shelter";
  return personalName || "User";
}

export function clearSession(): void {
  localStorage.removeItem(STORAGE_KEY);
}
