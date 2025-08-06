# 🗄️ Database Management Guide

## Quick Start

```bash
# 1. Set up the database
npm run db:generate
npm run db:migrate
npm run db:seed

# 2. Import science questions only
npm run questions:import-science path/to/questions.json

# 3. Start developing
npm run dev
```

## 🚀 Database Setup

### Initial Setup
```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate

# Seed initial data (categories, sample questions)
npm run db:seed
```

### Production Setup
```bash
# Deploy migrations (no prompts)
npx prisma migrate deploy

# Generate client
npx prisma generate

# Seed production data
npm run db:seed
```

## 📚 Question Import

### Science Questions Only (Recommended)
```bash
# Import only science-related questions
npm run questions:import-science data/questions.json

# Options:
npm run questions:import-science data/questions.json -- --overwrite
npm run questions:import-science data/questions.json -- --max=1000
npm run questions:import-science data/questions.json -- --level=HIGH_SCHOOL
```

### All Questions (Legacy)
```bash
# Import all questions including math
npm run questions:import data/questions.json
```

## 🗂️ Database Operations

### Migrations
```bash
# Create new migration
npx prisma migrate dev --name add_new_feature

# Apply pending migrations
npx prisma migrate deploy

# Reset database (⚠️ DESTRUCTIVE)
npx prisma migrate reset
```

### Data Management
```bash
# Backup database
npm run db:backup

# Backup with options
npm run db:backup -- --schema-only
npm run db:backup -- --custom-format --dir=./my-backups

# List backups
npm run db:backup list

# Clean old backups
npm run db:backup clean --days=30 --dry-run
```

### Maintenance
```bash
# Full maintenance (analyze, clean, check integrity)
npm run db:maintenance

# Individual operations
npm run db:maintenance analyze
npm run db:maintenance clean --dry-run
npm run db:maintenance integrity
npm run db:maintenance indexes

# Dry run (see what would be done)
npm run db:maintenance full --dry-run
```

### Database Studio
```bash
# Open Prisma Studio
npm run db:studio
```

## 📊 Database Schema

### Core Entities

#### Questions
```typescript
Question {
  id: string
  categoryId: string
  prompt: string
  answer: string
  explanation?: string
  difficulty: Difficulty
  questionType: QuestionType
  schoolLevel?: SchoolLevel
}
```

#### Categories (Science Only)
- `biology` - Living organisms, genetics, ecology
- `chemistry` - Chemical reactions, molecular structure
- `physics` - Mechanics, thermodynamics, electricity
- `earth-space` - Geology, meteorology, Earth systems
- `astronomy-cosmology` - Stars, planets, universe
- `other-science` - General science topics

#### IRT Calibration
```typescript
QuestionDifficulty {
  questionId: string
  irtDifficulty: number      // -4 to +4
  discriminationIndex: number // 0.1 to 3.0
  guessingParameter: number   // 0 to 0.5
  responseCount: number
  calibrationStatus: string
}
```

## 🔧 Performance

### Indexes Added
- User lookups (auth0_sub, email)
- Question filtering (category, difficulty, type, level)
- Practice sessions (user, status, date)
- Answer attempts (user, session, question, timestamp)
- IRT calibration (response count, calibration status)
- Team operations (members, invitations)
- Full-text search on question content

### Query Optimization
- Composite indexes for common join patterns
- Partial indexes for filtered queries
- Text search indexes for question content
- Connection pooling configured for production

## 🛡️ Data Integrity

### Automatic Checks
- Foreign key constraints
- Enum value validation
- Required field validation
- Unique constraint enforcement

### Maintenance Tasks
- Clean abandoned sessions (90+ days old)
- Remove expired team invitations
- Delete orphaned difficulty records
- Update database statistics
- Check index usage

## 🔄 Backup Strategy

### Automated Backups
```bash
# Daily full backup
npm run db:backup

# Weekly schema backup
npm run db:backup -- --schema-only

# Compress backups
npm run db:backup -- --compress

# Custom format for faster restore
npm run db:backup -- --custom-format
```

### Backup Files
- `database_YYYY-MM-DD-HH-mm_data.sql.gz` - Full data backup
- `database_YYYY-MM-DD-HH-mm_schema.sql` - Schema only
- `database_YYYY-MM-DD-HH-mm_info.json` - Backup metadata

### Restore Process
```bash
# From SQL backup
psql -h host -U user -d database < backup_file.sql

# From custom format
pg_restore -h host -U user -d database backup_file.dump

# Reset and restore
npx prisma migrate reset --skip-seed
psql -h host -U user -d database < backup_file.sql
```

## 📈 Monitoring

### Health Checks
```sql
-- Check connection
SELECT 1;

-- Table sizes
SELECT 
  schemaname||'.'||tablename as table_name,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size
FROM pg_stat_user_tables 
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- Active connections
SELECT count(*) FROM pg_stat_activity WHERE state = 'active';
```

### Key Metrics
- Total questions by category
- User activity (active sessions)
- IRT calibration status
- Database size and growth
- Query performance

## 🚨 Troubleshooting

### Common Issues

#### Migration Fails
```bash
# Check migration status
npx prisma migrate status

# Resolve conflicts
npx prisma migrate resolve --applied "migration_name"

# Reset if needed (⚠️ DESTRUCTIVE)
npx prisma migrate reset
```

#### Connection Issues
```bash
# Test connection
npx prisma db pull

# Check environment variables
echo $DATABASE_URL

# Verify credentials
psql $DATABASE_URL -c "SELECT 1;"
```

#### Import Fails
- Check JSON format validity
- Verify category mapping
- Ensure sufficient disk space
- Check database permissions

#### Performance Issues
```sql
-- Find slow queries
SELECT query, mean_time, calls 
FROM pg_stat_statements 
ORDER BY mean_time DESC LIMIT 10;

-- Check index usage
SELECT * FROM pg_stat_user_indexes 
WHERE idx_scan < 10;

-- Update statistics
ANALYZE;
```

## 🔗 Useful Commands

```bash
# Quick database stats
npm run db:maintenance analyze

# Reset development database
npm run db:reset-and-seed

# Import fresh science questions
npm run questions:import-science data/science_questions.json --overwrite

# Full maintenance with cleanup
npm run db:maintenance full

# Create production backup
npm run db:backup -- --custom-format --dir=./production-backups

# Check what maintenance would do
npm run db:maintenance full --dry-run
```

## 📝 Environment Variables

```bash
# Required
DATABASE_URL="postgresql://user:password@host:port/database"

# Optional
REDIS_URL="redis://host:port"  # For caching and rate limiting
```

## 🏗️ Schema Evolution

When adding new features:

1. Create migration: `npx prisma migrate dev --name feature_name`
2. Update seed data if needed
3. Add performance indexes
4. Test with sample data
5. Update backup procedures
6. Document schema changes

---

**Remember**: Always test migrations and imports in a development environment first!