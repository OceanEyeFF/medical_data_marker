#!/bin/bash

# 医疗数据标记工具 - 项目清理脚本
# 用法: ./scripts/cleanup.sh [--dry-run]
# 作者: Claude Code Assistant
# 日期: 2025-11-27

set -e

# 颜色定义
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 检查是否为 dry-run 模式
DRY_RUN=false
if [[ "$1" == "--dry-run" ]]; then
    DRY_RUN=true
    echo -e "${YELLOW}[预览模式] 不会实际删除文件，仅显示将要清理的内容${NC}\n"
fi

# 清理函数
clean_dir() {
    local dir=$1
    local description=$2

    if [[ -d "$dir" ]]; then
        local size=$(du -sh "$dir" 2>/dev/null | cut -f1)
        if [[ "$DRY_RUN" == "true" ]]; then
            echo -e "${YELLOW}[DRY-RUN] 将清理: $description ($size)${NC}"
            echo "  路径: $dir"
        else
            echo -e "${RED}清理中: $description ($size)${NC}"
            rm -rf "$dir"
            echo -e "${GREEN}✓ 已清理: $description${NC}"
        fi
    else
        echo -e "${YELLOW}[跳过] 目录不存在: $dir${NC}"
    fi
    echo
}

# 清理函数 - 文件
clean_file() {
    local file=$1
    local description=$2

    if [[ -f "$file" ]]; then
        local size=$(du -h "$file" 2>/dev/null | cut -f1)
        if [[ "$DRY_RUN" == "true" ]]; then
            echo -e "${YELLOW}[DRY-RUN] 将清理: $description ($size)${NC}"
            echo "  路径: $file"
        else
            echo -e "${RED}清理中: $description ($size)${NC}"
            rm -f "$file"
            echo -e "${GREEN}✓ 已清理: $description${NC}"
        fi
    else
        echo -e "${YELLOW}[跳过] 文件不存在: $file${NC}"
    fi
    echo
}

# 清理函数 - 按模式匹配
clean_by_pattern() {
    local pattern=$1
    local description=$2

    if [[ "$DRY_RUN" == "true" ]]; then
        local count=$(find . -type d -name "$pattern" 2>/dev/null | wc -l)
        echo -e "${YELLOW}[DRY-RUN] 将清理 $count 个 $description${NC}"
    else
        echo -e "${RED}清理中: $description${NC}"
        find . -type d -name "$pattern" -exec rm -rf {} + 2>/dev/null || true
        echo -e "${GREEN}✓ 已清理: $description${NC}"
    fi
    echo
}

# 主清理逻辑
echo "==============================================="
echo "    医疗数据标记工具 - 项目清理脚本"
echo "==============================================="
echo

# 记录开始时间
START_TIME=$(date +%s)

# 前端清理
echo -e "${YELLOW}=== 前端清理 ===${NC}\n"
clean_dir "frontend/node_modules" "前端依赖包 (node_modules)"
clean_dir "frontend/dist" "前端构建产物 (dist)"
clean_dir "frontend/playwright-report" "Playwright测试报告"
clean_dir "frontend/test-results" "Playwright测试结果"
clean_by_pattern "__pycache__" "Python缓存目录 (__pycache__)"

# 后端清理
echo -e "${YELLOW}=== 后端清理 ===${NC}\n"
clean_dir "backend/htmlcov" "测试覆盖率HTML报告 (htmlcov)"
clean_dir "backend/.pytest_cache" "pytest缓存 (.pytest_cache)"
clean_file "backend/.coverage" "覆盖率数据文件 (.coverage)"

# 系统文件清理
echo -e "${YELLOW}=== 系统文件清理 ===${NC}\n"
clean_dir ".claude-trace" "Claude跟踪日志 (.claude-trace)"

# 文档清理
echo -e "${YELLOW}=== 文档清理 ===${NC}\n"
clean_file "backend/api/v1/api.py.backup" "API文件备份"
clean_file "archive/02_design_docs/Designs/EngineeringImplementationPlan.pdf" "PDF文档"
clean_by_pattern "*.orig" "Git合并冲突备份文件 (*.orig)"
clean_by_pattern "*.rej" "Git合并拒绝文件 (*.rej)"

# 临时文件清理
echo -e "${YELLOW}=== 临时文件清理 ===${NC}\n"
clean_by_pattern "*.log" "日志文件"
clean_by_pattern "*.tmp" "临时文件"
clean_by_pattern "*.bak" "备份文件"
clean_by_pattern "*.swp" "Vim交换文件"

# 计算执行时间
END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))

echo
echo "==============================================="
if [[ "$DRY_RUN" == "true" ]]; then
    echo -e "${YELLOW}预览模式完成！使用不带 --dry-run 参数实际执行清理${NC}"
else
    echo -e "${GREEN}清理完成！${NC}"
fi
echo "执行时间: ${DURATION} 秒"
echo "==============================================="

# 显示项目当前大小
echo
if [[ "$DRY_RUN" == "false" ]]; then
    echo "项目当前大小:"
    du -sh . 2>/dev/null
    echo
    echo "查看清理报告: cat 清理报告_$(date +%Y-%m-%d).md"
fi
