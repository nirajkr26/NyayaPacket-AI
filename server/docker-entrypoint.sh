#!/bin/sh
set -e

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
  if [ -d "prisma/migrations" ] && [ "$(ls -A prisma/migrations 2>/dev/null)" ]; then
    echo "🔄 Running Prisma database migrations..."
    bunx prisma migrate deploy
  else
    echo "🔄 Syncing Prisma schema to database (prisma db push)..."
    bunx prisma db push --skip-generate
  fi
fi

if [ "${RUN_DEMO_SEED:-false}" = "true" ]; then
  echo "🌱 Ensuring essential taxonomy (CaseCategory & PracticeArea)..."
  bun run prisma/seed.ts
  echo "🌱 Checking initial demo accounts..."
  bun -e '
    import { PrismaClient } from "@prisma/client";
    const prisma = new PrismaClient();
    const subFor = (role: string, email: string) => {
      const h = Buffer.from(email).toString("base64").replace(/[^a-zA-Z0-9]/g, "").slice(0, 16);
      return `np_${role.toLowerCase()}_${h}`;
    };
    try {
      const count = await prisma.user.count();
      if (count === 0) {
        await prisma.user.create({
          data: {
            authUserId: subFor("ADMIN", "admin@nyayapacket.in"),
            email: "admin@nyayapacket.in",
            fullName: "Demo Administrator",
            role: "ADMIN",
            isActive: true,
          },
        });
        await prisma.user.create({
          data: {
            authUserId: subFor("CITIZEN", "rahul.sharma@nyayapacket.in"),
            email: "rahul.sharma@nyayapacket.in",
            fullName: "Rahul Sharma",
            role: "CITIZEN",
            isActive: true,
          },
        });
        await prisma.user.create({
          data: {
            authUserId: subFor("LAWYER", "vikram.sharma@nyayapacket.in"),
            email: "vikram.sharma@nyayapacket.in",
            fullName: "Adv. Vikram Sharma",
            role: "LAWYER",
            isActive: true,
            lawyerProfile: {
              create: {
                barCouncilNumber: "D/1842/2016",
                stateBarCouncil: "Bar Council of Delhi",
                enrollmentYear: 2016,
                experienceYears: 10,
                city: "New Delhi",
                state: "Delhi",
                bio: "Practicing Advocate specializing in Consumer Protection, Tenancy, and Civil Recovery.",
                languages: ["English", "Hindi"],
                verificationStatus: "APPROVED",
                isListed: true,
                isAvailable: true,
              },
            },
          },
        });
        console.log("✅ Seeded 1 Admin, 1 Demo Citizen, and 1 Demo Lawyer.");
      } else {
        console.log(`ℹ️ Database already has ${count} user(s); skipping demo seed.`);
      }
    } finally {
      await prisma.$disconnect();
    }
  '
fi

exec "$@"
