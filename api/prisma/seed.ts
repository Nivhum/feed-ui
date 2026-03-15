import { PrismaClient, MediaType } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create inventory sources
  const source1 = await prisma.inventorySource.create({
    data: {
      name: 'Downtown Digital Network',
      description: 'Premium digital out-of-home displays in downtown area',
      isActive: true,
    },
  });

  const source2 = await prisma.inventorySource.create({
    data: {
      name: 'Web Display Network',
      description: 'Web-based advertising inventory',
      isActive: true,
    },
  });

  const source3 = await prisma.inventorySource.create({
    data: {
      name: 'Venue Network',
      description: 'In-venue advertising displays',
      isActive: true,
    },
  });

  // Create inventory units
  const units = [
    // DOOH units
    {
      sourceId: source1.id,
      name: 'Times Square Billboard #1',
      description: 'Large format digital billboard',
      location: { lat: 40.7580, lng: -73.9855, address: 'Times Square, New York, NY' },
      mediaType: MediaType.DOOH,
      pricing: {
        basePrice: 100,
        pricePerPlay: 0.5,
        pricePerImpression: 0.05,
      },
      isActive: true,
      capacity: {
        maxPlaysPerDay: 500,
        maxImpressionsPerDay: 5000,
      },
    },
    {
      sourceId: source1.id,
      name: 'Airport Terminal Display',
      description: 'Digital display in airport terminal',
      location: { lat: 40.6413, lng: -73.7781, address: 'JFK Airport, Queens, NY' },
      mediaType: MediaType.DOOH,
      pricing: {
        basePrice: 80,
        pricePerPlay: 0.4,
        pricePerImpression: 0.04,
      },
      isActive: true,
      capacity: {
        maxPlaysPerDay: 300,
        maxImpressionsPerDay: 3000,
      },
    },
    // WEB units
    {
      sourceId: source2.id,
      name: 'News Website Banner',
      description: 'Top banner on news website',
      location: null,
      mediaType: MediaType.WEB,
      pricing: {
        basePrice: 50,
        pricePerImpression: 0.02,
        pricePerClick: 0.5,
      },
      isActive: true,
      capacity: {
        maxImpressionsPerDay: 10000,
        maxClicksPerDay: 200,
      },
    },
    {
      sourceId: source2.id,
      name: 'Blog Sidebar Ad',
      description: 'Sidebar advertisement on blog',
      location: null,
      mediaType: MediaType.WEB,
      pricing: {
        basePrice: 30,
        pricePerImpression: 0.01,
        pricePerClick: 0.3,
      },
      isActive: true,
      capacity: {
        maxImpressionsPerDay: 5000,
        maxClicksPerDay: 100,
      },
    },
    // IN_VENUE units
    {
      sourceId: source3.id,
      name: 'Stadium Scoreboard',
      description: 'Digital scoreboard display',
      location: { lat: 40.7505, lng: -73.9934, address: 'Madison Square Garden, New York, NY' },
      mediaType: MediaType.IN_VENUE,
      pricing: {
        basePrice: 120,
        pricePerPlay: 0.6,
        pricePerImpression: 0.06,
      },
      isActive: true,
      capacity: {
        maxPlaysPerDay: 200,
        maxImpressionsPerDay: 2000,
      },
    },
    {
      sourceId: source3.id,
      name: 'Concert Hall Display',
      description: 'Digital display in concert hall',
      location: { lat: 40.7614, lng: -73.9776, address: 'Carnegie Hall, New York, NY' },
      mediaType: MediaType.IN_VENUE,
      pricing: {
        basePrice: 90,
        pricePerPlay: 0.45,
        pricePerImpression: 0.045,
      },
      isActive: true,
      capacity: {
        maxPlaysPerDay: 250,
        maxImpressionsPerDay: 2500,
      },
    },
  ];

  for (const unit of units) {
    await prisma.inventoryUnit.create({ data: unit });
  }

  console.log('✅ Seeding complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

