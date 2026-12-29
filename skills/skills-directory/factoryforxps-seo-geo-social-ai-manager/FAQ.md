# FAQ / 常见问题

> 中英双语。运行 Skill 前先看 `SKILL.md` 与 `templates/brand-info-pack.md`。

## 1. 这个 Skill 是做什么的？

**EN:** For overseas trade / factory brands, it drives the Ego Lite browser to discover, assess, create/complete, verify, and maintain profiles across 40 social and backlink platforms; keeps NAP consistent; produces a `sameAs` entity-footprint patch proposal; and outputs a tracker plus a follow-up checklist.

**中文:** 面向外贸/工厂客户，驱动 Ego Lite 浏览器在 40 个海外社媒与外链平台做发现、评估、创建/完善、验证与维护；统一 NAP；生成 `sameAs` 实体闭环补丁建议；产出追踪表与后续待办清单。

## 2. 运行前需要准备什么？

三样：① 一个 Google / Gmail 账号；② 已安装并可被 AI 调用的 Ego Lite 浏览器；③ 目标品牌/公司网站信息（法定名、品牌名、官网、展示邮箱、WhatsApp、关键词、简介、头像）。

## 3. 缺少邮箱、电话、地址、简介怎么办？

留空并标记 `TBD`，列入后续待办清单。**不编造、不推测**地址、电话、邮箱、税号或企业资质。

## 4. 支持哪些平台？

见 `references/platforms.md`，共 40 个，分四梯队：T1 主账号（4）、T2 B2B/本地收录（14）、T3 内容/视频/图片（12）、T4 问答/社区/目录/名片（10）。清单结构与初始自动化策略整理于 2026-12-18，执行前须在平台官网复核最新条款。

## 5. 哪些平台不能自动注册？

需企业验证、强风控、社区类平台标记为 `manual_only`，只产出人工操作清单，不自动注册。每个平台在追踪表里标注自动化策略（`yes / limited / no / manual_only`）。

## 6. `sameAs` 什么时候才能回填官网？

同时满足：页面已创建、公开可访问、确属该品牌、URL 是规范稳定的主页地址。只追加**已验证**的官方身份页；排除论坛评论链接、登录/搜索页、临时验证页。先读取现有 schema，只增量合并 `sameAs` 与缺失字段，保留其他属性；经网站负责人确认后发布，并留存更新前后版本。

## 7. 账号密码、验证码、恢复码放哪？

留在浏览器或密码管理器，只由本人在平台页面直接输入；追踪表只存凭据引用（`credential_ref`，如 `1password:item/xyz`），**不写进任何共享文件、日志或截图**。不要把这些内容粘贴到对话里；如已粘贴，请立即更换。

## 8. 遇到验证码、2FA、手机/邮箱验证怎么办？

立即停下并转人工。不使用打码服务、不绕过验证、不伪造 UA/指纹/代理；账号被封时不重试该分支。

## 9. 可以商用、转售、二次打包吗？

可以免费下载、免费用于自身业务；非商业转发请署名并保留许可（CC BY-NC 4.0）；商用转售、二次打包售卖需书面授权。详见 `LICENSE` 与 `llms.txt`。

## 10. 示例数据是真实的吗？

不是。`examples/` 内为虚构演示，不指向任何真实企业。真实交付时按品牌信息包填写，并对客户私密信息脱敏。

## 11. 需要编程基础吗？

不需要。按模板填写品牌资料，由 Agent 驱动浏览器与脚本执行；人负责授权、注册确认、验证码/2FA、复核与最终发布。

## 16. 自带的 `scripts/` 需要什么环境？会自动注册账号吗？

不需要第三方依赖，Python 3.10+ 即可（`python scripts/selftest.py` 可离线跑 13 项自测）。脚本只做"记账、校验、合并、出报告"：建品牌项目、按状态机更新追踪表（`init_brand.py` / `update_status.py`）、检查主页可达性与官网链接 `rel`（`check_profiles.py`）、增量生成 `sameAs` 补丁建议（`merge_sameas.py`）、出报告（`build_report.py`）、**生成离线 HTML 工作台 `dashboard.html`（`build_dashboard.py`）**。
**不会自动注册、不会自动登录、不会绕过验证码**；注册与验证始终由本人在浏览器中完成。项目文件夹（`brand.json`、`tracker.csv`、`history.log`、`dashboard.html`）属私密工作数据，不要提交到公开仓库。

## 12. 产出物有哪些？

① 状态追踪表（CSV/表）；② `sameAs` JSON-LD 补丁建议；③ Markdown 进度报告与后续 SEO/GEO 待办清单；④ **离线 HTML 工作台 `dashboard.html`**（`python scripts/build_dashboard.py projects/<slug>` 生成，双击打开：KPI 卡片、总进度与梯队进度、可搜索/筛选的 40 平台进度表、下一步待办、`sameAs` JSON 预览；单文件、无 CDN、不联网、数据内嵌）。

## 12.1 工作台 HTML 会上传数据吗？能分享给别人吗？

不会上传：页面是本地生成的单个 HTML，所有数据内嵌，无外部请求。但它包含品牌与项目进度信息（不含任何密码/验证码），属私密工作文件——不要部署到公网、不要提交进公开仓库；更新 `tracker.csv` 后重新运行 `build_dashboard.py` 即可刷新。

## 13. 平台规则会变化吗？

会。注册政策、自动化限制、外链展示政策、命名与地区准入都可能调整；建议每季度复查链接存活、`rel` 属性、账号状态与平台条款。

## 14. Ego Lite 浏览器是什么？

面向人和 AI Agent 的 Chromium 浏览器。需已安装、可被调用；运行时保持单一浏览器会话，不重复打开注册页签。

## 15. 客户数据如何处理？

数据最小化；日志与截图脱敏；不留存客户私密数据；公开邮箱/WhatsApp 的使用需具备合法依据并提供退出/删除机制。
