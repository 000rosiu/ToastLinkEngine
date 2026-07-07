export async function isAuthorized(request, env) {
  const token = env.AUTH_TOKEN;
  if (!token) return false;

  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) return false;

  return timingSafeEqual(match[1], token);
}

async function timingSafeEqual(provided, expected) {
  const [providedHash, expectedHash] = await Promise.all([sha256(provided), sha256(expected)]);
  if (providedHash.byteLength !== expectedHash.byteLength) return false;

  let diff = 0;
  const providedBytes = new Uint8Array(providedHash);
  const expectedBytes = new Uint8Array(expectedHash);

  for (let index = 0; index < providedBytes.length; index += 1) {
    diff |= providedBytes[index] ^ expectedBytes[index];
  }

  return diff === 0;
}

function sha256(value) {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
}
