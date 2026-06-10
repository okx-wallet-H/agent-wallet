import { v4 as uuidv4 } from "uuid";
import type { AnthropicMessage } from "./claude";

interface ChatSession {
  id: string;
  messages: AnthropicMessage[];
  createdAt: Date;
}

const sessions = new Map<string, ChatSession>();
const MAX_SESSIONS = 100;
const MAX_SESSION_AGE_MS = 24 * 60 * 60 * 1000;

function cleanupOldSessions() {
  if (sessions.size <= MAX_SESSIONS) return;
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (now - session.createdAt.getTime() > MAX_SESSION_AGE_MS) {
      sessions.delete(id);
    }
  }
}

export function createSession(): string {
  cleanupOldSessions();
  const id = uuidv4();
  sessions.set(id, {
    id,
    messages: [],
    createdAt: new Date(),
  });
  return id;
}

export function getSession(id: string): ChatSession | undefined {
  return sessions.get(id);
}

export function getMessages(id: string): AnthropicMessage[] {
  return sessions.get(id)?.messages || [];
}

export function addMessages(id: string, newMessages: AnthropicMessage[]): void {
  let session = sessions.get(id);
  if (!session) {
    cleanupOldSessions();
    session = { id, messages: [], createdAt: new Date() };
    sessions.set(id, session);
  }
  session.messages.push(...newMessages);
  if (session.messages.length > 50) {
    session.messages = session.messages.slice(-50);
  }
  session.createdAt = new Date();
}

export function clearSession(id: string): void {
  sessions.delete(id);
}

export function sessionExists(id: string): boolean {
  return sessions.has(id);
}
