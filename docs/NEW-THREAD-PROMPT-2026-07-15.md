# 新对话启动提示词

请接手工作区 `D:\codex-project\web11` 中的 Classwell Supply Co. 项目。

开始前必须完整阅读：

1. `docs/HANDOFF-2026-07-15-next.md`
2. `docs/HANDOFF-2026-07-15.md`
3. `docs/design-system.md`
4. `docs/compliance-basis.md`
5. `docs/superpowers/specs/2026-07-15-compliant-python-crawler-design.md`
6. `docs/superpowers/plans/2026-07-15-compliant-python-crawler.md`

先执行事实核验，不要假设上一对话的测试结果仍然有效：

```powershell
Set-Location 'D:\codex-project\web11'
npm install
py -m pip install -r requirements-crawler.txt
npm run verify
npm run test:e2e
py -m pytest tests/crawler -q
git status --short
```

如果基线失败，使用 systematic-debugging 查明根因；不要盲目修改测试。注意仓库尚无首个 commit，所有现有未跟踪文件都可能属于项目，不能清理或重置。

然后从采集计划的 Task 5 继续。必须使用 TDD：先写失败测试、确认失败、最小实现、验证通过；每个任务都要进行规格与代码质量复审。每完成一个任务，报告改动、测试结果和仍存在的生产阻断项。

Task 5 先补齐三个未通过复审的安全门槛：像素级水印/版权覆盖检测；主体不清晰、拼图、尺寸图、包装文字主导图片拒绝；隔离写入失败和 `Path.replace()` 失败的回滚测试。判断不确定时拒绝，不得去水印、裁剪、放大或修改图片。

Task 6 实现受限编排与私有报告，严格保留：

`discover → access-check → fetch → parse → normalize → deduplicate → image-audit → product-audit → candidate export → human review → publish`

必须遵守：robots 与人工访问审批双重门禁；最多 50 域名、5000 产品页、8 个活跃域名、每域名单请求、至少 1 秒间隔；每个新域名重新 access-check；五个既有品类各计入最多 20 个完整候选；不调用 TypeScript publish；不写 `src/data/catalog.ts`；不把真实抓取放入 `verify`。

Task 7 先写 Vitest 失败测试，再为候选 schema 和发布评估加入字段级 provenance 门槛。generated supplier facts、derived SKU/价格/规格、未验证权利、未明确受众、图片不足或价格越界都必须拒绝公开发布。

Task 8 更新 `data/candidates/README.md` 和 `package.json`，加入安全的 `catalog:crawl` CLI 入口，并运行完整验证：

```powershell
py -m pytest tests/crawler -q
npx vitest run tests/catalog-publication.test.ts tests/catalog.test.ts tests/compliance.test.ts
npm run catalog:validate
npm run lint
npm run typecheck
npm run verify
npm run test:e2e
git status --short
```

没有真实授权记录时，公开 100 款演示目录必须保持不变。当前图片素材和目录不能宣称为真实库存或产品实拍；不得绕过访问控制、验证码、robots、速率限制或第三方水印，不得把公开可见当成可商业使用。

未经我明确授权，不要 commit、push、部署、创建 PR、连接付费服务或写入真实外部系统。不要重新初始化项目，不要改回静态导出，不要重新进行视觉确认。

每次阶段汇报使用以下格式：

```text
结果：完成 / 部分完成 / 阻塞

改动：
- 文件与关键行为

验证：
- 命令、退出码、测试数量

生产阻断项：
- 仍缺少的真实资料、权利、人工审查或接口

下一步：
- 仅列一个最高优先级动作
```
