import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { MediaType } from '@prisma/client';

export const inventoryRouter = Router();
inventoryRouter.use(authenticate);

// Search inventory
inventoryRouter.get('/search', async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      mediaType: z.nativeEnum(MediaType).optional(),
      lat: z.string().optional(),
      lng: z.string().optional(),
      radius: z.string().optional(), // in km
      minPrice: z.string().optional(),
      maxPrice: z.string().optional(),
      page: z.string().optional().default('1'),
      pageSize: z.string().optional().default('20'),
    });

    const query = schema.parse(req.query);

    const where: any = {
      isActive: true,
    };

    if (query.mediaType) {
      where.mediaType = query.mediaType;
    }

    // Price filtering (simplified - would need to parse JSON pricing field)
    // For now, just filter by active status

    const page = parseInt(query.page);
    const pageSize = parseInt(query.pageSize);
    const skip = (page - 1) * pageSize;

    const [units, total] = await Promise.all([
      prisma.inventoryUnit.findMany({
        where,
        include: {
          source: true,
        },
        skip,
        take: pageSize,
      }),
      prisma.inventoryUnit.count({ where }),
    ]);

    // If lat/lng provided, calculate distance and sort (simplified)
    let sortedUnits = units;
    if (query.lat && query.lng) {
      const lat = parseFloat(query.lat);
      const lng = parseFloat(query.lng);
      const radius = query.radius ? parseFloat(query.radius) : 10; // default 10km

      sortedUnits = units
        .map(unit => {
          const location = unit.location as any;
          if (!location?.lat || !location?.lng) return { ...unit, distance: Infinity };

          // Haversine formula (simplified)
          const R = 6371; // Earth radius in km
          const dLat = ((location.lat - lat) * Math.PI) / 180;
          const dLng = ((location.lng - lng) * Math.PI) / 180;
          const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos((lat * Math.PI) / 180) *
              Math.cos((location.lat * Math.PI) / 180) *
              Math.sin(dLng / 2) *
              Math.sin(dLng / 2);
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          const distance = R * c;

          return { ...unit, distance };
        })
        .filter(unit => unit.distance <= radius)
        .sort((a, b) => a.distance - b.distance);
    }

    res.json({
      success: true,
      data: {
        items: sortedUnits,
        total: sortedUnits.length,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    console.error('Search inventory error:', error);
    res.status(500).json({ success: false, error: 'Failed to search inventory' });
  }
});

// Get inventory unit by ID
inventoryRouter.get('/:id', async (req: AuthRequest, res) => {
  try {
    const unit = await prisma.inventoryUnit.findUnique({
      where: { id: req.params.id },
      include: {
        source: true,
      },
    });

    if (!unit) {
      return res.status(404).json({ success: false, error: 'Inventory unit not found' });
    }

    res.json({ success: true, data: unit });
  } catch (error) {
    console.error('Get inventory unit error:', error);
    res.status(500).json({ success: false, error: 'Failed to get inventory unit' });
  }
});

