# Quick Start Guide

## 1. Start Services

```bash
docker-compose up -d
```

## 2. Set Up API

```bash
cd api
cp .env.example .env
# Edit .env with your configuration

npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

## 3. Set Up Web

```bash
cd web
npm install
# Create .env.local with NEXT_PUBLIC_API_URL=http://localhost:3001
npm run dev
```

## 4. Set Up Mobile

```bash
cd mobile
npm install
# Create .env with EXPO_PUBLIC_API_URL=http://YOUR_LOCAL_IP:3001
npm start
```

## 5. Test Login

1. Go to http://localhost:3000/login
2. Enter your email
3. Check console for OTP (in development)
4. Enter OTP to login

## 6. Create Admin User

Create a user with email ending in `@admin.adplatform.com` to access admin panel at `/admin`.

## Notes

- OTP is logged to console in development
- Use your local IP for mobile (not localhost)
- Ensure all environment variables are set

