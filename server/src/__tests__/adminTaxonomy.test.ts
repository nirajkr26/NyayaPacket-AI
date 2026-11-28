import { describe, expect, it, beforeAll, afterAll } from "bun:test";
import request from "supertest";
import { app } from "../app.js";
import { prisma } from "../lib/prisma.js";
import { redis } from "../lib/redis.js";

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

describe("Admin Taxonomy Management (Case Categories & Practice Areas)", () => {
  let adminToken: string;
  let citizenToken: string;
  let adminUserId: string;
  let citizenUserId: string;
  const createdCategoryIds: string[] = [];
  const createdAreaIds: string[] = [];

  beforeAll(async () => {
    const ts = Date.now();
    const admin = await prisma.user.create({
      data: {
        authUserId: `test-tax-admin-${ts}`,
        email: `tax.admin.${ts}@nyayapacket.test`,
        fullName: "Taxonomy Admin",
        role: "ADMIN",
      },
    });
    const citizen = await prisma.user.create({
      data: {
        authUserId: `test-tax-citizen-${ts}`,
        email: `tax.citizen.${ts}@nyayapacket.test`,
        fullName: "Taxonomy Citizen",
        role: "CITIZEN",
      },
    });
    adminUserId = admin.id;
    citizenUserId = citizen.id;
    adminToken = makeTestToken(admin.authUserId, admin.email, admin.fullName, "ADMIN");
    citizenToken = makeTestToken(citizen.authUserId, citizen.email, citizen.fullName, "CITIZEN");
  });

  afterAll(async () => {
    await prisma.caseCategory.deleteMany({ where: { id: { in: createdCategoryIds } } });
    await prisma.practiceArea.deleteMany({ where: { id: { in: createdAreaIds } } });
    await prisma.auditLog.deleteMany({ where: { actorId: { in: [adminUserId, citizenUserId] } } });
    await prisma.user.deleteMany({ where: { id: { in: [adminUserId, citizenUserId] } } });
    await redis.del("cache:categories:active");
  });

  it("blocks non-admin citizens from creating or listing admin categories (403)", async () => {
    const res = await request(app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${citizenToken}`)
      .send({ name: "Blocked Category" });
    expect(res.status).toBe(403);
  });

  it("allows Admin to create, update/deactivate, and delete a CaseCategory while updating public cache", async () => {
    const uniqueName = `Taxation Appeal ${Date.now()}`;
    const createRes = await request(app)
      .post("/api/v1/admin/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: uniqueName,
        description: "GST and income tax appellate documentation",
        isActive: true,
      });

    expect(createRes.status).toBe(201);
    const catId = createRes.body.data.id;
    createdCategoryIds.push(catId);

    // Public endpoint should include the newly created active category
    const publicRes1 = await request(app).get("/api/v1/categories");
    expect(publicRes1.status).toBe(200);
    expect(publicRes1.body.data.some((c: any) => c.id === catId)).toBe(true);

    // Deactivate category
    const patchRes = await request(app)
      .patch(`/api/v1/admin/categories/${catId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.isActive).toBe(false);

    // Public endpoint should exclude deactivated category
    const publicRes2 = await request(app).get("/api/v1/categories");
    expect(publicRes2.status).toBe(200);
    expect(publicRes2.body.data.some((c: any) => c.id === catId)).toBe(false);

    // Delete unused category
    const delRes = await request(app)
      .delete(`/api/v1/admin/categories/${catId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
  });

  it("allows Admin to create, update, and delete a PracticeArea", async () => {
    const uniqueName = `Maritime Law ${Date.now()}`;
    const createRes = await request(app)
      .post("/api/v1/admin/practice-areas")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: uniqueName, description: "Shipping & admiralty disputes" });

    expect(createRes.status).toBe(201);
    const areaId = createRes.body.data.id;
    createdAreaIds.push(areaId);

    const patchRes = await request(app)
      .patch(`/api/v1/admin/practice-areas/${areaId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ description: "Updated admiralty & maritime disputes" });
    expect(patchRes.status).toBe(200);

    const delRes = await request(app)
      .delete(`/api/v1/admin/practice-areas/${areaId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
  });
});
