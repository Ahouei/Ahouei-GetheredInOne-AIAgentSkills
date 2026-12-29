# 演示成品：工业刹车片品牌（虚构）

> 本文件展示跑通 Skill 后**可直接查看的产出结果**。品牌、URL、联系方式均为虚构占位，不指向真实企业；真实交付以浏览器实际返回的 URL 为准。
> 配套过程见 `example-brake-pad-brand.md`。

## 1. 状态追踪表（节选，成品）

| tier | platform | registration_status | profile_url | verification_method | human_approval | sameAs_status | notes |
|---|---|---|---|---|---|---|---|
| 1 | Facebook | PROFILE_COMPLETED | https://www.facebook.com/示例主页 | 公开页面可访问 | approved | eligible | 头像/简介/官网链接已填 |
| 1 | Instagram | PROFILE_COMPLETED | https://www.instagram.com/示例账号 | 公开页面可访问 | approved | eligible | 待发第一条产品帖 |
| 1 | YouTube | CREATED | https://www.youtube.com/@示例频道 | 频道公开可访问 | pending | pending | 待补频道封面与简介 |
| 1 | LinkedIn | MANUAL_REQUIRED | — | 需人工企业验证 | pending | no | 公司主页待人工创建 |
| 2 | Pinterest | PROFILE_COMPLETED | https://www.pinterest.com/示例账号 | 公开页面可访问 | approved | eligible | 效果图画板已建 |
| 2 | Quora | MANUAL_REQUIRED | — | 社区先价值输出 | pending | no | 先回答相关问题，暂不留链 |
| 2 | Crunchbase | SKIPPED | — | — | pending | no | 企业资料待工商信息补充 |
| 3 | Vimeo | PROFILE_COMPLETED | https://vimeo.com/示例账号 | 公开页面可访问 | approved | eligible | 工厂视频已上传 |
| 4 | GitHub | PROFILE_COMPLETED | https://github.com/示例组织 | 公开组织页可访问 | approved | eligible | 组织主页已建 |

> 完整字段见 `templates/profile-tracker.csv`：platform_id、account_type、automation_policy、verification_method、last_checked、error_reason、next_action、credential_ref 等。

## 2. 成品 sameAs 补丁建议（JSON-LD）

> 仅含已创建、公开可访问、确属品牌、URL 稳定的官方身份页。发布前经网站负责人确认；若官网已有 Organization schema，只增量合并 `sameAs`，不覆盖原有标记。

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
    "https://www.linkedin.com/company/示例公司",
    "https://www.pinterest.com/示例账号",
    "https://vimeo.com/示例账号",
    "https://github.com/示例组织"
  ]
}
```

## 3. 成品后续待办清单（交付给客户）

- [ ] 第一梯队 4 个账号补全头像、封面、简介、官网链接。
- [ ] 每个主账号发布第一条内容（产品图 / 工厂视频 / 公司介绍），避免空壳 profile。
- [ ] 完成第二梯队 B2B 与本地目录（Crunchbase、GMB、LinkedIn Company Page 等）。
- [ ] 把已注册且已验证的主页 URL 回填官网 Organization JSON-LD 的 `sameAs` 数组（确认后发布）。
- [ ] 核对所有平台 NAP（名称 / 邮箱 / 电话 / 网址）拼写完全一致。
- [ ] 社区/问答平台先回答相关问题、提供价值，再视情况留官网链接。
- [ ] 补全 LinkedIn 公司页企业验证、YouTube 频道封面与简介。
- [ ] 每季度复查链接存活、`rel` 属性与账号状态。

## 4. 结果质量检查口径

| 维度 | 判断依据 |
|---|---|
| 执行成功 | 平台是否完成创建或提交 |
| 资产有效 | 公开页面是否存在、信息是否正确 |
| SEO/GEO 有效性 | 是否有合理的实体关联、索引或引用价值 |

> 不以注册数量作为唯一 KPI；更有价值的指标是：已验证官方主页数、有效且一致的资料数、已确认官方实体链接数、有价值的目录收录数、持续运营的核心平台数。
