import { headers } from "next/headers";
import { adminUser } from "./admin";

// Server actions are public endpoints: re-check auth inside every one, not only in middleware.
export async function requireAdmin() {
  const user = adminUser((await headers()).get("authorization"));
  if (!user) throw new Error("Unauthorized");
  return user;
}
