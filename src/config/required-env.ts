/**
 * Reads a required environment variable, throwing immediately instead of
 * silently falling back to a hardcoded default. A JWT-signing secret in
 * particular must never have a fallback: a committed, publicly-visible
 * default string means anyone who reads this repo could forge a valid
 * admin token the moment a deployment forgets to set the real one.
 */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. Refusing to start with an insecure default.`,
    );
  }
  return value;
}
