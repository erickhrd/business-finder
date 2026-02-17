# Local Business Opportunity Finder AI Agent

An autonomous AI agent system that identifies small businesses without websites (or with outdated websites), evaluates their likelihood of purchasing web services, and generates professional one-page websites for high-priority leads.

## Overview

### Problem Solved

Many small local businesses either:
- Have no web presence at all
- Have severely outdated websites (no HTTPS, not mobile-friendly, no clear CTAs)

This represents a significant market opportunity for web development agencies. This system automates the entire prospecting pipeline:

1. **Data Ingestion** - Import business data from CSV or fetch from Google Maps/Yelp APIs
2. **AI Evaluation** - Autonomous agent evaluates each business's web presence and scores purchase likelihood
3. **Lead Prioritization** - Ranks businesses by opportunity score
4. **Website Generation** - AI agent creates professional, deployable websites for selected leads
5. **Automated Deployment** - Deploys generated sites to Netlify/Vercel

### Key Features

- **Agent-Driven Architecture** - Not a chatbot; autonomous decision-making agents
- **Structured JSON Outputs** - All AI outputs follow strict JSON schemas
- **Stateful Workflows** - Every step is persisted and replayable
- **Artifact Ownership** - Generated websites are real, deployable assets
- **Offline/Demo Mode** - Fully functional without API keys using seed data

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           ADMIN DASHBOARD (Next.js)                          │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────────┐   │
│  │ Dashboard│ │Businesses│ │  Leads   │ │ Websites │ │   Deployments    │   │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           BACKEND API (Express.js)                           │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                              API ROUTES                                 │ │
│  │  /businesses  /evaluation  /websites  /deployment                      │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                      │                                       │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                            AI AGENTS                                    │ │
│  │  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────────┐  │ │
│  │  │ Evaluation Agent │  │ Content Gen Agent│  │  Code Gen Agent      │  │ │
│  │  │ (Score & Decide) │  │ (Website Content)│  │  (HTML + Tailwind)   │  │ │
│  │  └──────────────────┘  └──────────────────┘  └──────────────────────┘  │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                      │                                       │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                           SERVICES                                      │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────────────┐  │ │
│  │  │ AI Service   │  │ External Data│  │   Deployment Service         │  │ │
│  │  │ OpenAI/Claude│  │ Google/Yelp  │  │   Netlify/Vercel             │  │ │
│  │  └──────────────┘  └──────────────┘  └──────────────────────────────┘  │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              PERSISTENCE                                     │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────────────────────┐ │
│  │   JSON/SQLite  │  │ Generated Sites│  │     Workflow Logs              │ │
│  │   Database     │  │ (HTML files)   │  │     (Audit Trail)              │ │
│  └────────────────┘  └────────────────┘  └────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Tech Stack

| Component | Technology |
|-----------|------------|
| Frontend | Next.js 14 (App Router), React 18, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | JSON file storage (SQLite-ready) |
| AI | OpenAI GPT-4 / Anthropic Claude |
| External Data | Google Maps API, Yelp Fusion API |
| Deployment | Netlify / Vercel APIs |

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd ai-agent

# Install all dependencies
npm run install:all

# Copy environment file
cp .env.example .env
```

### Environment Configuration

Create a `.env` file in the root directory:

```bash
# ============================================
# AI APIs (Optional - enables live AI evaluation)
# ============================================
OPENAI_API_KEY=           # Get from: https://platform.openai.com/api-keys
ANTHROPIC_API_KEY=        # Get from: https://console.anthropic.com/
AI_PROVIDER=openai        # 'openai' or 'anthropic'

# ============================================
# External Business Data APIs (Optional)
# ============================================
GOOGLE_MAPS_API_KEY=      # Enable Places API in Google Cloud Console
YELP_API_KEY=             # Get from: https://www.yelp.com/developers

