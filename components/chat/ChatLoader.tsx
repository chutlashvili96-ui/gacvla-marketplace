import { ChatAssistant } from "@/components/chat/ChatAssistant";
import { getCurrentUser } from "@/lib/auth/session";

/** Reads the signed-in user's first name only to greet them on screen; it is never sent to the AI. */
export async function ChatLoader() {
  if (!process.env.GEMINI_API_KEY) return null;
  const user = await getCurrentUser();
  const firstName = user?.fullName?.trim().split(/\s+/)[0]?.slice(0, 24) ?? "";
  return <ChatAssistant enabled firstName={firstName} />;
}
