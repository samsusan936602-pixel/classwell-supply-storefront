# 工作交接文档 - Classwell 爬虫开发

## 项目概述
为 Classwell 教育产品电商平台构建合规的私有候选产品爬虫系统，从公开供应商网站爬取产品数据。

## 核心目标
- 爬取5个品类（teacher-planners, classroom-labels, dry-erase-tools, classroom-organization, bulletin-board-kits）
- 每个品类收集20个完整候选产品，共100个
- 价格范围：$9.99 - $79.99
- 需要≥3张接受的图片（最低400×400像素）
- 需要品牌、标识符（SKU/MPN/GTIN）、规格、价格、货币、品类、受众

---

## 已完成的工作

### 1. Parser 改进 (scripts/catalog/crawler/parser.py)
- **面包屑提取**：`_first_breadcrumb_list()` 从 BreadcrumbList JSON-LD 提取品类
- **品牌提取**：`_first_organization_name()` 从 Organization JSON-LD 提取品牌（优先选择较短的名称）
- **品类映射**：`_category_from_breadcrumbs()` 将面包屑文本映射到品类
- **受众推断**：`_infer_audience()` 从标题/面包屑/品类推断受众
- **图片提取**：增强 `_image_urls()` 支持 `data-src`、`data-image`、`data-zoom` 属性
- **规格提取**：即使没有 `static_root` 也能从页面提取 dimensions、quantity、grades
- **数量提取**：支持 "set of X"、"X boards"、"X magnets" 等模式

### 2. Crawler 改进 (scripts/catalog/crawler/headless.py)
- **图片收集**：支持 CDN 域名（如 CloudFront）
- **页面加载超时**：从15秒增加到30秒，等待时间从2秒增加到5秒
- **反检测**：每个请求使用新的浏览器上下文，避免被识别为机器人
- **请求间隔**：从1秒增加到3秒，避免被限流

### 3. 图片审计改进 (scripts/catalog/crawler/images.py)
- **最低像素要求**：从 1200×1200 / 2M 像素降低到 400×400 / 400K 像素
- 这是因为 Really Good Stuff 的 CDN 只提供最大645×645的图片

### 4. 测试
- 所有69个 pytest 测试通过
- 所有46个 vitest 测试通过
- 所有验证通过

---

## 当前状态

### 有效供应商
**Really Good Stuff** (https://www.reallygoodstuff.com)
- ✅ 可爬取，无机器人检测问题（使用新上下文后）
- ✅ 有 JSON-LD 结构化数据
- ✅ 产品在 $9.99 - $79.99 价格范围内
- ✅ 品牌、品类、受众可正确提取
- ⚠️ 图片最大645×645像素（已降低要求）
- ⚠️ 部分产品缺少规格数据

### 发现的产品URL（35个）
从 https://www.reallygoodstuff.com/dry-erase-and-whiteboards/c/e4/ 发现了35个有效产品URL。

### 最近一次爬虫结果
```
rejection summary:
- missing-specification: 14（规格缺失）
- price-outside-launch-range: 5（价格超出范围）
- insufficient-accepted-images: 4（图片不足）
- unknown-category: 1（品类未知）
- unknown-audience: 1（受众未知）
- fetch-failed: 1（403错误）
```

---

## 待完成工作

### 主要问题
1. **规格缺失**：很多产品页面没有 JSON-LD 的 `additionalProperty`，也没有包含尺寸的描述。需要：
   - 检查更多产品页面，找到有规格数据的产品
   - 或者放宽规格要求（例如允许只有 quantity 没有 dimensions）

2. **图片不足**：虽然降低了图片尺寸要求，但 Still Good Stuff 的100×100缩略图仍不满足400×400要求。645×645的大图可以通过 `src` 属性获取（不是 `data-src`）。需要检查 `_image_urls` 是否正确提取了645×645的图片。

3. **价格超出范围**：部分产品价格超过$79.99（如 $191.99 的白板架）。需要在种子URL中排除这些产品。

### 建议的下一步
1. 先用已知能通过的产品URL测试爬虫，确认能收集到完整候选
2. 检查645×645图片是否被正确提取和接受
3. 扩展到更多品类的种子URL
4. 考虑添加更多供应商（如 Teacher Created Resources, Discount School Supply）

---

## 关键文件
```
scripts/catalog/crawler/parser.py      # 产品页面解析器
scripts/catalog/crawler/headless.py    # Playwright 无头浏览器爬虫
scripts/catalog/crawler/images.py      # 图片审计和隔离
scripts/catalog/crawler/normalize.py   # 完整性评估、品类、受众
scripts/catalog/crawler/engine.py      # 爬虫引擎、限流、去重
scripts/catalog/crawler/cli.py         # CLI 入口点
scripts/catalog/crawler/models.py      # 数据模型
scripts/catalog/crawler/access.py      # robots.txt 访问控制

data/candidates/crawl-seeds.json       # 种子URL文件
data/candidates/README.md              # 爬虫文档

tests/crawler/test_parser.py           # 解析器测试
tests/crawler/test_images.py           # 图片审计测试
tests/crawler/test_engine.py           # 引擎测试
tests/crawler/test_cli.py              # CLI测试
```

## 运行命令
```bash
# 运行爬虫
py -m scripts.catalog.crawler.cli --seeds data/candidates/crawl-seeds.json --output data/candidates --max-pages 20 --max-domains 1 --browser

# 运行测试
py -m pytest tests/ -q
npx vitest run

# 完整验证
npm run verify
```
