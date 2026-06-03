# AutoCash OS Architecture

## Overview

AutoCash OS is a multi-tenant SaaS platform built with a modular, event-driven architecture. The system automates the entire business lifecycle from opportunity discovery to payment collection.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │   Dashboard  │  │   Mobile    │  │   CLI       │  │   API       │         │
│  │   (Next.js)  │  │   (React)   │  │   (Node)    │  │   Clients   │         │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘         │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              API GATEWAY                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │   Rate      │  │   Auth      │  │   Tenant    │  │   Request   │         │
│  │   Limiter   │  │   Middleware │  │   Resolver  │  │   Validator │         │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘         │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              API SERVER (Fastify)                            │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │   Auth      │  │   Demands   │  │   Offers    │  │   Projects  │         │
│  │   Routes    │  │   Routes    │  │   Routes    │  │   Routes    │         │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘         │
│                                                                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │   Clients   │  │   Agents    │  │   Analytics │  │   Webhooks  │         │
│  │   Routes    │  │   Routes    │  │   Routes    │  │   Routes    │         │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘         │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              SERVICE LAYER                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐              │
│  │  Demand Hunter   │  │  Offer Generator │  │  Production     │              │
│  │  ─────────────── │  │  ─────────────── │  │  Engine         │              │
│  │  • Reddit        │  │  • AI Proposals  │  │  ────────────── │              │
│  │  • Twitter       │  │  • Landing Pages │  │  • Projects     │              │
│  │  • Upwork        │  │  • Email Seqs    │  │  • Tasks        │              │
│  │  • GitHub        │  │  • A/B Testing   │  │  • Artifacts    │              │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘              │
│                                                                             │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐              │
│  │  CRM Service     │  │  Growth Engine   │  │  Billing        │              │
│  │  ─────────────── │  │  ─────────────── │  │  Service        │              │
│  │  • Conversations │  │  • SEO Content   │  │  ────────────── │              │
│  │  • Lead Scoring  │  │  • Social Posts  │  │  • Subscriptions│              │
│  │  • AI Responses  │  │  • Analytics     │  │  • Invoices     │              │
│  │  • Follow-ups    │  │  • Campaigns     │  │  • Payments     │              │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘              │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              AI LAYER                                        │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────┐        │
│  │                    Agent Orchestrator                            │        │
│  │  ───────────────────────────────────────────────────────────── │        │
│  │  • Task routing    • Tool execution    • Context management    │        │
│  │  • Model selection • Prompt templates  • Response parsing      │        │
│  └─────────────────────────────────────────────────────────────────┘        │
│                              │                                               │
│           ┌──────────────────┼──────────────────┐                            │
│           ▼                  ▼                  ▼                            │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                          │
│  │   Claude    │  │   OpenAI    │  │   Local     │                          │
│  │   API       │  │   API       │  │   Models    │                          │
│  └─────────────┘  └─────────────┘  └─────────────┘                          │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              DATA LAYER                                      │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │ PostgreSQL  │  │   Redis     │  │   S3/MinIO  │  │   Queue     │         │
│  │ (Primary)   │  │   (Cache)   │  │   (Files)   │  │   (BullMQ)  │         │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘         │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Core Modules

### 1. Demand Hunter

The Demand Hunter module automatically discovers business opportunities across multiple platforms:

- **Scrapers**: Reddit, Twitter, Upwork, GitHub, ProductHunt
- **Analyzer**: AI-powered scoring and qualification
- **Storage**: Persistent demand tracking

### 2. Offer Generator

Automatically creates professional proposals and offers:

- **Templates**: Industry-specific proposal templates
- **AI Generation**: Dynamic content creation
- **A/B Testing**: Multiple variants for optimization

### 3. Production Engine

Manages project delivery and task execution:

- **Project Management**: Full lifecycle tracking
- **Task Orchestration**: AI-assisted task execution
- **Artifact Generation**: Automated content delivery

### 4. CRM Service

Handles all client interactions:

- **Multi-channel**: Email, Discord, Telegram, WhatsApp
- **AI Responses**: Intelligent auto-reply
- **Lead Scoring**: Automated qualification

### 5. Growth Engine

Drives business growth through content:

- **SEO**: Programmatic page generation
- **Social**: Automated posting
- **Analytics**: Performance tracking

## Data Flow

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Discovery  │────▶│   Analysis   │────▶│   Outreach   │
│   (Scraping) │     │   (AI)       │     │   (Email)    │
└──────────────┘     └──────────────┘     └──────────────┘
                                                  │
                                                  ▼
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Payment    │◀────│   Delivery   │◀────│   Proposal   │
│   (Stripe)   │     │   (Production)│     │   (Offer)    │
└──────────────┘     └──────────────┘     └──────────────┘
```

## Multi-Tenancy

Each tenant has:
- Isolated data via `tenantId` foreign keys
- Separate Stripe customer for billing
- Custom settings and configurations
- Independent webhook endpoints

## Security

- JWT-based authentication
- Tenant isolation
- Rate limiting
- Input sanitization
- Encrypted sensitive data

## Scalability

- Horizontal scaling via Kubernetes
- Queue-based async processing
- Redis caching
- Database connection pooling
