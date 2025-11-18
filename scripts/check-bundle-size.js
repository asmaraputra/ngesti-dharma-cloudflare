#!/usr/bin/env node

/**
 * Bundle Size Check Script
 * Enforces performance budgets for production builds
 * 
 * Run: node scripts/check-bundle-size.js
 * 
 * Exit codes:
 * 0 - All checks passed
 * 1 - Bundle size exceeds budget
 * 2 - Script error
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { gzipSync } from 'zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Performance budgets (in bytes)
const BUDGETS = {
  javascript: {
    total: 250 * 1024, // 250 KB
    perChunk: 150 * 1024, // 150 KB per chunk
  },
  css: {
    total: 50 * 1024, // 50 KB
    perFile: 30 * 1024, // 30 KB per file
  },
  images: {
    total: 500 * 1024, // 500 KB
    perImage: 200 * 1024, // 200 KB per image
  },
  fonts: {
    total: 100 * 1024, // 100 KB
  },
  totalBundle: 300 * 1024, // 300 KB total gzipped
};

// Warning thresholds (90% of budget)
const WARNING_THRESHOLD = 0.9;

// Colors for terminal output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

function getGzippedSize(filePath) {
  const content = fs.readFileSync(filePath);
  const gzipped = gzipSync(content);
  return gzipped.length;
}

function getAllFiles(dir, fileList = [], baseDir = dir) {
  const files = fs.readdirSync(dir);
  
  files.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    
    if (stat.isDirectory()) {
      getAllFiles(filePath, fileList, baseDir);
    } else {
      fileList.push({
        path: filePath,
        relativePath: path.relative(baseDir, filePath),
        size: stat.size,
        gzippedSize: getGzippedSize(filePath),
        ext: path.extname(filePath).toLowerCase(),
      });
    }
  });
  
  return fileList;
}

function checkBudget(actual, budget, name) {
  const percentage = (actual / budget) * 100;
  const status = actual > budget ? 'FAIL' : 
                 actual > budget * WARNING_THRESHOLD ? 'WARN' : 'PASS';
  
  const color = status === 'FAIL' ? colors.red :
                status === 'WARN' ? colors.yellow :
                colors.green;
  
  console.log(
    `  ${color}${status}${colors.reset} ${name}: ` +
    `${formatBytes(actual)} / ${formatBytes(budget)} ` +
    `(${percentage.toFixed(1)}%)`
  );
  
  return status;
}

function analyzeBuild() {
  const distDir = path.join(__dirname, '..', 'dist', 'client');
  
  if (!fs.existsSync(distDir)) {
    console.error(`${colors.red}Error: Build directory not found at ${distDir}${colors.reset}`);
    console.error('Please run "bun build" first.');
    process.exit(2);
  }
  
  console.log(`\n${colors.cyan}📊 Analyzing bundle sizes...${colors.reset}\n`);
  
  const files = getAllFiles(distDir);
  
  // Categorize files
  const jsFiles = files.filter(f => f.ext === '.js');
  const cssFiles = files.filter(f => f.ext === '.css');
  const imageFiles = files.filter(f => ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'].includes(f.ext));
  const fontFiles = files.filter(f => ['.woff', '.woff2', '.ttf', '.otf', '.eot'].includes(f.ext));
  
  // Calculate totals
  const totalJsSize = jsFiles.reduce((sum, f) => sum + f.gzippedSize, 0);
  const totalCssSize = cssFiles.reduce((sum, f) => sum + f.gzippedSize, 0);
  const totalImageSize = imageFiles.reduce((sum, f) => sum + f.gzippedSize, 0);
  const totalFontSize = fontFiles.reduce((sum, f) => sum + f.gzippedSize, 0);
  const totalBundleSize = files.reduce((sum, f) => sum + f.gzippedSize, 0);
  
  let hasErrors = false;
  let hasWarnings = false;
  
  // Check JavaScript budget
  console.log(`${colors.blue}JavaScript:${colors.reset}`);
  const jsStatus = checkBudget(totalJsSize, BUDGETS.javascript.total, 'Total JS');
  if (jsStatus === 'FAIL') hasErrors = true;
  if (jsStatus === 'WARN') hasWarnings = true;
  
  // Check large JS chunks
  const largeJsChunks = jsFiles.filter(f => f.gzippedSize > BUDGETS.javascript.perChunk);
  if (largeJsChunks.length > 0) {
    console.log(`  ${colors.yellow}⚠ Large chunks (> ${formatBytes(BUDGETS.javascript.perChunk)}):${colors.reset}`);
    largeJsChunks.forEach(f => {
      console.log(`    - ${f.relativePath}: ${formatBytes(f.gzippedSize)}`);
    });
    hasWarnings = true;
  }
  
  // Check CSS budget
  console.log(`\n${colors.blue}CSS:${colors.reset}`);
  const cssStatus = checkBudget(totalCssSize, BUDGETS.css.total, 'Total CSS');
  if (cssStatus === 'FAIL') hasErrors = true;
  if (cssStatus === 'WARN') hasWarnings = true;
  
  // Check Images budget
  if (imageFiles.length > 0) {
    console.log(`\n${colors.blue}Images:${colors.reset}`);
    const imgStatus = checkBudget(totalImageSize, BUDGETS.images.total, 'Total Images');
    if (imgStatus === 'FAIL') hasErrors = true;
    if (imgStatus === 'WARN') hasWarnings = true;
    
    // Check large images
    const largeImages = imageFiles.filter(f => f.gzippedSize > BUDGETS.images.perImage);
    if (largeImages.length > 0) {
      console.log(`  ${colors.yellow}⚠ Large images (> ${formatBytes(BUDGETS.images.perImage)}):${colors.reset}`);
      largeImages.forEach(f => {
        console.log(`    - ${f.relativePath}: ${formatBytes(f.gzippedSize)}`);
      });
      hasWarnings = true;
    }
  }
  
  // Check Fonts budget
  if (fontFiles.length > 0) {
    console.log(`\n${colors.blue}Fonts:${colors.reset}`);
    const fontStatus = checkBudget(totalFontSize, BUDGETS.fonts.total, 'Total Fonts');
    if (fontStatus === 'FAIL') hasErrors = true;
    if (fontStatus === 'WARN') hasWarnings = true;
  }
  
  // Check total bundle budget
  console.log(`\n${colors.blue}Total Bundle (gzipped):${colors.reset}`);
  const totalStatus = checkBudget(totalBundleSize, BUDGETS.totalBundle, 'All Assets');
  if (totalStatus === 'FAIL') hasErrors = true;
  if (totalStatus === 'WARN') hasWarnings = true;
  
  // Summary
  console.log(`\n${colors.cyan}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${colors.reset}`);
  
  if (hasErrors) {
    console.log(`\n${colors.red}❌ Bundle size check FAILED!${colors.reset}`);
    console.log('Some assets exceed performance budgets.');
    console.log('\nRecommendations:');
    console.log('  1. Check bundle analysis: bun run analyze');
    console.log('  2. Review code splitting strategy');
    console.log('  3. Optimize large chunks and assets');
    console.log('  4. Consider lazy loading for heavy components\n');
    process.exit(1);
  } else if (hasWarnings) {
    console.log(`\n${colors.yellow}⚠️  Bundle size check passed with warnings${colors.reset}`);
    console.log('Some assets are close to budget limits.\n');
    process.exit(0);
  } else {
    console.log(`\n${colors.green}✅ All bundle size checks passed!${colors.reset}\n`);
    process.exit(0);
  }
}

// Run the analysis
try {
  analyzeBuild();
} catch (error) {
  console.error(`${colors.red}Error analyzing bundle:${colors.reset}`, error);
  process.exit(2);
}
