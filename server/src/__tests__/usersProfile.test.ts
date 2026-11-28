import { describe, expect, it, beforeAll, afterAll } from "bun:test";
import request from "supertest";
import { app } from "../app.js";
import { prisma } from "../lib/prisma.js";

function makeTestToken(sub: string, email: string, name: string, role: string) {
  const toBase64Url = (str: string) =>
    Buffer.from(str).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const header = toBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = toBase64Url(
    JSON.stringify({
      sub,
      email,
      name,
      role,
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  );
  return `${header}.${payload}.mock_signature`;
}

describe("User Profile & Avatar Management", () => {
  let citizenUserId: string;
  let citizenToken: string;

  beforeAll(async () => {
    const ts = Date.now();
    const citizen = await prisma.user.create({
      data: {
        authUserId: `test-prof-citizen-${ts}`,
        email: `prof.citizen.${ts}@nyayapacket.test`,
        fullName: "Original Citizen",
        role: "CITIZEN",
      },
    });
    citizenUserId = citizen.id;
    citizenToken = makeTestToken(citizen.authUserId, citizen.email, citizen.fullName, "CITIZEN");
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { actorId: citizenUserId } });
    await prisma.user.deleteMany({ where: { id: citizenUserId } });
  });

  it("PATCH /api/v1/users/me updates fullName and phone while blocking role escalation", async () => {
    const res = await request(app)
      .patch("/api/v1/users/me")
      .set("Authorization", `Bearer ${citizenToken}`)
      .send({
        fullName: "Updated Citizen Name",
        phone: "+91 9876543210",
        role: "ADMIN",
      });

    expect(res.status).toBe(200);
    expect(res.body.data.fullName).toBe("Updated Citizen Name");
    expect(res.body.data.phone).toBe("+919876543210");
    expect(res.body.data.role).toBe("CITIZEN");

    // Subsequent /auth/me with original token must NOT revert the saved fullName
    const meRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${citizenToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.fullName).toBe("Updated Citizen Name");
    expect(meRes.body.data.phone).toBe("+919876543210");

    // Raw 10-digit phone auto-prefixes +91; 9-digit phone is rejected
    const rawRes = await request(app)
      .patch("/api/v1/users/me")
      .set("Authorization", `Bearer ${citizenToken}`)
      .send({ phone: "9123456789" });
    expect(rawRes.status).toBe(200);
    expect(rawRes.body.data.phone).toBe("+919123456789");

    const badRes = await request(app)
      .patch("/api/v1/users/me")
      .set("Authorization", `Bearer ${citizenToken}`)
      .send({ phone: "123456789" });
    expect(badRes.status).toBe(422);

    // Name auto-capitalization & whitespace normalization; invalid characters rejected
    const fmtRes = await request(app)
      .patch("/api/v1/users/me")
      .set("Authorization", `Bearer ${citizenToken}`)
      .send({ fullName: "  niraj   gupta  " });
    expect(fmtRes.status).toBe(200);
    expect(fmtRes.body.data.fullName).toBe("Niraj Gupta");

    const badNameRes = await request(app)
      .patch("/api/v1/users/me")
      .set("Authorization", `Bearer ${citizenToken}`)
      .send({ fullName: "Niraj123" });
    expect(badNameRes.status).toBe(422);
  });

  it("POST /api/v1/users/me/avatar uploads avatar image and DELETE removes it", async () => {
    const pngBytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const uploadRes = await request(app)
      .post("/api/v1/users/me/avatar")
      .set("Authorization", `Bearer ${citizenToken}`)
      .set("Content-Type", "image/png")
      .send(pngBytes);

    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.data.profileImage).toContain(`/api/v1/users/${citizenUserId}/avatar`);

    const delRes = await request(app)
      .delete("/api/v1/users/me/avatar")
      .set("Authorization", `Bearer ${citizenToken}`);

    expect(delRes.status).toBe(200);
    expect(delRes.body.data.profileImage).toBeNull();
  });
});
