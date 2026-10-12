# PCI 外部扫描反复失败：根因与修复汇总

**适用扫描目标：** `scan.adronlaveno.com`  
**扫描报告日期：** 2026-08-27  
**扫描机构：** SAINT ASV  
**文档目的：** 说明反复无法通过 PCI 外部扫描的真实原因、已完成的修复以及重新扫描前后的处理原则。

## 结论摘要

扫描一直未通过，并非 Cloudflare 邮件路由、AI 爬虫开关或网站无法访问造成。报告中的 47 条失败实际归并为 3 个根因：

1. 扫描目标的 Web 服务使用 `nginx 1.24.0`，被 ASV 按版本识别为多个已知 CVE 的受影响版本。
2. 同一公网 IP 的 SSH 22 对互联网开放，运行 `OpenSSH 8.0`，被 ASV 识别为多个 OpenSSH CVE 的受影响版本。
3. 扫描器把 Next.js 的通用 404 响应误判为旧 MyBB PHP 程序，触发一条 MyBB XSS 规则。

**报告中的 47 条失败不是 47 个独立问题。** CSV 和 PDF 均表明它们归并为 3 个唯一失败类别：32 条 Nginx 版本命中、14 条 OpenSSH 版本命中、1 条 MyBB 规则命中。

## 一、为什么此前的处理没有让扫描通过

### 1. 扫描的是直连源站，不是 Cloudflare 代理

`scan.adronlaveno.com` 被专门配置为 DNS only（灰云），直接解析到阿里云服务器。这能让审核平台仅填写域名后扫描源站，但也意味着扫描器可以发现该源站所有公开服务，包括 HTTP、HTTPS 和 SSH。

因此，关闭 Cloudflare WAF、AI Bot 保护、浏览器检查等设置，只能避免 Cloudflare 阻断扫描请求；它们不能修复源站上的 Nginx 或 OpenSSH 版本漏洞。

### 2. 旧 Nginx 版本一次产生大量重复失败

扫描时服务响应头为 `nginx/1.24.0`。SAINT 对 80 和 443 分别记录相同的版本漏洞，因此同一批 Nginx CVE 在两个端口重复出现，合计 32 条失败。

这些失败包含报告中列出的高危和中危 Nginx CVE，例如 CVE-2026-60005、CVE-2026-42533、CVE-2026-42945、CVE-2026-27654、CVE-2026-32647 等。根因是公开服务版本过旧，不是页面代码或 Cloudflare 配置。

### 3. 公开 SSH 22 让扫描器发现旧 OpenSSH

扫描时 SSH 22 对全网可连接，服务版本为 `OpenSSH 8.0`。这让 ASV 在同一个端口记录 14 条 OpenSSH 版本相关失败，包括 CVE-2023-38408、CVE-2021-41617、CVE-2023-51767 等。

即使网站只提供 Web 服务，只要公网 SSH 可连接，PCI 外部扫描仍会将其纳入目标主机的暴露面。这也是“远程访问软件”和“不安全服务/过时协议”提示的来源。

### 3.1 TLS 版本过低不是本次失败原因

修复后的公网强制握手测试显示，`scan.adronlaveno.com` 与主站均拒绝 TLS 1.0 和 TLS 1.1，并在 TLS 1.2、TLS 1.3 下返回 HTTP 200。源站 Nginx 配置也仅启用 `TLSv1.2 TLSv1.3`。

因此，任何“TLS 版本过低”的说法不符合本次报告和当前验证结果。报告中的“不安全服务/过时协议”应归因于当时公开的 SSH/OpenSSH 8.0，而不是网站 HTTPS 的 TLS 版本。

### 4. MyBB 不是实际安装的软件

报告中的 MyBB XSS 规则涉及 `/member.php`、`/newreply.php` 和 `/editpost.php`。实测这些路径不是 MyBB，也没有 MyBB 特征；它们由 Next.js 返回通用 404 页面。通用 404 内容回显请求路径，触发了旧规则的启发式匹配，因此属于误报。

### 5. 邮件 MX、外域图片与旧 Stripe 脚本不是 47 条失败的根因

报告还列出 Cloudflare 邮件路由 MX、外域图片/CDN 和旧 Stripe 脚本。这些项目属于扫描范围提示、外部组件提示或低风险通过项，不是报告的 47 条失败根因：

- `route1/2/3.mx.cloudflare.net` 是 Cloudflare 入站邮件路由，不能删除，否则会中断 `support@` 收件转发。
- Unsplash、CloudFront、Simple Icons 等外域资源造成“范围外链接”或 SRI 提示，需要后续治理或在审核范围中说明，但本次为通过状态。
- 旧 Stripe 脚本来自修复前的嵌入式 Stripe 结账；该付款框和会话入口已下线，重新扫描后不应继续出现。