# ============================================
# Deployment APIs (Optional)
# ============================================
SITE_DEPLOY_PROVIDER=netlify    # 'netlify' or 'vercel'
NETLIFY_ACCESS_TOKEN=     # Get from: https://app.netlify.com/user/applications
VERCEL_TOKEN=             # Get from: https://vercel.com/account/tokens

# ============================================
# Runtime Configuration
# ============================================
NODE_ENV=development
BACKEND_PORT=3001
FRONTEND_PORT=3000
OFFLINE_MODE=true         # Set to 'false' when API keys are configured
LOG_LEVEL=info
```

**Note:** The application runs fully in offline/demo mode without any API keys. Seed data provides a complete demonstration of all features.

### Running the Application

```bash
# Start both frontend and backend concurrently
npm run dev
```

This will start:
- Backend API server at `http://localhost:3001`
- Frontend dev server at `http://localhost:3000`

Open your browser to `http://localhost:3000` to access the dashboard.

## Testing with Seed Data

The application includes pre-populated seed data for immediate demonstration without API keys.

### Sample Businesses

| Business | Category | Status | Notes |
|----------|----------|--------|-------|
| Tony's Classic Barbershop | Barbershop | Evaluated (92%) | No website, high priority |
| Golden Dragon Chinese Restaurant | Restaurant | Evaluated (88%) | Outdated website (Geocities) |
| Maria's Flower Boutique | Florist | Evaluated (85%) | No website, Manhattan location |
| Sunrise Yoga Studio | Fitness | Evaluated (15%) | Modern website, not a lead |
| Joe's Pizza Palace | Restaurant | Pending | No website |
| Thompson Law Office | Legal | Pending | Tripod website from 2000s |

### Demonstration Workflow

1. **Dashboard** - View pipeline status and statistics
2. **Businesses Tab** - See all imported businesses with status
3. **Run Evaluation** - Click "Run Evaluation" to evaluate pending businesses
4. **Leads Tab** - View prioritized leads sorted by score
5. **Generate Website** - Select a high-priority lead and generate website
6. **Preview** - View the generated website in the preview modal
7. **Deploy** - Deploy to Netlify/Vercel (demo mode shows local preview)
8. **Deployments Tab** - Manage and redeploy sites

### Trigger Points

| Action | How to Trigger |
|--------|----------------|
| Evaluate All | Dashboard → "Run Evaluation" button |
| Evaluate Single | Businesses Tab → Play button on row |
| Generate Website | Leads Tab → "Generate Website" button |
| Deploy Website | Websites Tab → "Deploy" button |
| Redeploy | Deployments Tab → Refresh button |

## API Reference

### Business Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/businesses` | List all businesses |
| GET | `/api/businesses/:id` | Get single business |
| GET | `/api/businesses/stats` | Get statistics |
| POST | `/api/businesses` | Create business |
| POST | `/api/businesses/upload` | Upload CSV file |
| POST | `/api/businesses/fetch` | Fetch from Google/Yelp |
| PUT | `/api/businesses/:id` | Update business |
| DELETE | `/api/businesses/:id` | Delete business |

### Evaluation Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/evaluation` | List all evaluations |
| GET | `/api/evaluation/prioritized` | Get prioritized leads |
| GET | `/api/evaluation/:businessId` | Get evaluation for business |
| POST | `/api/evaluation/evaluate` | Evaluate single business |
| POST | `/api/evaluation/evaluate-batch` | Evaluate multiple businesses |
| POST | `/api/evaluation/select` | Mark businesses for generation |

### Website Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/websites` | List all generated websites |
| GET | `/api/websites/:businessId` | Get website with preview |
| POST | `/api/websites/generate` | Generate website for business |
| POST | `/api/websites/generate-batch` | Generate multiple websites |
| PUT | `/api/websites/:businessId/content` | Update website content |
| POST | `/api/websites/:businessId/regenerate` | Regenerate website code |

