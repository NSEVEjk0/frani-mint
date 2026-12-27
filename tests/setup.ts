import fs from "node:fs";

const dbPath = `/tmp/frani-mint-test-${process.pid}.db`;
try {
  fs.rmSync(dbPath, { force: true });
} catch {
  /* ignore */
}

(process.env as Record<string, string>).NODE_ENV = "test";
process.env.FRANI_DATABASE_URL = `file:${dbPath}`;
process.env.REGISTRY_SIGNING_KEY = "11".repeat(32);
process.env.AUTH_SECRET = "test-auth-secret-frani-mint-0123456789abcdef";
process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
process.env.PLATFORM_FEE_BPS = "0";
delete process.env.TURSO_DATABASE_URL;
delete process.env.TURSO_AUTH_TOKEN;
