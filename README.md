# AutoCash OS

> AI-Powered Automated Business Empire System

AutoCash OS is a comprehensive platform that automates the entire business lifecycle - from discovering opportunities to delivering solutions and collecting payments.

## 🚀 Features

### AI Demand Hunter
- Automatic scanning of Reddit, Twitter, Upwork, GitHub, ProductHunt
- AI-powered opportunity analysis and scoring
- Real-time monitoring and alerts
- Budget and urgency detection

### AI Offer Generator
- Dynamic proposal generation
- A/B testing for offers
- Landing page generation
- Email sequence automation

### AI Production Engine
- Automated project management
- Task orchestration and scheduling
- Artifact generation
- Progress tracking

### AI Client Closer (CRM)
- Multi-channel communication
- AI-powered responses
- Lead scoring
- Conversation memory

### AI Growth Engine
- SEO content generation
- Social media scheduling
- Analytics tracking
- Programmatic SEO

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      AutoCash OS                            │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │   Dashboard  │  │   API       │  │   Agents    │         │
│  │   (Next.js)  │  │   (Fastify) │  │   (Claude)  │         │
│  └─────────────┘  └─────────────┘  └─────────────┘         │
│         │                │                │                  │
│         └────────────────┼────────────────┘                  │
│                          │                                   │
│  ┌───────────────────────┼───────────────────────┐          │
│  │                       │                       │          │
│  │  ┌─────────┐  ┌─────────┐  ┌─────────┐       │          │
│  │  │Demand   │  │Offer    │  │Growth   │       │          │
│  │  │Hunter   │  │Generator│  │Engine   │       │          │
│  │  └─────────┘  └─────────┘  └─────────┘       │          │
│  │                       │                       │          │
│  │  ┌─────────┐  ┌─────────┐  ┌─────────┐       │          │
│  │  │CRM      │  │Production│  │Queue   │       │          │
│  │  │Service  │  │Engine    │  │System  │       │          │
│  │  └─────────┘  └─────────┘  └─────────┘       │          │
│  │                       │                       │          │
│  └───────────────────────┼───────────────────────┘          │
│                          │                                   │
│  ┌───────────────────────┼───────────────────────┐          │
│  │              Data Layer                       │          │
│  │  ┌─────────┐  ┌─────────┐  ┌─────────┐       │          │
│  │  │PostgreSQL│  │  Redis  │  │  S3     │       │          │
│  │  └─────────┘  └─────────┘  └─────────┘       │          │
│  └───────────────────────────────────────────────┘          │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## 📦 Packages

| Package | Description |
|---------|-------------|
| `@autocash/config` | Environment configuration and constants |
| `@autocash/database` | Prisma database client and schema |
| `@autocash/core` | Fastify server, middleware, errors, logging |
| `@autocash/queue` | BullMQ queue system |
| `@autocash/ai` | AI client and agent orchestrator |
| `@autocash/demand-hunter` | Opportunity discovery and analysis |
| `@autocash/offer-generator` | Proposal and offer creation |
| `@autocash/crm` | Client relationship management |
| `@autocash/production-engine` | Project and task management |
| `@autocash/growth-engine` | SEO, content, and analytics |
| `@autocash/api-server` | REST API endpoints |
| `@autocash/dashboard` | Next.js admin dashboard |

## 🛠️ Tech Stack

- **Frontend**: Next.js 14, Tailwind CSS, Shadcn UI
- **Backend**: Fastify, TypeScript
- **Database**: PostgreSQL, Prisma ORM
- **Cache/Queue**: Redis, BullMQ
- **AI**: Claude API, OpenAI API
- **Deployment**: Docker, Docker Compose

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- Redis 7+
- pnpm 8+

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/autocash-os.git
cd autocash-os

# Install dependencies
pnpm install

# Set up environment
cp .env.example .env
# Edit .env with your configuration

# Generate Prisma client
pnpm db:generate

# Run migrations
pnpm db:migrate

# Seed database
pnpm db:seed

# Start development server
pnpm dev
```

### Docker Setup

```bash
# Start all services
docker-compose up -d

# Run migrations
docker-compose exec api pnpm db:migrate

# Seed database
docker-compose exec api pnpm db:seed
```

## 📚 API Documentation

Once running, visit:
- **Swagger UI**: http://localhost:3000/docs
- **Health Check**: http://localhost:3000/health

### Authentication

```bash
# Register
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password123","name":"John","tenantName":"My Company"}'

# Login
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password123"}'
```

### Key Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/demands` | GET | List discovered demands |
| `/api/v1/demands/scan` | POST | Trigger demand scan |
| `/api/v1/offers/generate` | POST | Generate AI offer |
| `/api/v1/projects` | POST | Create project |
| `/api/v1/clients` | GET | List clients |
| `/api/v1/agents/run` | POST | Run AI agent |

## 🔧 Configuration

### AI Providers

Set your API keys in `.env`:

```env
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
```

### Database

```env
DATABASE_URL=postgresql://user:password@localhost:5432/autocash
```

### Redis

```env
REDIS_URL=redis://localhost:6379
```

## 📈 Monitoring

- **Bull Board**: http://localhost:3002 - Queue monitoring
- **Logs**: Structured JSON logs with Pino
- **Health Checks**: Built-in health endpoints

## 🔒 Security

- JWT authentication
- Rate limiting
- CORS configuration
- Helmet security headers
- Input validation with Zod
- SQL injection protection (Prisma)

## 🚢 Deployment

### Vercel (Dashboard)

```bash
cd apps/dashboard
vercel deploy
```

### Railway (API)

```bash
railway login
railway init
railway up
```

### Self-Hosted

```bash
# Build for production
docker build -t autocash-os .

# Run
docker run -p 3000:3000 autocash-os
```

## 📝 License

MIT License - see [LICENSE](LICENSE)

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📞 Support

- Documentation: docs.autocash.com
- Email: support@autocash.com
- Discord: discord.gg/autocash

---

Built with ❤️ by the AutoCash Team
