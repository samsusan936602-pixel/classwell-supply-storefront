# Classwell Supply Co. 后续工作交接

交接日期：2026-07-15（本文件已在 Task 5 复审补齐与 Task 6–8 完成后更新）  
工作区：`D:\codex-project\web11`  
分支：`codex/classwell-storefront`  
Git 状态：仓库尚无首个 commit；当前项目文件均可能显示为未跟踪。不要清理、重置或覆盖现有文件。未经用户明确授权不得 commit、push、部署或创建 PR。

## 当前结论

这是一个已经完成主要前端体验的 Next.js 16 App Router 项目。必须保持 Node.js 动态 SSR：`npm run build` 后用 `npm run start` 运行；不得恢复 `output: "export"`、`out/` 静态导出或改写现有架构。

视觉方向已经锁定为 Calm Classroom System：Forest Ink `#18332F`、Paper `#F7F3E8`、Soft Mint `#B8D8C8`、Coral `#F26B4E`、Golden Note `#F2C85B`。不要重新发起视觉确认。

公开目录 `src/data/catalog.ts` 仍是 100 款、300 个变体、5 个品类的演示目录。Unsplash 图片是编辑参考素材，不是真实产品实拍；不得把它们描述成真实库存、授权商品或真实评论。

登录、注册、购物车、结账、订单仍是前端演示；不得收集真实银行卡、创建真实订单或接入付费服务。Commerce 页面继续依赖 `CatalogRepository`、`CartGateway`、`AuthGateway`、`CheckoutGateway`、`ConsentGateway` contracts。

## 已完成工作（Task 1–8 全部完成）

### Task 1–4：采集基础、存储、访问门禁、解析

与前一版交接一致，均已复审通过：

- `requirements-crawler.txt` 锁定 `httpx==0.28.1`、`selectolax==0.4.10`、`Pillow==12.3.0`、`ImageHash==4.3.2`、`pytest==8.3.5`。
- `models.py`：`Provenance`、`RunLimits`（现含 `max_active_domains=8`、`min_images_per_candidate=3`）、`FieldValue`、`ProductObservation`（现含 `image_urls`、`accepted_image_count`）。
- `storage.py`：参数化 SQL、busy timeout、`BEGIN IMMEDIATE`、原子 JSONL 写入；`_json_value` 支持 dict/list 嵌套；新增 `record_result`、`counted_by_category` 支持续跑。
- `access.py`：robots 按路径判断、失败关闭（`ROBOTS_UNKNOWN`）、人工审批门禁（`ACCESS_NOT_APPROVED`）、`Retry-After` 与退避均封顶 30 秒。
- `parser.py`：JSON-LD 优先、静态回退受限、供应商事实全部 `OBSERVED`、仅内部 `candidate_id` 为 `GENERATED`；新增显式图片 URL 提取（`image_urls`，绝不推断媒体）。
- `normalize.py`：完整性检查含价格区间 `$9.99–$79.99`、品类、成人教育受众、`generated-supplier-fact` 拒绝。

### Task 5：图片审计（复审阻断项已补齐）

`scripts/catalog/crawler/images.py` 现包含：

- 原有离线字节审计：6MB 上限、1200px 最短边、2MP、格式验证、URL 可疑 token、SHA-256、感知哈希、私有隔离原子写入。
- 新增像素级保守拒绝：半透明 alpha 覆盖（>0.2% 即 `suspected-watermark-overlay`）；边缘活动铺满全帧（≥75% 网格单元活跃，平铺水印/文字覆盖）；内部贯穿分割线（拼图/尺寸图 → `unclear-single-subject`）；边框带繁忙（非单一主体）。全部失败安全：不确定就拒绝，绝不去水印、裁剪、放大或修改图片。
- `quarantine_image` 支持可注入 `replace_file`；注入式测试证明 replace/写入失败时旧隔离文件不被破坏、无 `.tmp` 残留、临时输入在所有失败路径都被删除。

### Task 6：受限编排与私有报告

