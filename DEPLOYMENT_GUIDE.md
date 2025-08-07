# 🚀 Science Bowl App Deployment Guide

## Architecture Overview

Your Science Bowl app has two services:
```
┌──────────────┐    ┌──────────────┐
│   Next.js    │◄──►│   Python     │
│   Frontend   │    │   FastAPI    │
│   + API      │    │   (IRT/ML)   │
└──────────────┘    └──────────────┘
        │                   │
    ┌───▼───────────────────▼───┐
    │      PostgreSQL          │
    └─────────────────────────┘
```

## Deployment Steps (Railway + Vercel)

### Step 1: Database Setup (Railway)

1. **Create Railway Account**
   - Go to [railway.app](https://railway.app)
   - Sign up with GitHub account

2. **Deploy PostgreSQL**
   - Click "New Project"
   - Choose "Provision PostgreSQL"
   - Wait for deployment (takes 2-3 minutes)
   - Go to "Connect" tab and copy the DATABASE_URL
   - It will look like: `postgresql://postgres:password@host.railway.app:5432/railway`

Real value: postgresql://postgres:CrBsNPDZAsQyzWiuyqZloYjLuJWBniFZ@nozomi.proxy.rlwy.net:35718/railway

### Step 2: Deploy Python FastAPI Service (Railway)

1. **Deploy from GitHub**
   - In Railway dashboard, click "New Project"
   - Choose "Deploy from GitHub repo"
   - Select your repository
   - **Important**: Set root directory to `adaptive-service`
   - Railway will detect your Dockerfile and deploy automatically

2. **Configure Environment Variables**
   In Railway dashboard for your Python service, add:
   ```bash
   DATABASE_URL=your_railway_postgres_url_from_step1
   SECRET_KEY=generate_a_random_jwt_secret
   INTERNAL_API_KEY=generate_a_random_api_key
   API_KEY_HEADER=X-API-Key
   ```
   Secret_key = f10bfb8efd4e16a27ee10ecbacadd026
   INTERNAL_API_KEY=api_xK9mP2vadQ4wL7343kadJC1zD0sE


3. **Optional: Add Redis for Caching**
   - In same Railway project, click "New Service"
   - Choose "Provision Redis"  
   - Add REDIS_URL to your Python service environment

### Step 3: Deploy Next.js Frontend (Vercel)

1. **Create Vercel Account**
   - Go to [vercel.com](https://vercel.com)
   - Sign up with GitHub account

2. **Import Your Repository**
   - Click "New Project"
   - Import your GitHub repository
   - Vercel will auto-detect Next.js configuration

3. **Configure Environment Variables**
   In Vercel dashboard, add these environment variables:
   ```bash
   DATABASE_URL=your_railway_postgres_url
   AUTH0_SECRET=your_auth0_secret
   AUTH0_BASE_URL=https://your-project.vercel.app
   AUTH0_ISSUER_BASE_URL=your_auth0_domain
   AUTH0_CLIENT_ID=your_auth0_client_id
   AUTH0_CLIENT_SECRET=your_auth0_client_secret
   OPENAI_API_KEY=your_openai_key
   ADAPTIVE_SERVICE_URL=https://your-python-service.railway.app
   ADAPTIVE_SERVICE_API_KEY=your_internal_api_key_from_step2
   ```

4. **Deploy**
   - Click "Deploy"
   - Your app will be live at `https://your-project.vercel.app`

3. **Deploy Database Schema**
   ```bash
   # After Vercel deployment, run migrations
   npx prisma migrate deploy
   npx prisma db seed
   ```

### Step 4: Post-Deployment Setup

1. **Initialize Database**
   ```bash
   # Run database migrations
   DATABASE_URL="your_railway_postgres_url" npx prisma migrate deploy
   
   # Seed initial categories
   DATABASE_URL="your_railway_postgres_url" npx prisma db seed
   
   # Import science questions
   DATABASE_URL="your_railway_postgres_url" npx tsx scripts/import-quiz-bowl-science.ts ./Scibowl_Questions-master/tossups.json --max=5000
   ```

2. **Update Auth0 Settings**
   - In Auth0 dashboard, go to your application
   - Add your Vercel domain to "Allowed Callback URLs": `https://your-project.vercel.app/api/auth/callback`
   - Add to "Allowed Logout URLs": `https://your-project.vercel.app`
   - Add to "Allowed Web Origins": `https://your-project.vercel.app`

3. **Custom Domain Setup** (Optional but Recommended)
   See detailed guide below.

## 🌐 Custom Domain Setup Guide

### Step 1: Choose and Purchase Domain

**Recommended Domain Registrars:**
1. **Namecheap** (Most popular, good prices) - ~$13/year
2. **Cloudflare Registrar** (At-cost pricing) - ~$9/year  
3. **Google Domains** (Easy management) - ~$12/year

**Suggested Domain Names:**
- `sciencebowlpractice.com` 
- `quizbowltrainer.com`
- `sciencebowliq.com`
- `yourlastname-sciencebowl.com`

### Step 2: Purchase Process (Namecheap)

1. **Go to [namecheap.com](https://namecheap.com)**
2. **Search for your domain**
3. **Add to cart** (skip extra services)
4. **Complete purchase** - Cost: ~$13/year

### Step 3: Connect Domain to Vercel

1. **In Vercel Dashboard:**
   - Go to your project → Settings → Domains
   - Click "Add Domain" 
   - Enter: `yourdomain.com`

2. **Add DNS Records in Namecheap:**
   - Go to Namecheap → Domain List → Manage
   - Advanced DNS tab
   - Add these records:
   ```
   Type: A, Host: @, Value: 76.76.19.61
   Type: CNAME, Host: www, Value: cname.vercel-dns.com
   ```

3. **Update Auth0 Settings:**
   - Change `AUTH0_BASE_URL` to `https://yourdomain.com`
   - Update callback URLs in Auth0 dashboard

### Step 4: Wait for Propagation (10-30 minutes)
- SSL certificate will be automatically provisioned
- Your app will be live at `https://yourdomain.com`

**Total Domain Cost: ~$13/year ($1/month)**

## 🚨 Important Production Notes

1. **Security Checklist:**
   - Never commit API keys to Git
   - Use strong passwords for all services  
   - Enable 2FA on Railway, Vercel, domain registrar
   - Regularly rotate API keys

2. **Monitoring Setup:**
   - Set up error tracking (Sentry already configured)
   - Monitor database performance in Railway dashboard
   - Set up uptime monitoring (UptimeRobot - free)

3. **Backup Strategy:**
   - Railway provides automatic database backups
   - Export your question database monthly
   - Keep local backups of environment variables

## 🎯 Quick Deployment Summary

**Total Time: ~2 hours**
**Total Cost: ~$33/month**

### Order of Operations:
1. **Railway PostgreSQL** (5 minutes)
2. **Railway Python Service** (10 minutes) 
3. **Vercel Next.js** (10 minutes)
4. **Database setup** (30 minutes)
5. **Domain purchase & setup** (30 minutes)
6. **Testing & verification** (30 minutes)

### What You'll Have:
- ✅ Professional Science Bowl practice platform
- ✅ Advanced IRT algorithms for adaptive learning
- ✅ 5,713 curated science questions
- ✅ User authentication with Auth0
- ✅ AI-powered feedback with OpenAI
- ✅ Custom domain with SSL
- ✅ Auto-scaling infrastructure

## 🆘 Getting Help

**If you get stuck during deployment:**

1. **Railway Issues:**
   - Check build logs in Railway dashboard
   - Verify environment variables are set
   - Ensure root directory is correct

2. **Vercel Issues:**
   - Check deployment logs
   - Verify all environment variables
   - Test API routes individually

3. **Domain Issues:**
   - Use DNS checker tools (whatsmydns.net)
   - Wait for full propagation (up to 48 hours)
   - Double-check DNS records

4. **Database Issues:**
   - Test connection string locally
   - Run migrations step by step
   - Check Railway database logs

**Ready to deploy? Start with Railway PostgreSQL and work through each step!**