## 二、已完成修复

| 根因 | 已采取措施 | 最新验证 |
|---|---|---|
| Nginx 1.24.0 版本漏洞 | 升级到官方稳定版 `nginx 1.30.4` | `scan.adronlaveno.com` 公开响应头显示 `nginx/1.30.4`；健康检查 HTTP 200 |
| 公网 OpenSSH 8.0 | 移除面向全网的 SSH 放行；服务器防火墙和阿里云安全组仅允许 Workbench 官方网段访问 22 | 公网 TCP 22 显示 `filtered`；80 为 301；443 为 200 |
| MyBB 误报 | 对三个历史 PHP 探测路径在 Nginx 层明确返回 410 | `/member.php`、`/newreply.php`、`/editpost.php` 均为 HTTP 410 |
| 旧 Stripe 付款脚本 | 下线 Stripe 嵌入式付款框及创建 Checkout Session 的入口 | `/api/checkout/session` 返回 503，不再创建 Stripe 会话 |

## 三、当前公开暴露面

重新扫描前，已按以下方式验证：

| 端口 | 预期行为 | 已验证结果 |
|---|---|---|
| 22/TCP | 不对公众开放；仅 Alibaba Cloud Workbench 允许网段可访问 | 公网 `filtered` |
| 80/TCP | 仅用于跳转到 HTTPS | HTTP 301 |
| 443/TCP | 网站与扫描入口 | HTTPS 200，证书校验通过 |
| 3000/TCP | Next.js 内部应用端口 | 不对公网开放 |
| 3389/TCP | 不使用 RDP | 已删除/过滤 |

Alibaba Cloud Workbench 的 SSH 允许来源为：`47.96.60.0/24`、`118.31.243.0/24`、`8.139.112.0/24`、`8.139.99.192/26`，以及私网连接使用的 `100.104.0.0/16`。这些范围同时应保留在服务器防火墙和阿里云安全组中。

## 四、重新扫描时应如何处理范围

1. 扫描目标只填写 `scan.adronlaveno.com`。
2. 扫描范围仅包含该主机公开的 Web 服务：80 和 443。
3. `adronlaveno.com`、`www.adronlaveno.com` 和三个 `route*.mx.cloudflare.net` 邮件路由主机应按实际职责标记为不在该扫描目标范围内。
4. 不应通过删除 Cloudflare MX、临时隐藏源站或提交虚假扫描范围来规避结果。
5. 重新扫描应在本次修复完成后发起；旧报告生成于修复前，不能代表当前状态。

## 五、仍需在重新扫描后确认的项目

重新扫描完成前，不能声明 PCI 外部扫描已经通过。应确认：

1. Nginx 1.30.4 已不再触发旧版本 CVE。
2. 22/TCP 不再被 ASV 发现为开放 SSH 服务。
3. MyBB 规则不再出现；如仍出现，可使用三条 410 响应作为误报证据提交争议。
4. 旧 Stripe 脚本不再出现在付款页脚本清单中。

## 六、后续上线 ZenPayments 前的合规要求

ZenPayments 尚未启用可用的生产收款终端；在其状态从 `Inactive` 变为 `Live` 或 `Approved` 前，不应启用真实付款。

上线嵌入式 ZenPayments Hosted Form 前应完成：

1. 服务端保存 Access Token，绝不发送到浏览器或提交到代码仓库。
2. 付款页配置严格 Content Security Policy，仅允许站点自身和 ZenPayments 必需的脚本/框架来源。
3. 建立付款页脚本清单和变更控制；任何新增第三方脚本都需要审核。
4. 服务端验证支付结果或官方回调，不能仅依据浏览器跳转页将订单标记为已付款。
5. 继续使用地址感知的税务计算服务；ZenPayments Hosted Form 接收已计算金额/费用，不自动计算美国销售税。

## 七、证据来源

- `ScanReport.pdf`：SAINT ASV 报告，扫描完成日期 2026-08-27。
- `ScanDetails.csv`：342 条明细，47 条失败归并为 Nginx、OpenSSH、MyBB 三类。
- 修复后的公网验证：Nginx 响应头、HTTPS 健康检查、80/443/22 端口连通性测试，以及三个 MyBB 路径的 HTTP 410 响应。

## 最终判断

此前持续失败的直接原因，是**扫描目标暴露了长期未升级的 Nginx 与公开 OpenSSH 服务**，而不是 Cloudflare 邮件 MX、AI 爬虫或网站部署版本本身。当前已完成针对这三个失败类别的修复；下一步只有重新运行 ASV 扫描并审查新 CSV/PDF，才能确认最终合规结果。
