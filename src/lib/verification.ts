const verificationCodePattern = /^[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*$/;

export function normalizeVerificationCode(raw: string): string | undefined {
  const value = raw.trim();
  if (!value || value.length > 64 || !verificationCodePattern.test(value)) return undefined;
  return value.toUpperCase();
}
