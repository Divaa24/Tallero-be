const prisma = require("../src/config/prisma.config");

const OUTLETS = [
  {
    name: "Tallero Auto Center - Sudirman",
    address: "Jl. Jend. Sudirman Kav. 52-53, Jakarta Selatan",
    phone: "+62215550101",
    latitude: -6.2246,
    longitude: 106.8097,
    isActive: true,
  },
  {
    name: "Tallero Express - Kemang",
    address: "Jl. Kemang Raya No. 48, Jakarta Selatan",
    phone: "+62215550102",
    latitude: -6.2607,
    longitude: 106.8133,
    isActive: true,
  },
  {
    name: "Tallero Workshop - Bandung",
    address: "Jl. Ir. H. Juanda No. 112, Dago, Bandung",
    phone: "+62225550103",
    latitude: -6.8906,
    longitude: 107.6128,
    isActive: true,
  },
];

const CATEGORIES = [
  "Berkala",
  "Ganti Oli",
  "Kelistrikan",
  "Cuci & Salon",
  "Rem & Kaki",
  "AC Mobil",
  "Tune Up",
];

const SERVICES = [
  {
    categoryName: "Berkala",
    name: "Servis Berkala 10.000 KM",
    price: 450000,
    estimatedTime: 90,
  },
  {
    categoryName: "Ganti Oli",
    name: "Ganti Oli Mesin Full Synthetic 4L",
    price: 385000,
    estimatedTime: 45,
  },
  {
    categoryName: "Kelistrikan",
    name: "Cek Kelistrikan & Penggantian Aki",
    price: 150000,
    estimatedTime: 30,
  },
  {
    categoryName: "Cuci & Salon",
    name: "Cuci Premium & Interior Detailing",
    price: 180000,
    estimatedTime: 75,
  },
  {
    categoryName: "Rem & Kaki",
    name: "Servis Rem & Balancing 4 Roda",
    price: 320000,
    estimatedTime: 60,
  },
  {
    categoryName: "Rem & Kaki",
    name: "Spooring 3D & Cek Kaki-Kaki",
    price: 275000,
    estimatedTime: 60,
  },
  {
    categoryName: "AC Mobil",
    name: "Cuci Evaporator & Isi Freon AC",
    price: 350000,
    estimatedTime: 60,
  },
  {
    categoryName: "Tune Up",
    name: "Tune Up Mesin Injeksi & Scanner OBD",
    price: 420000,
    estimatedTime: 90,
  },
];

async function upsertOutlet(outlet) {
  const existing = await prisma.outlet.findFirst({
    where: { name: outlet.name },
  });
  if (existing) {
    return prisma.outlet.update({
      where: { id: existing.id },
      data: outlet,
    });
  }
  return prisma.outlet.create({ data: outlet });
}

async function upsertCategory(name) {
  const existing = await prisma.category.findFirst({
    where: { name },
  });
  if (existing) return existing;
  return prisma.category.create({ data: { name } });
}

async function upsertService(service, categoryId) {
  const existing = await prisma.service.findFirst({
    where: { name: service.name },
  });
  const data = {
    categoryId,
    name: service.name,
    price: service.price,
    estimatedTime: service.estimatedTime,
  };
  if (existing) {
    return prisma.service.update({
      where: { id: existing.id },
      data,
    });
  }
  return prisma.service.create({ data });
}

async function main() {
  for (const outlet of OUTLETS) {
    await upsertOutlet(outlet);
  }

  const categoryMap = new Map();
  for (const categoryName of CATEGORIES) {
    const category = await upsertCategory(categoryName);
    categoryMap.set(categoryName, category.id);
  }

  for (const service of SERVICES) {
    const categoryId = categoryMap.get(service.categoryName);
    await upsertService(service, categoryId);
  }

  const [outletCount, categoryCount, serviceCount] = await Promise.all([
    prisma.outlet.count(),
    prisma.category.count(),
    prisma.service.count(),
  ]);

  console.log(
    `Seed completed: ${outletCount} outlets, ${categoryCount} categories, ${serviceCount} services.`
  );
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
