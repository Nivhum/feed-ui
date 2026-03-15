import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import Stripe from 'stripe';
import { CampaignStatus, WalletTransactionType } from '@prisma/client';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-11-20.acacia',
});

export const checkoutRouter = Router();
checkoutRouter.use(authenticate);

const checkoutSchema = z.object({
  campaignId: z.string(),
  inventoryUnitIds: z.array(z.string()).min(1),
  totalBudget: z.number().min(50),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  targeting: z.record(z.any()).optional(),
  scheduleWindows: z.array(z.object({
    dayOfWeek: z.number().min(0).max(6),
    startTime: z.string(),
    endTime: z.string(),
  })).optional(),
});

// Create payment intent
checkoutRouter.post('/create-payment-intent', async (req: AuthRequest, res) => {
  try {
    const data = checkoutSchema.parse(req.body);

    // Verify campaign ownership
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      include: { advertiserProfile: true },
    });

    if (!user?.advertiserProfile) {
      return res.status(404).json({ success: false, error: 'Advertiser profile not found' });
    }

    const campaign = await prisma.campaign.findFirst({
      where: {
        id: data.campaignId,
        advertiserId: user.advertiserProfile.id,
        status: CampaignStatus.DRAFT,
      },
    });

    if (!campaign) {
      return res.status(404).json({ success: false, error: 'Campaign not found or not ready for checkout' });
    }

    // Update campaign with final details
    await prisma.campaign.update({
      where: { id: data.campaignId },
      data: {
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        totalBudget: data.totalBudget,
        targeting: data.targeting || {},
        status: CampaignStatus.PENDING_REVIEW,
      },
    });

    // Create payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(data.totalBudget * 100), // Convert to cents
      currency: 'usd',
      metadata: {
        campaignId: data.campaignId,
        userId: req.userId!,
      },
      payment_method_types: ['card'],
      automatic_payment_methods: {
        enabled: true,
        allow_redirects: 'never',
      },
    });

    res.json({
      success: true,
      data: {
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
      },
    });
  } catch (error) {
    console.error('Create payment intent error:', error);
    res.status(500).json({ success: false, error: 'Failed to create payment intent' });
  }
});

// Webhook handler (should be in separate route without auth)
checkoutRouter.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'] as string;

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    if (event.type === 'payment_intent.succeeded') {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      const campaignId = paymentIntent.metadata.campaignId;

      if (!campaignId) {
        console.error('No campaignId in payment intent metadata');
        return res.status(400).send('Missing campaignId');
      }

      // Create order
      const order = await prisma.order.create({
        data: {
          campaignId,
          stripePaymentIntentId: paymentIntent.id,
          amount: paymentIntent.amount / 100, // Convert from cents
          status: 'succeeded',
        },
      });

      // Create wallet ledger entry
      const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
      });

      if (campaign) {
        const newBalance = Number(campaign.spentBudget) + order.amount;

        await prisma.walletLedger.create({
          data: {
            campaignId,
            orderId: order.id,
            type: WalletTransactionType.DEPOSIT,
            amount: order.amount,
            balance: newBalance,
            description: 'Campaign payment',
            metadata: {
              paymentIntentId: paymentIntent.id,
            },
          },
        });

        // Update campaign budget
        await prisma.campaign.update({
          where: { id: campaignId },
          data: {
            spentBudget: newBalance,
          },
        });

        // Create notification
        const advertiser = await prisma.advertiserProfile.findUnique({
          where: { id: campaign.advertiserId },
          include: { user: true },
        });

        if (advertiser) {
          await prisma.notification.create({
            data: {
              userId: advertiser.userId,
              campaignId,
              type: 'payment_succeeded',
              title: 'Payment Successful',
              message: `Your campaign "${campaign.name}" payment was successful. Campaign is pending review.`,
            },
          });
        }
      }
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Webhook handler error:', error);
    res.status(500).json({ error: 'Webhook handler failed' });
  }
});

