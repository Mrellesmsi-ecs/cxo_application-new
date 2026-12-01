import type { User } from "../types";

// Replace with real API calls (fetch/axios) when your backend is ready.
export async function loginRequest(email: string, password: string): Promise<User> {
  await new Promise((r) => setTimeout(r, 900));
  if (password.length < 6) throw new Error("Invalid credentials");
  return { id: "1", name: "Alex Morgan", email, role: "Chief Executive Officer" };
}
