# 示例：工业刹车片品牌的社媒矩阵 + SEO/GEO 落地（演示用）

> 这是一个**虚构演示**，用来展示跑通本 Skill 后会产出什么。真实客户信息按 `templates/brand-info-pack.md` 填写，缺项留空。
> 品牌名为示例占位，不指向任何真实企业。

## 1. 品牌信息包（示例填充）

| 字段 | 示例内容 |
|---|---|
| 法定公司名称 legal_name | Example Friction Materials Ltd. |
| 品牌名称（英文） | SAITE Brake Pads |
| 品牌名称（中文） | 赛特刹车片 |
| 官网 URL | https://www.example-brake.com |
| 展示邮箱 | sales@example-brake.com |
| WhatsApp | +86 138 0000 0000 |
| 国家 / 时区 | 中国 / UTC+8 |
| 英文 bio | Manufacturer of brake pads and brake linings for commercial vehicles and trailers. OEM-quality friction materials, exported to Europe and worldwide. |
| 核心关键词 | brake pads, brake linings, commercial vehicle brakes, friction material, OEM brake manufacturer |
| 主营品类 | 盘式刹车片、鼓式衬片、商用车/挂车制动摩擦材料 |
| 目标地区 | 欧洲、南美、中东商用车售后市场 |

> 真实交付时：Logo、头像、产品目录、已有主页 URL 补齐到素材资产区。

## 2. 第一梯队注册计划（示例）

| 平台 | 主页链接回填 | 简介要点 | 自动化策略 | 状态 |
|---|---|---|---|---|
| Facebook | 官网首页 + 产品分类 | 制造商定位、关键词、WhatsApp | limited | 待注册 |
| Instagram | 官网产品页 | 产品/装车图、关键词 | limited | 待注册 |
| YouTube | 官网频道占位 | 工厂/产品视频、频道链接 | limited | 待注册 |
| LinkedIn | 公司主页 | B2B 制造商、产品线、官网 | manual_only | 待人工确认 |

第二梯队优先：Pinterest（效果图）、X、TikTok、Quora、Crunchbase、Google Business Profile、LinkedIn Company Page。

## 3. 注册追踪表（示例行，节选）

| tier | platform | registration_status | profile_url | verification_method | human_approval | notes |
|---|---|---|---|---|---|---|
| 1 | Facebook | PROFILE_COMPLETED | https://www.facebook.com/示例主页 | 公开页面可访问 | approved | 头像/简介/官网链接已填 |
| 1 | Instagram | PROFILE_COMPLETED | https://www.instagram.com/示例账号 | 公开页面可访问 | approved | 待发第一条产品帖 |
| 1 | YouTube | CREATED | https://www.youtube.com/@示例频道 | 频道公开可访问 | pending | 待补频道封面与简介 |
| 1 | LinkedIn | MANUAL_REQUIRED | — | 需人工企业验证 | pending | 公司主页待人工创建 |
| 2 | Crunchbase | SKIPPED | — | — | pending | 企业资料待工商信息补充 |

## 4. 产出的 sameAs 补丁建议（示例）

```json
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "SAITE Brake Pads",
  "url": "https://www.example-brake.com",
  "email": "sales@example-brake.com",
  "telephone": "+86 138 0000 0000",
  "description": "Manufacturer of brake pads and brake linings for commercial vehicles and trailers.",
  "sameAs": [
    "https://www.facebook.com/示例主页",
    "https://www.instagram.com/示例账号",
    "https://www.youtube.com/@示例频道",
    "https://www.linkedin.com/company/示例公司"
  ]
}
```

> 规则：只填真实、公开、已验证的官方主页 URL；回填后逐个点开验证；官网已有 Organization schema 时只增量合并 `sameAs`；补丁经负责人确认后发布。

## 5. 给客户的后续待办提醒（示例清单）

- [ ] 第一梯队 4 个账号补全头像、封面、简介、官网链接。
- [ ] 每个主账号发布第一条内容（产品图 / 工厂视频 / 公司介绍），避免空壳 profile。
- [ ] 完成第二梯队 B2B 与本地目录（Crunchbase、GMB、LinkedIn Company Page 等）。
- [ ] 把已注册且已验证的主页 URL 回填官网 Organization JSON-LD 的 `sameAs` 数组（确认后发布）。
- [ ] 核对所有平台 NAP（名称/邮箱/电话/网址）拼写完全一致。
- [ ] 社区/问答平台先回答相关问题、提供价值，再视情况留官网链接。
- [ ] 每季度复查链接存活、`rel` 属性与账号状态。

## 6. 这个示例演示了什么

- **规则骨架**：前置条件、NAP 一致性、分层注册、资格评估、合规边界（见 `../SKILL.md`）。
- **一个示例**：从品牌包 → 资格/注册计划 → 追踪表 → sameAs 补丁 → 待办清单的完整链路。
- **客户提醒**：Skill 不替客户做完所有 GEO/SEO，而是产出清单并提醒客户补齐剩余注册与内容。
