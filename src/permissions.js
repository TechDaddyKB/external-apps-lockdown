// Discord permissions are 64-bit numbers sent as strings, so we use BigInt.
export const ADMINISTRATOR = 1n << 3n;
export const USE_EXTERNAL_APPS = 1n << 50n;

export const has = (perms, bit) => (BigInt(perms ?? 0) & bit) === bit;
export const add = (perms, bit) => (BigInt(perms ?? 0) | bit).toString();
export const remove = (perms, bit) => (BigInt(perms ?? 0) & ~bit).toString();
