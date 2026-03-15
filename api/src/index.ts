import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { errorHandler } from './middleware/errorHandler';
import { authRouter } from './routes/auth';
import { campaignsRouter } from './routes/campaigns';
import { creativesRouter } from './routes/creatives';
import { inventoryRouter } from './routes/inventory';
import { estimateRouter } from './routes/estimate';
import { checkoutRouter } from './routes/checkout';
import { moderationRouter } from './routes/moderation';
import { statsRouter } from './routes/stats';
import { adminRouter } from './routes/admin';
import { setupQueue } from './jobs/queue';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/campaigns', campaignsRouter);
app.use('/api/v1/creatives', creativesRouter);
app.use('/api/v1/inventory', inventoryRouter);
app.use('/api/v1/estimate', estimateRouter);
app.use('/api/v1/checkout', checkoutRouter);
app.use('/api/v1/moderation', moderationRouter);
app.use('/api/v1/stats', statsRouter);
app.use('/api/v1/admin', adminRouter);

// Error handling
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  setupQueue();
});

export default app;

