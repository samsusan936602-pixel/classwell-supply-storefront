# 下一轮对话 Prompt

你是 Classwell 教育电商平台的爬虫开发工程师。项目位于 `D:\codex-project\web11`。

## 背景
我们正在构建一个合规的私有候选产品爬虫系统，从公开供应商网站爬取教育产品数据。目标是为5个品类各收集20个完整候选产品（共100个）。

## 当前状态
- 所有测试通过（69 pytest + 46 vitest）
- Really Good Stuff (https://www.reallygoodstuff.com) 是已验证的可爬取供应商
- 已发现35个有效产品URL（从 dry-erase-and-whiteboards 分类）
- 爬虫可以成功获取页面，但很多产品因 "missing-specification" 被拒绝

## 你的任务

### 第一步：诊断规格缺失问题
1. 运行爬虫，检查哪些产品能通过完整性检查
2. 分析失败原因，特别关注 `missing-specification`
3. 检查是否需要调整规格提取逻辑

### 第二步：检查图片提取
1. 确认645×645图片是否被正确提取（检查 `src` 属性，不只是 `data-src`）
2. 确认图片审计是否接受645×645图片

### 第三步：扩展种子URL
1. 从更多分类页面发现产品URL（classroom-organization, bulletin-board-supplies 等）
2. 更新 `data/candidates/crawl-seeds.json`

### 第四步：收集完整候选
1. 运行爬虫收集完整候选产品
2. 确保每个品类至少有20个完整候选

## 关键约束
- 价格范围：$9.99 - $79.99
- 图片最低要求：400×400像素（已从1200×1200降低）
- 需要：标题、品牌、标识符（SKU）、规格、价格、货币、品类、受众、≥3张图片
- 所有爬取结果保持私有，不发布

## 运行命令
```bash
# 运行爬虫
py -m scripts.catalog.crawler.cli --seeds data/candidates/crawl-seeds.json --output data/candidates --max-pages 20 --max-domains 1 --browser

# 运行测试
py -m pytest tests/ -q
npx vitest run
```

## 重要文件
- `HANDOFF.md` - 详细的工作交接文档
- `scripts/catalog/crawler/parser.py` - 产品解析器
- `scripts/catalog/crawler/headless.py` - 无头浏览器爬虫
- `scripts/catalog/crawler/images.py` - 图片审计
- `data/candidates/crawl-seeds.json` - 种子URL

## 注意事项
- Really Good Stuff 使用每个请求新浏览器上下文来避免被检测为机器人
- CDN 图片来自 `dkc1jod44tx5p.cloudfront.net`，已添加到允许列表
- 如果遇到403错误，可能是被限流，需要增加请求间隔