- `engine.py`：完整保留 `discover → access-check → fetch → parse → normalize → deduplicate → image-audit → product-audit → candidate export → human review → publish` 边界。每个新域名重新 access-check（默认离线门禁失败关闭）；50 域名 / 5000 页 / 8 活跃域名 / 每域名单请求且 ≥1 秒间隔；identifier 去重；<3 张合格图不计入；五品类各最多 20 个完整候选，缺口如实写入 `shortfalls`；原子写私有 `crawl-report.json` 与 `crawl-observations.jsonl`（追加保留历史）；拒绝向 `src/`、`public/` 写任何产物；不调用 TypeScript publish。
- 续跑：SQLite 持久化每个 URL 的结局；重启后品类计数恢复、已处理 URL 记为 `already-processed` 不再计入。
- `cli.py`：`py -m scripts.catalog.crawler.cli --seeds ... --output ...`。seeds 必须含 `origin`、`accessReviewApproved`、`source`、`evidenceUrl`（可选 `robotsText`、`productUrls`）；未审批 seed 生成私有 `access-not-approved` 观察记录而非抓取；限额请求钳制在策略上限；真实运行使用失败关闭的网络 robots 门禁与礼貌 fetcher（仅抓 seed 显式产品页、异源图片跳过、单请求、Retry-After 封顶）。

### Task 7：TypeScript provenance 发布闸门

- `src/catalog/candidate-schema.ts`：可选 `provenance`（title/sku/price/specifications，`observed|normalized|derived|generated`）。
- `src/catalog/publish-candidates.ts`：`evaluateCandidate` 拒绝任何 generated 必需供应商事实；拒绝 derived SKU/价格/规格；normalized 仅当 `rawFacts` 保留 observed 原值时通过。
- `tests/catalog-publication.test.ts` 新增 9 个 provenance 测试（先红后绿）。

### Task 8：文档与验证

- `package.json`：新增 `"catalog:crawl": "py -m scripts.catalog.crawler.cli"`；`verify` 前置 `test:crawler`（仅本地 fixture，无真实抓取；有测试断言 `catalog:crawl` 不在 `verify` 内）。
- `data/candidates/README.md`：完整记录 TS 管线、Python crawler 工作流、双重门禁、限额、品类配额、图片隔离与 provenance 闸门。
- `tests/crawler/test_environment.py`：命令接线断言更新。

## 最近一次完整验证（2026-07-15）

- `py -m pytest tests/crawler -q` → 67 passed
- `npx vitest run tests/catalog-publication.test.ts tests/catalog.test.ts tests/compliance.test.ts` → 38 passed
- `npm run catalog:validate` → 100 products, 300 variants, 5 categories
- `npm run lint`、`npm run typecheck` → 通过
- `npm run verify` → 通过（含 crawler 测试、构建、SSR 检查 22 entries）
- `npm run test:e2e` → 14 passed

任何后续修改都必须重新运行上述验证后才能声称完成。

## 尚未完成 / 生产阻断项

- 没有任何真实供应商授权记录：所有候选与隔离媒体均为 `unverified`，公开站必须继续使用 100 款演示目录。
- 尚无经人工批准的真实 `crawl-seeds.json`；没有它 `catalog:crawl` 不会抓取任何内容。真实运行属于外部影响操作，需用户明确授权。
- 公开发布仍需：具名人工权利审查（`reviewed.json`）→ `npm run catalog:publish` 评估 → 单独授权的目录替换工作。
- 结账/登录/订单仍是前端演示，无真实支付或外部系统接入。

## 权利与抓取边界

可以维护私有候选采集器，但不能绕过登录、付费墙、验证码、robots、访问控制或速率限制；不能抓取搜索结果页；不能去水印；不能以“公开可见”替代“可商业使用”。未确认权限的产品和图片只能进入私有候选库，不能进入公开构建。

没有真实授权记录时，公开 100 款演示目录必须保持不变。不要编造法定公司资料、发货承诺、退货地址、税费、库存、评论或法律结论。

## 重要文件

- [原始交接](D:\codex-project\web11\docs\HANDOFF-2026-07-15.md)
- [设计系统](D:\codex-project\web11\docs\design-system.md)
- [合规依据](D:\codex-project\web11\docs\compliance-basis.md)
- [采集设计](D:\codex-project\web11\docs\superpowers\specs\2026-07-15-compliant-python-crawler-design.md)
- [采集实施计划](D:\codex-project\web11\docs\superpowers\plans\2026-07-15-compliant-python-crawler.md)
- [私有候选流程](D:\codex-project\web11\data\candidates\README.md)

不要 commit、push、部署、创建 PR、连接付费服务或写入真实外部系统，除非用户在新对话中明确授权。
