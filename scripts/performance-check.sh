#!/bin/bash

###############################################################################
# Performance Check Script for CI/CD
# Runs comprehensive performance checks before deployment
#
# Usage: ./scripts/performance-check.sh
#
# Exit codes:
#   0 - All checks passed
#   1 - Performance checks failed
#   2 - Script error
###############################################################################

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Performance check results
CHECKS_PASSED=0
CHECKS_FAILED=0
CHECKS_WARNING=0

# Logging functions
log_info() {
    echo -e "${CYAN}ℹ${NC} $1"
}

log_success() {
    echo -e "${GREEN}✓${NC} $1"
    ((CHECKS_PASSED++))
}

log_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
    ((CHECKS_WARNING++))
}

log_error() {
    echo -e "${RED}✗${NC} $1"
    ((CHECKS_FAILED++))
}

log_header() {
    echo ""
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
}

# Check if build exists
check_build_exists() {
    log_header "1. Checking Build"
    
    if [ ! -d "dist/client" ]; then
        log_error "Build directory not found. Run 'bun build' first."
        return 1
    fi
    
    log_success "Build directory exists"
    return 0
}

# Check bundle size
check_bundle_size() {
    log_header "2. Checking Bundle Size"
    
    if [ ! -f "scripts/check-bundle-size.js" ]; then
        log_error "Bundle size check script not found"
        return 1
    fi
    
    log_info "Running bundle size analysis..."
    if node scripts/check-bundle-size.js; then
        log_success "Bundle size within budget"
        return 0
    else
        exit_code=$?
        if [ $exit_code -eq 0 ]; then
            log_warning "Bundle size check passed with warnings"
            return 0
        else
            log_error "Bundle size exceeds performance budget"
            return 1
        fi
    fi
}

# Check TypeScript compilation
check_typescript() {
    log_header "3. Type Checking"
    
    log_info "Running TypeScript compiler..."
    if bun run tsc --noEmit; then
        log_success "TypeScript compilation successful"
        return 0
    else
        log_error "TypeScript compilation failed"
        return 1
    fi
}

# Check linting
check_lint() {
    log_header "4. Linting"
    
    log_info "Running ESLint..."
    if bun run lint; then
        log_success "Linting passed"
        return 0
    else
        log_error "Linting failed"
        return 1
    fi
}

# Check for source maps in production
check_source_maps() {
    log_header "5. Checking Source Maps"
    
    log_info "Checking for source maps in production build..."
    source_maps=$(find dist/client -name "*.map" | wc -l)
    
    if [ "$source_maps" -gt 0 ]; then
        log_warning "Found $source_maps source map files (consider disabling in production)"
    else
        log_success "No source maps in production build"
    fi
    return 0
}

# Check for console logs in production
check_console_logs() {
    log_header "6. Checking Console Logs"
    
    log_info "Scanning for console statements in built files..."
    console_count=$(grep -r "console\." dist/client --include="*.js" | grep -v "//.*console\." | wc -l || true)
    
    if [ "$console_count" -gt 10 ]; then
        log_warning "Found $console_count console statements (consider removing in production)"
    else
        log_success "Console statements are minimal"
    fi
    return 0
}

# Generate bundle analysis report
generate_bundle_report() {
    log_header "7. Generating Bundle Analysis"
    
    if [ -f "dist/client/stats.html" ]; then
        log_success "Bundle analysis report generated at dist/client/stats.html"
        
        # Print top 5 largest chunks
        log_info "Top 5 largest chunks:"
        find dist/client -name "*.js" -type f -exec ls -lh {} \; | \
            sort -k5 -rh | head -5 | \
            awk '{print "  - " $9 " (" $5 ")"}'
    else
        log_warning "Bundle analysis report not found"
    fi
    return 0
}

# Print summary
print_summary() {
    log_header "Performance Check Summary"
    
    echo -e "Checks passed:  ${GREEN}$CHECKS_PASSED${NC}"
    echo -e "Checks warning: ${YELLOW}$CHECKS_WARNING${NC}"
    echo -e "Checks failed:  ${RED}$CHECKS_FAILED${NC}"
    echo ""
    
    if [ $CHECKS_FAILED -gt 0 ]; then
        echo -e "${RED}❌ Performance checks FAILED${NC}"
        echo ""
        echo "Please fix the issues above before deploying."
        echo ""
        exit 1
    elif [ $CHECKS_WARNING -gt 0 ]; then
        echo -e "${YELLOW}⚠️  Performance checks passed with warnings${NC}"
        echo ""
        echo "Consider addressing the warnings above."
        echo ""
        exit 0
    else
        echo -e "${GREEN}✅ All performance checks passed!${NC}"
        echo ""
        echo "Your build is ready for deployment! 🚀"
        echo ""
        exit 0
    fi
}

# Main execution
main() {
    log_header "🚀 Running Performance Checks"
    
    check_build_exists || true
    check_bundle_size || true
    check_typescript || true
    check_lint || true
    check_source_maps || true
    check_console_logs || true
    generate_bundle_report || true
    
    print_summary
}

# Run main function
main
