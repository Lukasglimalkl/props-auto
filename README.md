# Prosp-Auto

AI-powered outbound & qualification platform for local businesses.

## Features

- Google Maps lead scraping (via Outscraper API)
- Lead pipeline with status, tags, and notes
- WhatsApp messaging (via Evolution API)
- AI agent for chat qualification (Claude API)
- Hot/Cold lead classification
- Call scheduling and notifications
- Conversation history and analytics
- Admin dashboard with multi-tenant support

## Tech Stack

- **Backend**: Node.js + TypeScript + Express
- **Database**: PostgreSQL + Prisma ORM
- **Queue**: Redis + BullMQ
- **Frontend**: React + Vite + Tailwind CSS
- **Auth**: JWT
- **AI**: Claude API (Anthropic)
- **WhatsApp**: Evolution API
- **Scraping**: Outscraper API

## Prerequisites

- Node.js 18+ or Bun
- PostgreSQL 14+
- Redis 6+
- Evolution API instance (for WhatsApp)
- Outscraper API key
- Anthropic API key

## Quick Start

### 1. Clone and Install

```bash
cd prosp-auto

# Backend
cd backend
npm install
cp .env.example .env

# Frontend
cd ../frontend
npm install
```

### 2. Configure Environment

Edit `backend/.env`:

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/prosp_auto"

# Redis
REDIS_URL="redis://localhost:6379"

# JWT (generate a strong secret)
JWT_SECRET="your-super-secret-jwt-key-minimum-32-chars"
JWT_EXPIRES_IN="7d"

# Server
PORT=3001
NODE_ENV="development"

# Anthropic Claude API
ANTHROPIC_API_KEY="sk-ant-xxxxx"

# Evolution API (WhatsApp)
EVOLUTION_API_URL="http://localhost:8080"
EVOLUTION_API_KEY="your-evolution-api-key"

# Outscraper API
OUTSCRAPER_API_KEY="your-outscraper-api-key"

# Frontend URL
FRONTEND_URL="http://localhost:5173"
```

### 3. Setup Database

```bash
cd backend

# Generate Prisma client
npm run db:generate

# Create tables
npm run db:push
```

### 4. Run Development Servers

```bash
# Terminal 1: Backend
cd backend
npm run dev

# Terminal 2: Frontend
cd frontend
npm run dev
```

Access the app at http://localhost:5173

## Production Deployment

### Docker Compose (Recommended)

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: prosp
      POSTGRES_PASSWORD: your_password
      POSTGRES_DB: prosp_auto
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

  backend:
    build: ./backend
    environment:
      DATABASE_URL: postgresql://prosp:your_password@postgres:5432/prosp_auto
      REDIS_URL: redis://redis:6379
      JWT_SECRET: your-production-secret
      NODE_ENV: production
      # ... other env vars
    ports:
      - "3001:3001"
    depends_on:
      - postgres
      - redis

  frontend:
    build: ./frontend
    ports:
      - "80:80"
    depends_on:
      - backend

volumes:
  postgres_data:
```

### Backend Dockerfile

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./
COPY --from=builder /app/prisma ./prisma
RUN npx prisma generate
EXPOSE 3001
CMD ["node", "dist/index.js"]
```

### Frontend Dockerfile

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user

### Workspaces
- `POST /api/workspaces` - Create workspace
- `GET /api/workspaces/current` - Get current workspace
- `PATCH /api/workspaces/current` - Update workspace
- `GET /api/workspaces/current/stats` - Get dashboard stats
- `POST /api/workspaces/current/members` - Invite member
- `DELETE /api/workspaces/current/members/:id` - Remove member

### Niches
- `GET /api/niches` - List niches
- `POST /api/niches` - Create niche
- `GET /api/niches/:id` - Get niche
- `PATCH /api/niches/:id` - Update niche
- `DELETE /api/niches/:id` - Delete niche

### Campaigns
- `GET /api/campaigns` - List campaigns
- `POST /api/campaigns` - Create campaign
- `GET /api/campaigns/:id` - Get campaign
- `PATCH /api/campaigns/:id` - Update campaign
- `DELETE /api/campaigns/:id` - Delete campaign
- `POST /api/campaigns/:id/scrape` - Start scraping
- `GET /api/campaigns/:id/stats` - Get campaign stats

### Leads
- `GET /api/leads` - List leads (with filters)
- `GET /api/leads/:id` - Get lead details
- `PATCH /api/leads/:id` - Update lead
- `DELETE /api/leads/:id` - Delete lead
- `POST /api/leads/bulk-update` - Bulk update leads
- `GET /api/leads/:id/conversations` - Get lead conversations

### Webhooks
- `POST /api/webhooks/evolution` - Evolution API webhook

## Evolution API Setup

1. Deploy Evolution API: https://github.com/EvolutionAPI/evolution-api
2. Create a WhatsApp instance
3. Scan QR code to connect
4. Configure webhook URL to point to your backend

## AI Agent Behavior

The AI agent follows these rules:
- Always identifies as AI
- Max 3 lines per reply
- Consultive tone, not salesy
- Never quotes prices
- If interest detected → proposes call
- If hostile → closes politely

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Frontend  │────▶│   Backend   │────▶│  PostgreSQL │
│   (React)   │     │  (Express)  │     │             │
└─────────────┘     └──────┬──────┘     └─────────────┘
                          │
                    ┌─────┴─────┐
                    │   Redis   │
                    │  (BullMQ) │
                    └─────┬─────┘
                          │
         ┌────────────────┼────────────────┐
         ▼                ▼                ▼
┌─────────────┐   ┌─────────────┐   ┌─────────────┐
│ Outscraper  │   │ Evolution   │   │  Claude AI  │
│    API      │   │    API      │   │             │
└─────────────┘   └─────────────┘   └─────────────┘
```

## License

MIT
