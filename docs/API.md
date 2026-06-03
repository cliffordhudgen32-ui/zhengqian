# AutoCash OS API Documentation

## Base URL

```
http://localhost:3000/api/v1
```

## Authentication

All API requests require a Bearer token in the Authorization header:

```
Authorization: Bearer <token>
```

### Register

```http
POST /auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123",
  "name": "John Doe",
  "tenantName": "My Company"
}
```

### Login

```http
POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "user": {
    "id": "clxxx...",
    "email": "user@example.com",
    "name": "John Doe",
    "role": "OWNER"
  },
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
  "tenant": {
    "id": "clxxx...",
    "name": "My Company",
    "plan": "FREE"
  }
}
```

---

## Demands

### List Demands

```http
GET /demands?status=QUALIFIED&source=REDDIT&limit=50
```

### Scan for Demands

```http
POST /demands/scan
Content-Type: application/json

{
  "sources": ["REDDIT", "TWITTER"],
  "keywords": ["web development", "react", "node"]
}
```

### Update Demand Status

```http
PATCH /demands/:id/status
Content-Type: application/json

{
  "status": "CONTACTED"
}
```

---

## Offers

### List Offers

```http
GET /offers?status=SENT&limit=50
```

### Generate Offer

```http
POST /offers/generate
Content-Type: application/json

{
  "demandId": "clxxx...",
  "title": "Web Development Project",
  "description": "Build a modern responsive website",
  "budget": {
    "min": 1000,
    "max": 5000,
    "currency": "USD"
  },
  "requirements": ["Responsive design", "SEO optimization"]
}
```

**Response:**
```json
{
  "id": "clxxx...",
  "offer": {
    "title": "Professional Web Development Services",
    "description": "We will build a modern, responsive website...",
    "deliverables": [...],
    "pricing": {
      "base": 3000,
      "discount": 0,
      "final": 3000,
      "currency": "USD",
      "model": "FIXED"
    },
    "timeline": "3 weeks"
  }
}
```

### Get Landing Page

```http
GET /offers/:id/landing-page
```

Returns HTML landing page for the offer.

---

## Projects

### List Projects

```http
GET /projects?status=IN_PROGRESS&type=WEBSITE&limit=50
```

### Create Project

```http
POST /projects
Content-Type: application/json

{
  "name": "Client Website",
  "type": "WEBSITE",
  "description": "Build a modern website",
  "clientId": "clxxx...",
  "requirements": ["5 pages", "Contact form", "Blog"]
}
```

### Start Project

```http
POST /projects/:id/start
```

### Get Project Status

```http
GET /projects/:id/status
```

**Response:**
```json
{
  "project": {...},
  "tasks": [...],
  "progress": 65,
  "estimatedCompletion": "2024-02-15T00:00:00.000Z"
}
```

---

## Clients

### List Clients

```http
GET /clients?status=ACTIVE&search=john&limit=50
```

### Create Client

```http
POST /clients
Content-Type: application/json

{
  "name": "John Smith",
  "email": "john@example.com",
  "company": "Smith Corp",
  "phone": "+1-555-0123",
  "tags": ["enterprise", "high-value"]
}
```

### Search Clients

```http
GET /clients/search?q=john
```

### Start Conversation

```http
POST /clients/:id/conversations
Content-Type: application/json

{
  "channel": "EMAIL"
}
```

### Send Message

```http
POST /clients/:id/conversations/:conversationId/messages
Content-Type: application/json

{
  "content": "Hello! How can I help you today?"
}
```

### Get AI Response

```http
POST /clients/:id/conversations/:conversationId/ai-response
```

---

## Agents

### Run Agent Task

```http
POST /agents/run
Content-Type: application/json

{
  "role": "demand-hunter",
  "task": {
    "type": "analyze",
    "input": {
      "title": "Web Development Opportunity",
      "description": "Need a React developer for a SaaS project",
      "source": "Reddit"
    }
  }
}
```

**Available Agent Roles:**
- `demand-hunter` - Analyze opportunities
- `offer-generator` - Generate proposals
- `content-writer` - Create content
- `client-handler` - Handle client communication
- `delivery-agent` - Manage project delivery
- `growth-agent` - Growth and marketing

### Get Agent Runs

```http
GET /agents/runs?role=demand-hunter&limit=50
```

### Get Agent Stats

```http
GET /agents/stats
```

---

## Analytics

### Get Dashboard Data

```http
GET /analytics/dashboard
```

### Get Metrics

```http
GET /analytics/metrics
```

### Track Conversion

```http
POST /analytics/conversions
Content-Type: application/json

{
  "pagePath": "/pricing",
  "conversionType": "signup"
}
```

---

## Webhooks

### List Webhooks

```http
GET /webhooks
```

### Create Webhook

```http
POST /webhooks
Content-Type: application/json

{
  "url": "https://your-webhook-handler.com/events",
  "events": ["demand.discovered", "offer.accepted", "project.completed"]
}
```

### Test Webhook

```http
POST /webhooks/:id/test
```

---

## Health Check

```http
GET /health
```

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2024-01-15T12:00:00.000Z",
  "uptime": 3600
}
```

---

## Error Responses

All errors follow this format:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input data",
    "details": {...}
  }
}
```

**Error Codes:**
- `VALIDATION_ERROR` - Invalid input
- `AUTHENTICATION_ERROR` - Invalid or missing token
- `AUTHORIZATION_ERROR` - Insufficient permissions
- `NOT_FOUND` - Resource not found
- `CONFLICT` - Resource already exists
- `RATE_LIMIT_ERROR` - Too many requests
- `AI_SERVICE_ERROR` - AI provider error
