# 🚀 Vercel Deployment - Minimal Setup Guide

## Quick Deploy Strategy

This guide deploys to Vercel first with minimal environment variables to avoid the Auth0 chicken-and-egg problem.

### Step 1: Deploy to Vercel (5 minutes)

1. **Go to [vercel.com](https://vercel.com)**
   - Sign up/login with GitHub

2. **Import Repository**
   - Click "New Project"
   - Import your `sciencebowl` repository
   - Vercel auto-detects Next.js

3. **Add ONLY These Environment Variables**
   ```bash
   DATABASE_URL=your_railway_postgres_url_from_earlier
   OPENAI_API_KEY=your_openai_api_key
   ADAPTIVE_SERVICE_URL=https://your-python-service.railway.app
   ADAPTIVE_SERVICE_API_KEY=your_internal_api_key_from_railway
   ```

4. **Click Deploy**
   - Your app will be live at: `https://your-project-abc123.vercel.app`

### Step 2: Get Your Vercel URL (1 minute)

After deployment completes:
- Copy the URL from Vercel dashboard (e.g., `sciencebowl-abc123.vercel.app`)
- This is your production domain for Auth0 configuration

### Step 3: Configure Auth0 with Vercel URL (10 minutes)

1. **Go to Auth0 Dashboard**
   - Applications → Your App → Settings

2. **Update Application URIs**
   ```
   Allowed Callback URLs: https://sciencebowl-abc123.vercel.app/api/auth/callback
   Allowed Logout URLs: https://sciencebowl-abc123.vercel.app
   Allowed Web Origins: https://sciencebowl-abc123.vercel.app
   ```

3. **Generate Auth0 Environment Variables**
   ```bash
   AUTH0_SECRET=openssl rand -base64 32
   AUTH0_BASE_URL=https://sciencebowl-abc123.vercel.app
   AUTH0_ISSUER_BASE_URL=https://your-tenant.us.auth0.com
   AUTH0_CLIENT_ID=your_client_id_from_auth0
   AUTH0_CLIENT_SECRET=your_client_secret_from_auth0
   ```

### Step 4: Add Auth0 Variables and Redeploy (5 minutes)

1. **In Vercel Dashboard**
   - Go to Project Settings → Environment Variables
   - Add the 5 Auth0 variables above

2. **Redeploy**
   - Go to Deployments tab
   - Click "Redeploy" on latest deployment
   - Your app now has full authentication!

## What Works During Minimal Deployment

✅ **Available Features:**
- Browse science questions (5,713 questions)
- View question categories
- Basic question display
- Database connectivity
- API routes work

❌ **Temporarily Disabled:**
- User authentication/login
- AI feedback (needs auth)
- User progress tracking
- Adaptive practice (needs auth)

## Environment Variables Reference

### Phase 1: Minimal Deploy
```bash
DATABASE_URL=postgresql://postgres:pass@host.railway.app:5432/railway
OPENAI_API_KEY=sk-...
ADAPTIVE_SERVICE_URL=https://your-service.railway.app
ADAPTIVE_SERVICE_API_KEY=your_internal_key
```

### Phase 2: Full Deploy (Add these)
```bash
AUTH0_SECRET=generated_32_char_secret
AUTH0_BASE_URL=https://your-project.vercel.app
AUTH0_ISSUER_BASE_URL=https://your-tenant.us.auth0.com
AUTH0_CLIENT_ID=your_client_id
AUTH0_CLIENT_SECRET=your_client_secret
```

## Troubleshooting

### Build Errors
- Check environment variable names (no typos)
- Ensure DATABASE_URL format is correct
- Verify all variables are added in Vercel dashboard

### Runtime Errors
- Check Vercel Function Logs in dashboard
- Verify database connection from Railway
- Test API routes individually

### Auth0 Issues (Phase 2)
- Verify callback URLs match exactly
- Check Auth0 application type (Regular Web Application)
- Ensure secrets are properly generated

## Next Steps After Deployment

1. **Test basic functionality** (questions, categories)
2. **Verify database connection** works in production
3. **Configure Auth0** with your Vercel URL
4. **Add Auth0 variables** and redeploy
5. **Test full authentication** flow
6. **Optional: Add custom domain** later

**Total Time: ~20 minutes for full deployment!**

## Quick Commands Summary

```bash
# 1. Generate Auth0 secret (run this locally)
openssl rand -base64 32

# 2. Your Vercel URL will be something like:
https://sciencebowl-abc123.vercel.app

# 3. Use this URL in all Auth0 settings
```

Ready to deploy? Start with Vercel minimal deployment and work through each phase!