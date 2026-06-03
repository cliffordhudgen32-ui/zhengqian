# Deployment Guide

## Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Redis 7+
- Docker (optional)

## Local Development

### 1. Clone and Install

```bash
git clone https://github.com/your-org/autocash-os.git
cd autocash-os
npm install
```

### 2. Environment Setup

```bash
cp .env.example .env
```

Edit `.env` with your configuration:
- Database URL
- Redis URL
- JWT secret
- API keys (Anthropic, OpenAI, Stripe)

### 3. Database Setup

```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate

# Seed database
npm run db:seed
```

### 4. Start Development

```bash
npm run dev
```

The API will be available at `http://localhost:3000`
The Dashboard will be available at `http://localhost:3001`

---

## Docker Deployment

### Using Docker Compose

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Run migrations
docker-compose exec api npm run db:migrate

# Seed database
docker-compose exec api npm run db:seed
```

### Services

| Service | Port | Description |
|---------|------|-------------|
| api | 3000 | Backend API |
| dashboard | 3001 | Frontend UI |
| postgres | 5432 | Database |
| redis | 6379 | Cache/Queue |
| bull-board | 3002 | Queue Monitor |

---

## Production Deployment

### Railway

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Initialize project
railway init

# Add PostgreSQL
railway add postgresql

# Add Redis
railway add redis

# Deploy
railway up
```

### Vercel (Dashboard)

```bash
cd apps/dashboard

# Install Vercel CLI
npm install -g vercel

# Deploy
vercel --prod
```

### Self-Hosted

#### Build

```bash
# Build all packages
npm run build

# Or build Docker image
docker build -t autocash-os .
```

#### Run

```bash
# Using Docker
docker run -p 3000:3000 \
  -e DATABASE_URL=postgresql://... \
  -e REDIS_URL=redis://... \
  -e JWT_SECRET=your-secret \
  autocash-os

# Using Node.js
NODE_ENV=production node packages/api-server/dist/index.js
```

---

## Kubernetes Deployment

### Helm Chart

```bash
# Add Helm repo
helm repo add autocash https://charts.autocash.com
helm repo update

# Install
helm install autocash autocash/autocash-os \
  --set database.url=postgresql://... \
  --set redis.url=redis://... \
  --set jwt.secret=your-secret
```

### Manifests

```yaml
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: autocash-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: autocash-api
  template:
    metadata:
      labels:
        app: autocash-api
    spec:
      containers:
      - name: api
        image: autocash-os:latest
        ports:
        - containerPort: 3000
        env:
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: autocash-secrets
              key: database-url
        - name: REDIS_URL
          valueFrom:
            secretKeyRef:
              name: autocash-secrets
              key: redis-url
        - name: JWT_SECRET
          valueFrom:
            secretKeyRef:
              name: autocash-secrets
              key: jwt-secret
```

---

## Environment Variables

### Required

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection URL |
| `REDIS_URL` | Redis connection URL |
| `JWT_SECRET` | Secret for JWT signing |
| `API_URL` | Public API URL |
| `FRONTEND_URL` | Frontend URL |

### Optional (AI)

| Variable | Description |
|----------|-------------|
| `ANTHROPIC_API_KEY` | Claude API key |
| `OPENAI_API_KEY` | OpenAI API key |

### Optional (Payments)

| Variable | Description |
|----------|-------------|
| `STRIPE_SECRET_KEY` | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook secret |

### Optional (Email)

| Variable | Description |
|----------|-------------|
| `SMTP_HOST` | SMTP server host |
| `SMTP_PORT` | SMTP server port |
| `SMTP_USER` | SMTP username |
| `SMTP_PASS` | SMTP password |
| `EMAIL_FROM` | Sender email address |

---

## Monitoring

### Health Checks

```bash
# Basic health check
curl http://localhost:3000/health

# Detailed health with dependencies
curl http://localhost:3000/api/v1/health
```

### Prometheus Metrics

```bash
curl http://localhost:3000/metrics
```

### Logs

```bash
# Docker logs
docker-compose logs -f api

# Application logs are in JSON format
```

---

## Troubleshooting

### Database Connection Issues

```bash
# Check PostgreSQL is running
docker-compose ps postgres

# Test connection
psql $DATABASE_URL -c "SELECT 1"
```

### Redis Connection Issues

```bash
# Check Redis is running
docker-compose ps redis

# Test connection
redis-cli ping
```

### AI Provider Issues

```bash
# Verify API keys
echo $ANTHROPIC_API_KEY
echo $OPENAI_API_KEY
```
