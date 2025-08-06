# 🐍 Python FastAPI Service Deployment

## Service Details
Your adaptive service includes:
- **FastAPI** with IRT algorithms
- **Scientific libraries** (numpy, scipy, sklearn, statsmodels)
- **Redis** for caching
- **PostgreSQL** database connection
- **Security** with JWT and API keys
- **Monitoring** with health checks

## 🚀 Railway Deployment (Recommended)

### Step 1: Prepare for Deployment
```bash
cd adaptive-service

# Test locally first
python -m uvicorn app.main:app --reload --port 8001

# Verify health endpoint works
curl http://localhost:8001/api/v1/health/live
```

### Step 2: Railway Setup
1. **Create Railway Project**
   - Go to [railway.app](https://railway.app)
   - Click "New Project"
   - Choose "Deploy from GitHub repo"
   - Select your repository
   - **Important**: Set root directory to `adaptive-service`

2. **Railway Auto-Detection**
   - Railway will detect your Dockerfile
   - It will build using your multi-stage Docker setup
   - Python 3.11 runtime will be used

### Step 3: Environment Variables
Set these in Railway dashboard:

```bash
# Database (same as your main app)
DATABASE_URL=postgresql://user:pass@host:port/db

# Redis (Railway can provide this)
REDIS_URL=redis://default:password@host:port

# Security
SECRET_KEY=your_jwt_secret_key_here
INTERNAL_API_KEY=your_internal_api_key_for_nextjs
API_KEY_HEADER=X-API-Key

# Optional: Performance tuning
WORKERS=1
MAX_REQUESTS=1000
MAX_REQUESTS_JITTER=100
```

### Step 4: Verify Deployment
```bash
# Once deployed, test your service
curl https://your-service.railway.app/api/v1/health/live

# Test adaptive endpoint (with API key)
curl -H "X-API-Key: your_api_key" \
     https://your-service.railway.app/api/v1/adaptive/next-question
```

## 🔧 Alternative: Render Deployment

If Railway doesn't work well:

### Render Setup
1. Go to [render.com](https://render.com)
2. Create "Web Service" 
3. Connect your GitHub repo
4. Set root directory to `adaptive-service`
5. Use these settings:
   ```
   Build Command: docker build -t app .
   Start Command: python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT
   ```

## 🐳 Docker Deployment (Any Provider)

Your Dockerfile is production-ready and includes:
- **Multi-stage build** for smaller images
- **Non-root user** for security
- **Health checks** built-in
- **Optimized dependencies** with pip caching

### Manual Docker Commands
```bash
# Build image
docker build -t science-bowl-adaptive .

# Run container
docker run -d \
  --name adaptive-service \
  -p 8001:8001 \
  -e DATABASE_URL=your_db_url \
  -e REDIS_URL=your_redis_url \
  science-bowl-adaptive
```

## 🔗 Connecting to Next.js

Update your Next.js environment variables:
```bash
# In Vercel/Railway dashboard for Next.js service
ADAPTIVE_SERVICE_URL=https://your-python-service.railway.app
ADAPTIVE_SERVICE_API_KEY=your_internal_api_key
```

## 📊 Expected Resource Usage

### Minimal (Development)
- **CPU**: 0.25 vCPU
- **Memory**: 512MB
- **Cost**: ~$7/month on Railway

### Production (Recommended)
- **CPU**: 0.5 vCPU  
- **Memory**: 1GB
- **Cost**: ~$15/month on Railway

### High Traffic
- **CPU**: 1 vCPU
- **Memory**: 2GB
- **Cost**: ~$25/month on Railway

## 🚨 Important Notes

1. **Scientific Libraries**: Your service uses numpy, scipy, sklearn
   - These are large dependencies
   - Build time will be 3-5 minutes
   - Image size will be ~500MB

2. **Redis Dependency**: Your service expects Redis
   - Add Redis service in Railway
   - Or use Railway's built-in Redis
   - Cost: additional $5/month

3. **Database Connection**: 
   - Uses same PostgreSQL as Next.js app
   - Async connections via asyncpg
   - Connection pooling recommended

## 🔍 Troubleshooting

### Common Issues:

**Build Failures:**
```bash
# If scientific libraries fail to build
# Check that you have build-essential in Dockerfile
# Your Dockerfile already includes this
```

**Memory Issues:**
```bash
# If service runs out of memory
# Upgrade to higher tier
# Or optimize numpy/scipy usage
```

**Connection Issues:**
```bash
# If can't connect to database
# Verify DATABASE_URL format
# Check network connectivity
```

**Performance Issues:**
```bash
# If IRT calculations are slow
# Consider caching with Redis
# Use async database queries
# Optimize numpy operations
```

## 📈 Scaling Strategy

### Phase 1: Single Instance
- Start with basic Railway deployment
- 512MB memory should handle moderate usage
- Monitor response times

### Phase 2: Optimize Performance  
- Add Redis caching for IRT calculations
- Use database connection pooling
- Implement request batching

### Phase 3: Scale Horizontally
- Deploy multiple instances
- Add load balancing
- Consider specialized IRT calculation service

## 🎯 Quick Deploy Commands

```bash
# 1. Commit your changes
git add adaptive-service/
git commit -m "Ready to deploy Python service"
git push origin main

# 2. In Railway:
# - New Project → GitHub repo → Set root: adaptive-service
# - Add environment variables
# - Deploy automatically starts

# 3. Test deployment
curl https://your-service.railway.app/api/v1/health/live
```

Your Python service should be live in 5-10 minutes! 🚀