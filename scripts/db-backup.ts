/**
 * Database Backup Script
 * Creates backups of the PostgreSQL database with compression
 */

import { execSync } from 'child_process'
import fs from 'fs'
import path from 'path'

interface BackupOptions {
  outputDir?: string
  compress?: boolean
  includeData?: boolean
  schemaOnly?: boolean
  customFormat?: boolean
}

function getTimestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5)
}

function getDatabaseUrl(): string {
  const dbUrl = process.env.DATABASE_URL
  if (!dbUrl) {
    throw new Error('DATABASE_URL environment variable is required')
  }
  return dbUrl
}

function parseConnectionString(url: string) {
  const match = url.match(/postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(.+)/)
  if (!match) {
    throw new Error('Invalid DATABASE_URL format')
  }
  
  const [, username, password, host, port, database] = match
  return { username, password, host, port, database }
}

export async function createBackup(options: BackupOptions = {}) {
  const {
    outputDir = './backups',
    compress = true,
    includeData = true,
    schemaOnly = false,
    customFormat = false
  } = options
  
  console.log('🗄️  Starting database backup...')
  
  // Ensure backup directory exists
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true })
    console.log(`📁 Created backup directory: ${outputDir}`)
  }
  
  const dbUrl = getDatabaseUrl()
  const { username, password, host, port, database } = parseConnectionString(dbUrl)
  
  const timestamp = getTimestamp()
  const baseFilename = `${database}_${timestamp}`
  
  // Set environment for pg_dump
  process.env.PGPASSWORD = password
  
  try {
    let backupFiles: string[] = []
    
    if (schemaOnly) {
      // Schema-only backup
      const schemaFile = path.join(outputDir, `${baseFilename}_schema.sql`)
      const schemaCmd = [
        'pg_dump',
        `-h ${host}`,
        `-p ${port}`,
        `-U ${username}`,
        '--schema-only',
        '--no-owner',
        '--no-privileges',
        '-f', schemaFile,
        database
      ].join(' ')
      
      console.log('📋 Creating schema backup...')
      execSync(schemaCmd, { stdio: 'inherit' })
      backupFiles.push(schemaFile)
      console.log(`✅ Schema backup created: ${schemaFile}`)
    }
    
    if (includeData) {
      // Data backup
      const extension = customFormat ? 'dump' : 'sql'
      const dataFile = path.join(outputDir, `${baseFilename}_data.${extension}`)
      
      let dataCmd = [
        'pg_dump',
        `-h ${host}`,
        `-p ${port}`,
        `-U ${username}`,
        '--no-owner',
        '--no-privileges'
      ]
      
      if (customFormat) {
        dataCmd.push('--format=custom')
      }
      
      if (!schemaOnly) {
        // Include schema with data if not doing schema-only
        dataCmd.push('--create')
      } else {
        // Data only if we already have schema
        dataCmd.push('--data-only')
      }
      
      dataCmd.push('-f', dataFile, database)
      
      console.log('💾 Creating data backup...')
      execSync(dataCmd.join(' '), { stdio: 'inherit' })
      backupFiles.push(dataFile)
      console.log(`✅ Data backup created: ${dataFile}`)
    }
    
    // Compress files if requested
    if (compress && !customFormat) {
      console.log('🗜️  Compressing backups...')
      for (const file of backupFiles) {
        try {
          execSync(`gzip -f "${file}"`, { stdio: 'inherit' })
          console.log(`✅ Compressed: ${file}.gz`)
        } catch (error) {
          console.warn(`⚠️  Could not compress ${file}:`, error)
        }
      }
    }
    
    // Generate backup info file
    const infoFile = path.join(outputDir, `${baseFilename}_info.json`)
    const backupInfo = {
      timestamp: new Date().toISOString(),
      database,
      host,
      port,
      username,
      options: {
        schemaOnly,
        includeData,
        compressed: compress && !customFormat,
        customFormat
      },
      files: backupFiles.map(f => compress && !customFormat ? f + '.gz' : f)
    }
    
    fs.writeFileSync(infoFile, JSON.stringify(backupInfo, null, 2))
    console.log(`📄 Backup info saved: ${infoFile}`)
    
    console.log('\n✅ Backup completed successfully!')
    console.log(`📊 Backup files created in: ${outputDir}`)
    
    return backupInfo
    
  } finally {
    // Clean up environment
    delete process.env.PGPASSWORD
  }
}

