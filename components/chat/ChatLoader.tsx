import { ChatAssistant } from "@/components/chat/ChatAssistant";
import { getCurrentUser } from "@/lib/auth/session";
import { greetingName } from "@/lib/greeting-name";

/** Reads the signed-in user's real first name (never an e-mail prefix or username) only to greet them on screen; it is never sent to the AI. */
export async function ChatLoader() {
  if (!process.env.GEMINI_API_KEY) return null;
  const user = await getCurrentUser();
  const firstName = greetingName(user?.fullName, user?.email);
  return <ChatAssistant enabled firstName={firstName} signedIn={Boolean(user)} />;
}
