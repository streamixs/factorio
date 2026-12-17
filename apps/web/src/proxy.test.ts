import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { proxy } from "./proxy";

const ORIGINAL_USER = process.env.WEB_AUTH_USER;
const ORIGINAL_PASSWORD = process.env.WEB_AUTH_PASSWORD;

function basicHeader(value: string): string {
  return `Basic ${Buffer.from(value, "utf8").toString("base64")}`;
}

function requestWithAuthorization(authorization?: string): NextRequest {
  const headers = new Headers();
  if (authorization !== undefined) {
    headers.set("authorization", authorization);
  }
  return new NextRequest("http://localhost/", { headers });
}

describe("proxy Basic auth", () => {
  beforeEach(() => {
    process.env.WEB_AUTH_USER = "user";
    process.env.WEB_AUTH_PASSWORD = "pässwörd";
  });

  afterEach(() => {
    if (ORIGINAL_USER === undefined) {
      delete process.env.WEB_AUTH_USER;
    } else {
      process.env.WEB_AUTH_USER = ORIGINAL_USER;
    }
    if (ORIGINAL_PASSWORD === undefined) {
      delete process.env.WEB_AUTH_PASSWORD;
    } else {
      process.env.WEB_AUTH_PASSWORD = ORIGINAL_PASSWORD;
    }
  });

  it("accepts a non-ASCII password encoded as UTF-8", async () => {
    const response = await proxy(
      requestWithAuthorization(basicHeader("user:pässwörd")),
    );

    expect(response.status).toBe(200);
  });

  it("accepts a non-ASCII username encoded as UTF-8", async () => {
    process.env.WEB_AUTH_USER = "üser";
    process.env.WEB_AUTH_PASSWORD = "secret-🔐";

    const response = await proxy(
      requestWithAuthorization(basicHeader("üser:secret-🔐")),
    );

    expect(response.status).toBe(200);
  });

  it("keeps accepting ASCII credentials", async () => {
    process.env.WEB_AUTH_USER = "admin";
    process.env.WEB_AUTH_PASSWORD = "plain-password";

    const response = await proxy(
      requestWithAuthorization(basicHeader("admin:plain-password")),
    );

    expect(response.status).toBe(200);
  });

  it("rejects a wrong password with a Basic challenge", async () => {
    const response = await proxy(
      requestWithAuthorization(basicHeader("user:wrong")),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toBe(
      'Basic realm="Factorio Platform", charset="UTF-8"',
    );
  });

  it("rejects malformed base64 with a Basic challenge", async () => {
    const response = await proxy(
      requestWithAuthorization("Basic !!!not-base64!!!"),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toBe(
      'Basic realm="Factorio Platform", charset="UTF-8"',
    );
  });

  it("rejects a missing Authorization header with a Basic challenge", async () => {
    const response = await proxy(requestWithAuthorization());

    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toBe(
      'Basic realm="Factorio Platform", charset="UTF-8"',
    );
  });
});
