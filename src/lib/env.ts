function isUsableSecret(value: string | undefined, prefix: string) {
  if (!value || !value.startsWith(prefix)) return false;
  if (value.includes("...") || value.includes("placeholder")) return false;
  return value.length > prefix.length + 8;
}

export function isClerkConfigured() {
  return (
    isUsableSecret(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, "pk_") &&
    isUsableSecret(process.env.CLERK_SECRET_KEY, "sk_")
  );
}

export function isArcjetConfigured() {
  return isUsableSecret(process.env.ARCJET_KEY, "ajkey_");
}

export function isS3Configured() {
  return Boolean(
    process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY &&
      process.env.AWS_S3_BUCKET_NAME &&
      process.env.AWS_REGION,
  );
}

export function isOpenAiConfigured() {
  return isUsableSecret(process.env.OPENAI_API_KEY, "sk-");
}

export function isGeminiConfigured() {
  return isUsableSecret(process.env.GEMINI_API_KEY, "AIza");
}

export function isZernioConfigured() {
  return isUsableSecret(process.env.ZERNIO_API_KEY, "zernio_");
}
