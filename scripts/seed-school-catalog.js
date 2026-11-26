import env from "../src/config/env.js";
import { prisma, pool, withDeleted } from "../src/config/prisma.js";
import { hashPassword } from "../src/utils/crypto.js";

if (env.NODE_ENV === "production") throw new Error("Data contoh tidak boleh dibuat di production");

const outlets = [
  { name: "Tallero Auto Jakarta Barat (Demo)", address: "Jl. Panjang No. 88, Kebon Jeruk, Jakarta Barat", latitude: -6.1852, longitude: 106.7712 },
  { name: "Tallero Auto Jakarta Timur (Demo)", address: "Jl. Raden Inten II No. 45, Duren Sawit, Jakarta Timur", latitude: -6.2345, longitude: 106.9123 },
  { name: "Tallero Auto Jakarta Selatan (Demo)", address: "Jl. Warung Buncit Raya No. 120, Mampang Prapatan, Jakarta Selatan", latitude: -6.2537, longitude: 106.8287 },
];
const services = [
  { name: "Pemeriksaan umum mobil", price: 75000, estimatedMinutes: 45, vehicleType: "CAR" },
  { name: "Ganti oli mobil", price: 65000, estimatedMinutes: 45, vehicleType: "CAR" },
  { name: "Pemeriksaan umum motor", price: 35000, estimatedMinutes: 30, vehicleType: "MOTORCYCLE" },
  { name: "Ganti oli motor", price: 25000, estimatedMinutes: 30, vehicleType: "MOTORCYCLE" },
];
const parts = [
  { sku: "DEMO-OLI-MOBIL", name: "Oli mesin mobil 1 liter", price: 95000, stock: 30, unit: "botol" },
  { sku: "DEMO-OLI-MOTOR", name: "Oli mesin motor 1 liter", price: 55000, stock: 30, unit: "botol" },
  { sku: "DEMO-FILTER-OLI", name: "Filter oli universal", price: 45000, stock: 20, unit: "pcs" },
];

try {
  const demoMechanicHash = await hashPassword("MekanikTallero123!");
  await prisma.$transaction(async (tx) => {
    for (const [index, outlet] of outlets.entries()) {
      const existing = await withDeleted.outlet.findFirst({ where: { name: outlet.name } });
      const branch = existing ?? await tx.outlet.create({ data: { ...outlet, openDays: [1, 2, 3, 4, 5, 6], openTime: "08:00", closeTime: "17:00", slotMinutes: 60, slotCapacity: 3, timezone: "Asia/Jakarta", isActive: true } });
      const email = `mekanik.demo${index + 1}@tallero.test`;
      if (!(await withDeleted.user.findUnique({ where: { email } }))) {
        await tx.user.create({ data: { name: `Mekanik Demo ${index + 1}`, email, phone: `+62812123450${index + 1}`, passwordHash: demoMechanicHash, role: "MECHANIC", outletId: branch.id, isActive: true, isVerified: true, mustChangePassword: false } });
      }
    }
    let category = await withDeleted.category.findFirst({ where: { name: "Perawatan dasar" } });
    if (!category) category = await tx.category.create({ data: { name: "Perawatan dasar" } });
    for (const service of services) {
      if (!(await withDeleted.service.findFirst({ where: { name: service.name } }))) {
        await tx.service.create({ data: { ...service, categoryId: category.id, description: `Layanan ${service.name.toLowerCase()} di outlet Tallero Auto.`, isActive: true } });
      }
    }
    for (const part of parts) {
      if (!(await withDeleted.sparepart.findUnique({ where: { sku: part.sku } }))) {
        await tx.sparepart.create({ data: { ...part, isActive: true } });
      }
    }
  });
  process.stdout.write("Data sekolah tersedia: 3 outlet, 3 mekanik demo, 4 layanan, 3 suku cadang (idempotent).\n");
} finally {
  await prisma.$disconnect();
  await pool.end();
}