### Deployment Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/deployment` | List all deployments |
| GET | `/api/deployment/:businessId` | Get deployment info |
| POST | `/api/deployment/deploy` | Deploy website |
| POST | `/api/deployment/deploy-batch` | Deploy multiple websites |
| POST | `/api/deployment/:businessId/redeploy` | Redeploy website |
| GET | `/api/deployment/:businessId/status` | Check deployment health |

## Agent Output Schemas

### Evaluation Agent Output

```json
{
  "name": "Business Name",
  "address": "Full Address",
  "business_category": "Category",
  "website_exists": true,
  "website_outdated": false,
  "priority_score": 0.87,
  "recommended_action": "Specific actionable recommendation"
}
```

### Website Content Agent Output

```json
{
  "heroTitle": "Business Name",
  "heroSubtitle": "Tagline",
  "sections": ["about", "services", "gallery", "reviews", "contact"],
  "ctaText": "Call to action button text",
  "aboutText": "About section content",
  "services": [
    { "name": "Service", "price": "$XX", "description": "Description" }
  ],
  "contactInfo": {
    "phone": "Phone number",
    "address": "Address",
    "hours": "Business hours"
  },
  "reviews": [
    { "author": "Name", "rating": 5, "text": "Review text" }
  ]
}
```

## Project Structure

```
ai-agent/
├── backend/
│   ├── src/
│   │   ├── agents/           # AI agent logic (in aiService.js)
│   │   ├── routes/           # Express API routes
│   │   │   ├── businesses.js
│   │   │   ├── evaluation.js
│   │   │   ├── websites.js
│   │   │   └── deployment.js
│   │   ├── services/
│   │   │   ├── aiService.js         # OpenAI/Claude integration
│   │   │   ├── externalDataService.js # Google/Yelp APIs
│   │   │   └── deploymentService.js  # Netlify/Vercel APIs
│   │   ├── data/
│   │   │   ├── database.js          # JSON persistence layer
│   │   │   └── seed/
│   │   │       └── seedData.json    # Demo data
│   │   ├── utils/
│   │   │   └── logger.js
│   │   └── index.js           # Express server entry
│   ├── generated-sites/       # Generated HTML files
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx       # Main dashboard
│   │   │   └── globals.css
│   │   ├── components/
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Dashboard.tsx
│   │   │   ├── BusinessList.tsx
│   │   │   ├── LeadsList.tsx
│   │   │   ├── WebsitesList.tsx
│   │   │   ├── DeploymentsList.tsx
│   │   │   └── DataIngestion.tsx
│   │   └── lib/
│   │       └── api.ts         # API client
│   ├── next.config.js
│   ├── tailwind.config.js
│   └── package.json
├── .env.example
├── package.json               # Root workspace
└── README.md
```

## Offline Mode vs Live Mode

### Offline Mode (Default)

When API keys are not configured or `OFFLINE_MODE=true`:

- Uses pre-populated seed data
- AI evaluation returns mock results based on heuristics
- Website generation uses templates
- Deployment simulates success with local preview URLs

### Live Mode

When API keys are configured and `OFFLINE_MODE=false`:

- Fetches real business data from Google Maps/Yelp
- AI evaluation uses GPT-4 or Claude for intelligent scoring
- Website content is AI-generated based on business context
- Sites are actually deployed to Netlify/Vercel

## Future Improvements

- **Authentication** - User accounts and role-based access
- **Payments** - Stripe integration for selling generated websites
- **CRM Integration** - Sync leads with Salesforce/HubSpot
- **Email Automation** - Automated outreach to business owners
- **A/B Testing** - Multiple website templates per business
- **Analytics** - Track deployment health and visitor metrics
- **Multi-tenant** - Support for multiple agencies
- **Custom Domains** - DNS management for deployed sites
- **White-labeling** - Branded agent experience

## Contributing

Contributions are welcome! Please read the contributing guidelines before submitting PRs.

## License

MIT License - see LICENSE file for details.

---

Built with AI-powered agents for automated business prospecting and website generation.
