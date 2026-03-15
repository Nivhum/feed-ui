import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth';
import { MediaType } from '@prisma/client';

export const adminRouter = Router();
adminRouter.use(authenticate);
adminRouter.use(requireAdmin);

// Inventory Source CRUD
const createSourceSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  isActive: z.boolean().optional().default(true),
});

const updateSourceSchema = createSourceSchema.partial();

adminRouter.post('/inventory-sources', async (req: AuthRequest, res) => {
  try {
    const data = createSourceSchema.parse(req.body);
    const source = await prisma.inventorySource.create({ data });
    res.status(201).json({ success: true, data: source });
  } catch (error) {
    console.error('Create source error:', error);
    res.status(500).json({ success: false, error: 'Failed to create inventory source' });
  }
});

adminRouter.get('/inventory-sources', async (req: AuthRequest, res) => {
  try {
    const sources = await prisma.inventorySource.findMany({
      include: {
        _count: {
          select: { units: true },
        },
      },
    });
    res.json({ success: true, data: sources });
  } catch (error) {
    console.error('Get sources error:', error);
    res.status(500).json({ success: false, error: 'Failed to get inventory sources' });
  }
});

adminRouter.patch('/inventory-sources/:id', async (req: AuthRequest, res) => {
  try {
    const data = updateSourceSchema.parse(req.body);
    const source = await prisma.inventorySource.update({
      where: { id: req.params.id },
      data,
    });
    res.json({ success: true, data: source });
  } catch (error) {
    console.error('Update source error:', error);
    res.status(500).json({ success: false, error: 'Failed to update inventory source' });
  }
});

adminRouter.delete('/inventory-sources/:id', async (req: AuthRequest, res) => {
  try {
    await prisma.inventorySource.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Inventory source deleted' });
  } catch (error) {
    console.error('Delete source error:', error);
    res.status(500).json({ success: false, error: 'Failed to delete inventory source' });
  }
});

// Inventory Unit CRUD
const createUnitSchema = z.object({
  sourceId: z.string(),
  name: z.string().min(1),
  description: z.string().optional(),
  location: z.object({
    lat: z.number(),
    lng: z.number(),
    address: z.string().optional(),
  }).optional(),
  mediaType: z.nativeEnum(MediaType),
  pricing: z.object({
    basePrice: z.number().optional(),
    pricePerPlay: z.number().optional(),
    pricePerImpression: z.number().optional(),
    pricePerClick: z.number().optional(),
  }),
  isActive: z.boolean().optional().default(true),
  capacity: z.object({
    maxPlaysPerDay: z.number().optional(),
    maxImpressionsPerDay: z.number().optional(),
    maxClicksPerDay: z.number().optional(),
  }).optional(),
});

const updateUnitSchema = createUnitSchema.partial();

adminRouter.post('/inventory-units', async (req: AuthRequest, res) => {
  try {
    const data = createUnitSchema.parse(req.body);
    const unit = await prisma.inventoryUnit.create({ data });
    res.status(201).json({ success: true, data: unit });
  } catch (error) {
    console.error('Create unit error:', error);
    res.status(500).json({ success: false, error: 'Failed to create inventory unit' });
  }
});

adminRouter.get('/inventory-units', async (req: AuthRequest, res) => {
  try {
    const units = await prisma.inventoryUnit.findMany({
      include: { source: true },
    });
    res.json({ success: true, data: units });
  } catch (error) {
    console.error('Get units error:', error);
    res.status(500).json({ success: false, error: 'Failed to get inventory units' });
  }
});

adminRouter.patch('/inventory-units/:id', async (req: AuthRequest, res) => {
  try {
    const data = updateUnitSchema.parse(req.body);
    const unit = await prisma.inventoryUnit.update({
      where: { id: req.params.id },
      data,
    });
    res.json({ success: true, data: unit });
  } catch (error) {
    console.error('Update unit error:', error);
    res.status(500).json({ success: false, error: 'Failed to update inventory unit' });
  }
});

adminRouter.delete('/inventory-units/:id', async (req: AuthRequest, res) => {
  try {
    await prisma.inventoryUnit.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Inventory unit deleted' });
  } catch (error) {
    console.error('Delete unit error:', error);
    res.status(500).json({ success: false, error: 'Failed to delete inventory unit' });
  }
});

