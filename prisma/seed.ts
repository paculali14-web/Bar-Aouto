import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Barış Auto başlangıç verileri hazırlanıyor...');

  // 1. Varsayılan Yönetici (PIN: 1234) ve Yıkama Personeli (PIN: 0000)
  await prisma.user.upsert({
    where: { pinCode: '1234' },
    update: {},
    create: {
      name: 'Barış Yönetici',
      pinCode: '1234',
      roleLabel: 'Yönetici',
      isActive: true,
      canManageVehicles: true,
      canTakePayments: true,
      canManageServices: true,
      canManageCampaigns: true,
      canViewReports: true,
      canManageExpenses: true,
      canManageUsers: true,
    },
  });

  await prisma.user.upsert({
    where: { pinCode: '0000' },
    update: {},
    create: {
      name: 'Yıkama Personeli',
      pinCode: '0000',
      roleLabel: 'Yıkama Personeli',
      isActive: true,
      canManageVehicles: true,
      canTakePayments: false,
      canManageServices: false,
      canManageCampaigns: false,
      canViewReports: false,
      canManageExpenses: false,
      canManageUsers: false,
    },
  });

  // 2. Temel Hizmet ve Ürün Kataloğu
  const existingItems = await prisma.catalogItem.count();
  if (existingItems === 0) {
    const icDis = await prisma.catalogItem.create({
      data: {
        name: 'İç-Dış Yıkama',
        type: 'SERVICE',
        pricesByVehicleType: JSON.stringify({
          SEDAN: 400,
          HATCHBACK: 380,
          SUV: 500,
          COMMERCIAL: 600,
          MOTORCYCLE: 200,
        }),
        isActive: true,
      },
    });

    await prisma.catalogItem.create({
      data: {
        name: 'Dış Yıkama',
        type: 'SERVICE',
        pricesByVehicleType: JSON.stringify({
          SEDAN: 250,
          HATCHBACK: 230,
          SUV: 300,
          COMMERCIAL: 350,
          MOTORCYCLE: 150,
        }),
        isActive: true,
      },
    });

    await prisma.catalogItem.create({
      data: {
        name: 'Motor Yıkama',
        type: 'SERVICE',
        pricesByVehicleType: JSON.stringify({
          SEDAN: 350,
          HATCHBACK: 350,
          SUV: 400,
          COMMERCIAL: 450,
          MOTORCYCLE: 200,
        }),
        isActive: true,
      },
    });

    const hizliCila = await prisma.catalogItem.create({
      data: {
        name: 'Hızlı Cila',
        type: 'SERVICE',
        pricesByVehicleType: JSON.stringify({
          SEDAN: 250,
          HATCHBACK: 250,
          SUV: 300,
          COMMERCIAL: 350,
          MOTORCYCLE: 150,
        }),
        isActive: true,
      },
    });

    await prisma.catalogItem.create({
      data: {
        name: 'Detaylı İç Temizlik',
        type: 'SERVICE',
        pricesByVehicleType: JSON.stringify({
          SEDAN: 1800,
          HATCHBACK: 1700,
          SUV: 2200,
          COMMERCIAL: 2500,
          MOTORCYCLE: 500,
        }),
        isActive: true,
      },
    });

    await prisma.catalogItem.create({
      data: {
        name: 'Araç Kokusu',
        type: 'PRODUCT',
        pricesByVehicleType: JSON.stringify({ DEFAULT: 75 }),
        stockQuantity: 40,
        isActive: true,
      },
    });

    await prisma.catalogItem.create({
      data: {
        name: 'Cam Suyu (5L)',
        type: 'PRODUCT',
        pricesByVehicleType: JSON.stringify({ DEFAULT: 120 }),
        stockQuantity: 25,
        isActive: true,
      },
    });

    await prisma.catalogItem.create({
      data: {
        name: 'Çay / Kahve',
        type: 'PRODUCT',
        pricesByVehicleType: JSON.stringify({ DEFAULT: 35 }),
        stockQuantity: 100,
        isActive: true,
      },
    });

    // 3. Örnek Sadakat Kampanyası
    const existingCampaigns = await prisma.campaign.count();
    if (existingCampaigns === 0) {
      await prisma.campaign.create({
        data: {
          name: '5 Yıkamaya 6. Yıkama %50 İndirimli',
          campaignType: 'LOYALTY_COUNT',
          triggerWashCount: 5,
          discountValue: 50,
          targetItemIds: JSON.stringify([icDis.id]),
          isActive: true,
        },
      });

      await prisma.campaign.create({
        data: {
          name: 'İç-Dış Yıkamaya Hızlı Cila Hediye (Tanıtım)',
          campaignType: 'FREE_ITEM',
          discountValue: 0,
          targetItemIds: JSON.stringify([icDis.id]),
          freeItemId: hizliCila.id,
          isActive: false,
        },
      });
    }
  }

  console.log('Barış Auto başlangıç verileri başarıyla oluşturuldu.');
}

main()
  .catch((e) => {
    console.error('Seed hatası:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
