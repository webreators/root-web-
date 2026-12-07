// Shared by middleware (edge) and server actions, so Web APIs only.
const eq = (a: string, b: string) => {
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
};

// Basic auth stopgap. Returns the username, or null. Locked until ADMIN_PASSWORD is set.
export function adminUser(auth: string | null): string | null {
  const pass = process.env.ADMIN_PASSWORD;
  if (!pass || !auth?.startsWith("Basic ")) return null;
  try {
    const [user, ...rest] = atob(auth.slice(6)).split(":");
    return eq(user, process.env.ADMIN_USER ?? "admin") && eq(rest.join(":"), pass) ? user : null;
  } catch {
    return null;
  }
}
