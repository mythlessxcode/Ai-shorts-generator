export const DEV_SESSION_COOKIE = "dev_session";

export function devClerkId(email: string) {
  return `dev_${email.trim().toLowerCase()}`;
}
