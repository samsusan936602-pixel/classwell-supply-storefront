# Classwell 新对话提示词

以下提示词用于全新 Codex 对话。推荐先使用“主提示词”，再按当前目标追加对应的专项提示词。不要把多个专项同时塞进第一次执行；先建立基线，再逐阶段推进。

## 1. 主提示词（推荐直接复制）

```text
请接手工作区 D:\codex-project\web11 中的 Classwell Supply Co. 项目。

开始前必须完整阅读：
1. docs/HANDOFF-2026-07-15.md
2. docs/design-system.md
3. docs/compliance-basis.md
4. docs/superpowers/plans/2026-07-15-classwell-next-phase.md

仓库事实：
- 当前分支是 codex/classwell-storefront。
- 这是已经完成主要前端体验的 Next.js 16 App Router 项目，不要重新初始化、重写或替换项目。
- 架构必须保持为由 Node.js 服务器运行的动态 SSR：npm run build + npm run start；不得改回 output: "export"，不得恢复 out/ 静态构建。
- 视觉方向已经锁定为 Calm Classroom System，不要重新发起视觉确认。保持 Forest Ink #18332F、Paper #F7F3E8、Soft Mint #B8D8C8、Coral #F26B4E、Golden Note #F2C85B。
- 当前 100 款商品、300 个变体和 Unsplash 图片是演示目录/编辑参考素材，不得宣称为真实库存或产品实拍。
- 当前登录、注册、购物车、结账和订单是前端演示；不收集真实银行卡、不创建真实订单。
- Commerce 页面必须继续依赖 CatalogRepository、CartGateway、AuthGateway、CheckoutGateway、ConsentGateway 等 contracts，不能把具体平台逻辑散落进页面。
- 不得绕过访问控制、验证码、robots、速率限制，不得去除第三方水印或伪造商业授权。未确认权利的记录只能进入私有候选库，不能进入公开构建。
- 不要编造公司法定资料、发货承诺、退货地址、税费、库存、评论或法律结论。

第一步只做事实核验：
Set-Location 'D:\codex-project\web11'
npm install
npm run verify
npm run test:e2e
git status --short

如果基线失败，使用 systematic-debugging 查明根因并恢复基线；不要盲目改测试。基线通过后，按 docs/superpowers/plans/2026-07-15-classwell-next-phase.md 从 Task 1 开始执行。每项功能使用 TDD：先写失败测试、确认失败、最小实现、验证通过。每完成一个任务汇报改动、测试结果和仍存在的生产阻断项。

未经我明确授权，不要 commit、push、部署、创建 PR、连接付费服务或写入真实外部系统。保护现有用户文件和未提交修改。
```

## 2. 专项提示词：继续真实商品导入管线

```text
在完成主提示词的基线核验后，执行 docs/superpowers/plans/2026-07-15-classwell-next-phase.md 的 Task 3。

目标是把现有 scripts/catalog 管线升级为 typed、可审计、失败安全的候选发布流程，而不是马上替换公开目录。必须保留 discover → access-check → fetch → parse → normalize → deduplicate → image-audit → product-audit → candidate export → human review → publish 的边界。

请先写失败测试，再实现 Zod candidate schema、rights evidence、publication report 和原子写入。任何抓取失败、robots 禁止、权限不清、媒体权利未验证、受众不明确、图片不足或价格越界的记录都必须拒绝公开发布。不要以“公开可见”替代“可商业使用”。

完成后运行相关 Vitest、catalog:validate、typecheck、lint 和完整 npm run verify，并给我候选记录数、接受数、拒绝数及拒绝原因摘要。没有真实授权记录时，公开 100 款演示目录应保持不变。
```

## 3. 专项提示词：接真实 Shopify 或自建 Commerce API

```text
在完成主提示词的基线核验后，先阅读现有 src/commerce/types.ts 与 local adapters。不要直接改页面去调用 Shopify 或后端。

我的目标是保持现有 UI 和 Node.js SSR，通过 adapter factory 增加一个可切换的真实 commerce implementation。开始实现前，先向我确认或从我提供的官方 API/OpenAPI/Shopify Storefront schema 中核对：认证方式、catalog、cart、auth、checkout、inventory、tax、shipping、error、idempotency 和 cache contract。若缺少会改变实现的 contract，停止并明确列出所需输入，不要猜 endpoint。

遵循 docs/superpowers/plans/2026-07-15-classwell-next-phase.md 的 Task 5：先记录真实 contract，再使用 writing-plans 单独生成完整的 commerce integration implementation plan。未完成 contract 审核前不要写 adapter。后续实现中所有远端响应必须先经过 Zod 校验；server secret 不得进入 NEXT_PUBLIC_* 或 client bundle。local 模式必须继续通过现有 E2E。真实支付启用前，结账仍保持 demo，不收集卡号。
```

## 4. 专项提示词：Node SSR 部署与上线门禁

```text
在完成主提示词的基线核验后，执行 docs/superpowers/plans/2026-07-15-classwell-next-phase.md 的 Task 4、Task 7 和 Task 8。

目标是让项目以 Node.js SSR 形式可重复部署，而不是静态导出。先增加不泄露敏感信息的 /api/readiness，再为选定的 Node 容器/VM 环境启用 output: "standalone"、多阶段 Dockerfile、安全响应头、运行手册和 CI。output: "standalone" 是 Node 服务包，不是 output: "export"。

不要把 .env 或公司私密资料打进镜像。/api/health 只负责 liveness；/api/readiness 在法定资料、运营配置或目录权利未完成时必须返回非 ready。完成后在真实 next start 或容器上运行 npm run verify、npm run test:e2e、健康检查、readiness 检查、响应式/无障碍验证，并报告构建 ID 与仍存在的上线阻断项。
```

## 5. 专项提示词：填入真实公司与政策资料

```text
在完成主提示词的基线核验后，执行 docs/superpowers/plans/2026-07-15-classwell-next-phase.md 的 Task 6。

先从我提供的资料中建立一个明确的事实清单：公司法定名称、Colorado 地址、支持邮箱、支持电话、履约地、服务州、处理时效、配送方式、退货窗口、退货地址、退款时效、保修范围、隐私请求渠道和邮件服务商。缺失项必须列为 blocker，不能编造。

政策页面必须统一读取同一配置来源。不要硬编码 Colorado Retail Delivery Fee；税费和政府费用继续保留给地址感知后端。完成后运行 production launch gate、占位符扫描、政策一致性测试、axe 和完整 E2E。最终明确区分“工程校验通过”和“已由法律专业人士审核”。
```

## 6. 新窗口验收输出格式

要求新窗口每个阶段用以下结构汇报：

```text
结果：完成 / 部分完成 / 阻塞

改动：
- 具体文件与行为

验证：
- 命令
- 退出码
- 关键数量或测试数

生产阻断项：
- 仍缺少的真实资料、权利、接口或人工审核

下一步：
- 只列一个最优先动作
```