export async function listBackups(backupDir = './backups'): Promise<void> {
  console.log('📋 Available backups:')
  console.log('====================')
  
  if (!fs.existsSync(backupDir)) {
    console.log('No backup directory found.')
    return
  }
  
  const files = fs.readdirSync(backupDir)
    .filter(f => f.endsWith('_info.json'))
    .sort()
    .reverse() // Most recent first
  
  if (files.length === 0) {
    console.log('No backups found.')
    return
  }
  
  for (const file of files) {
    try {
      const infoPath = path.join(backupDir, file)
      const info = JSON.parse(fs.readFileSync(infoPath, 'utf-8'))
      
      const date = new Date(info.timestamp).toLocaleString()
      const size = info.files.map((f: string) => {
        try {
          const stats = fs.statSync(f)
          return `${(stats.size / 1024 / 1024).toFixed(2)} MB`
        } catch {
          return 'N/A'
        }
      }).join(', ')
      
      console.log(`📅 ${date}`)
      console.log(`   Database: ${info.database}`)
      console.log(`   Files: ${info.files.length} files (${size})`)
      console.log(`   Options: ${Object.entries(info.options).filter(([,v]) => v).map(([k]) => k).join(', ')}`)
      console.log('')
    } catch (error) {
      console.warn(`⚠️  Could not read backup info: ${file}`)
    }
  }
}

export async function cleanOldBackups(
  backupDir = './backups',
  keepDays = 30,
  dryRun = false
): Promise<void> {
  console.log(`🧹 Cleaning backups older than ${keepDays} days...`)
  
  if (!fs.existsSync(backupDir)) {
    console.log('No backup directory found.')
    return
  }
  
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - keepDays)
  
  const files = fs.readdirSync(backupDir)
  let deletedCount = 0
  let totalSize = 0
  
  for (const file of files) {
    const filePath = path.join(backupDir, file)
    const stats = fs.statSync(filePath)
    
    if (stats.mtime < cutoffDate) {
      totalSize += stats.size
      
      if (dryRun) {
        console.log(`Would delete: ${file} (${(stats.size / 1024 / 1024).toFixed(2)} MB)`)
      } else {
        fs.unlinkSync(filePath)
        console.log(`🗑️  Deleted: ${file}`)
      }
      deletedCount++
    }
  }
  
  if (deletedCount === 0) {
    console.log('✅ No old backups to clean.')
  } else {
    const verb = dryRun ? 'Would delete' : 'Deleted'
    console.log(`✅ ${verb} ${deletedCount} files (${(totalSize / 1024 / 1024).toFixed(2)} MB)`)
  }
}

// CLI execution
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2)
  const command = args[0] || 'backup'
  
  async function main() {
    try {
      switch (command) {
        case 'backup':
          await createBackup({
            compress: !args.includes('--no-compress'),
            schemaOnly: args.includes('--schema-only'),
            customFormat: args.includes('--custom-format'),
            outputDir: args.find(a => a.startsWith('--dir='))?.split('=')[1]
          })
          break
          
        case 'list':
          await listBackups(
            args.find(a => a.startsWith('--dir='))?.split('=')[1]
          )
          break
          
        case 'clean':
          const days = parseInt(args.find(a => a.startsWith('--days='))?.split('=')[1] || '30')
          await cleanOldBackups(
            args.find(a => a.startsWith('--dir='))?.split('=')[1],
            days,
            args.includes('--dry-run')
          )
          break
          
        default:
          console.log('Usage:')
          console.log('  npm run db:backup [--schema-only] [--custom-format] [--no-compress] [--dir=path]')
          console.log('  npm run db:backup list [--dir=path]')
          console.log('  npm run db:backup clean [--days=30] [--dry-run] [--dir=path]')
          break
      }
    } catch (error) {
      console.error('❌ Backup operation failed:', error)
      process.exit(1)
    }
  }
  
  main()
}