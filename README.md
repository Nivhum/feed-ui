# Self-Serve Advertising Platform MVP

A full-stack production-ready MVP for a self-serve advertising platform with web and mobile clients.

## Tech Stack

- **Backend API**: Node.js + Express + TypeScript + Prisma
- **Database**: PostgreSQL
- **Queue/Jobs**: Redis + BullMQ
- **Storage**: S3-compatible (signed upload URLs)
- **Payments**: Stripe PaymentIntents
- **Web**: Next.js 14 + TypeScript + Tailwind CSS
- **Mobile**: React Native (Expo) + TypeScript
- **Maps**: Mapbox (optional)

## Project Structure

```
.
├── api/                 # Backend API (Express + Prisma)
├── web/                 # Next.js web application
├── mobile/              # React Native Expo mobile app
├── shared/              # Shared TypeScript types
└── docker-compose.yml   # Local development services
```

## Prerequisites

- Node.js 18+ and npm
- Docker and Docker Compose
- PostgreSQL 15+ (or use Docker)
- Redis 7+ (or use Docker)
- Stripe account (for payments)
- S3-compatible storage (AWS S3, MinIO, etc.)
- Expo CLI (for mobile development)

## Quick Start

### 1. Clone and Install Dependencies

```bash
# Install root dependencies
npm install

# Install API dependencies
cd api && npm install && cd ..

# Install web dependencies
cd web && npm install && cd ..

# Install mobile dependencies
cd mobile && npm install && cd ..
```

### 2. Start Docker Services

```bash
docker-compose up -d
```

This starts PostgreSQL and Redis containers.

### 3. Configure Environment Variables

#### API Configuration

Create `api/.env`:

```env
# Database
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ad_platform?schema=public"

# Redis
REDIS_URL="redis://localhost:6379"

# JWT
JWT_SECRET="your-secret-key-change-in-production"
JWT_EXPIRES_IN="7d"

# Stripe
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."

# S3 Storage
S3_ENDPOINT="https://s3.amazonaws.com"
S3_REGION="us-east-1"
S3_BUCKET="ad-platform-assets"
S3_ACCESS_KEY_ID="your-access-key"
S3_SECRET_ACCESS_KEY="your-secret-key"

# App
PORT=3001
NODE_ENV=development

# Email OTP
OTP_EXPIRY_MINUTES=10

# Mapbox (optional)
MAPBOX_ACCESS_TOKEN=""
```

#### Web Configuration

Create `web/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
NEXT_PUBLIC_MAPBOX_TOKEN=...
```

#### Mobile Configuration

Create `mobile/.env`:

```env
EXPO_PUBLIC_API_URL=http://localhost:3001
```

**Note**: For mobile, you may need to use your local IP address instead of `localhost` when testing on a physical device.

### 4. Set Up Database

```bash
cd api

# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate

# Seed database with sample inventory
npm run db:seed
```

### 5. Start Development Servers

#### Start API Server

```bash
cd api
npm run dev
```

API will be available at `http://localhost:3001`

#### Start Web App

```bash
cd web
npm run dev
```

Web app will be available at `http://localhost:3000`

#### Start Mobile App

```bash
cd mobile
npm start
```

Follow Expo CLI instructions to open on iOS simulator, Android emulator, or physical device.

## Features

### Core Features

1. **User Authentication**
   - Email-based OTP login
   - JWT token-based sessions
   - Secure token storage (web: localStorage, mobile: SecureStore)

2. **Campaign Creation Wizard**
   - Step 1: Basics (name, objective, media types)
   - Step 2: Creative (upload assets, templates, QR codes)
   - Step 3: Placements (inventory search with map/list)
   - Step 4: Budget & Schedule (date range, budget, estimates)
   - Step 5: Review & Pay (Stripe checkout)
   - Auto-save draft functionality

3. **Content Moderation**
   - Automatic validation (file type/size, profanity, URLs)
   - Human moderation queue for admins
   - Approve/reject with feedback

4. **Delivery Engine (Simulation)**
   - Background job processes delivery events
   - Generates PLAY/IMPRESSION/CLICK events
   - Consumes campaign budget from wallet ledger
   - Updates campaign status automatically

5. **Dashboard**
   - Campaign list with status indicators
   - Campaign detail pages with stats
   - Performance charts (plays, impressions, clicks)
   - Budget tracking

6. **Admin Panel**
   - Moderation queue management
   - Inventory unit CRUD operations
   - Inventory source management

## API Endpoints

All endpoints are under `/api/v1`:

### Authentication
- `POST /auth/send-otp` - Send OTP to email
- `POST /auth/verify-otp` - Verify OTP and get token
- `GET /auth/me` - Get current user

### Campaigns
- `GET /campaigns` - List campaigns
- `GET /campaigns/:id` - Get campaign details
- `POST /campaigns` - Create campaign
- `PATCH /campaigns/:id` - Update campaign (autosave)
- `DELETE /campaigns/:id` - Delete draft campaign

### Creatives & Assets
- `POST /creatives/upload-url` - Get S3 signed upload URL
- `POST /creatives/assets` - Create asset record
- `POST /creatives` - Create creative
- `GET /creatives/campaign/:campaignId` - Get campaign creatives

### Inventory
- `GET /inventory/search` - Search inventory units
- `GET /inventory/:id` - Get inventory unit details

### Estimate
- `POST /estimate` - Get campaign estimate (plays/impressions)

### Checkout
- `POST /checkout/create-payment-intent` - Create Stripe payment intent
- `POST /checkout/webhook` - Stripe webhook handler

### Moderation
- `GET /moderation/queue` - Get moderation queue (admin)
- `POST /moderation/approve/:campaignId` - Approve campaign (admin)
- `POST /moderation/reject/:campaignId` - Reject campaign (admin)
- `GET /moderation/campaign/:campaignId` - Get moderation review

### Stats
- `GET /stats/campaign/:campaignId` - Get campaign statistics

### Admin
- `POST /admin/inventory-sources` - Create inventory source
- `GET /admin/inventory-sources` - List inventory sources
- `PATCH /admin/inventory-sources/:id` - Update inventory source
- `DELETE /admin/inventory-sources/:id` - Delete inventory source
- `POST /admin/inventory-units` - Create inventory unit
- `GET /admin/inventory-units` - List inventory units
- `PATCH /admin/inventory-units/:id` - Update inventory unit
- `DELETE /admin/inventory-units/:id` - Delete inventory unit

## Data Models

- `users` - User accounts
- `advertiser_profiles` - Advertiser information
- `campaigns` - Campaign data
- `campaign_media_selections` - Campaign media type selections
- `creatives` - Creative assets for campaigns
- `assets` - Uploaded media files
- `inventory_sources` - Inventory source providers
- `inventory_units` - Individual inventory units
- `orders` - Payment orders
- `wallet_ledger` - Budget transaction ledger
- `moderation_reviews` - Content moderation reviews
- `delivery_events` - Ad delivery events (PLAY/IMPRESSION/CLICK)
- `notifications` - User notifications

## Background Jobs

### Delivery Processing
- Runs every 5 minutes
- Processes RUNNING campaigns
- Generates delivery events based on inventory capacity
- Updates campaign budgets

### Campaign Autosave
- Debounced autosave (2 seconds)
- Saves campaign drafts automatically

## Development

### Database Migrations

```bash
cd api
npm run db:migrate
```

### Database Studio (Prisma)

```bash
cd api
npm run db:studio
```

### Running Tests

Tests are not included in this MVP but can be added using Jest or Vitest.

## Production Deployment

### Environment Variables

Ensure all environment variables are set in production:

- Use strong `JWT_SECRET`
- Set `NODE_ENV=production`
- Configure production database URL
- Set up production S3 bucket
- Configure Stripe webhook endpoint
- Set up proper email service for OTP

### Database

Run migrations in production:

```bash
cd api
npm run db:migrate
```

### Build

```bash
# Build API
cd api
npm run build
npm start

# Build Web
cd web
npm run build
npm start

# Build Mobile
cd mobile
# Follow Expo deployment guide
```

## Admin Access

Admin users are identified by email ending with `@admin.adplatform.com`. Create a user with this email pattern to access the admin panel.

## Notes

- OTP emails are logged to console in development. In production, integrate with a proper email service (SendGrid, AWS SES, etc.).
- Delivery engine is a simulation. In production, integrate with actual ad serving systems.
- File uploads use S3 signed URLs. Ensure S3 bucket is properly configured.
- Stripe webhook endpoint should be configured in Stripe dashboard.

## Troubleshooting

### Database Connection Issues

Ensure PostgreSQL is running:
```bash
docker-compose ps
```

### Redis Connection Issues

Ensure Redis is running:
```bash
docker-compose ps
```

### Port Already in Use

Change ports in `.env` files or stop conflicting services.

### Mobile App Can't Connect to API

Use your local IP address instead of `localhost` in mobile `.env`:
```env
EXPO_PUBLIC_API_URL=http://192.168.1.100:3001
```

## License

MIT

