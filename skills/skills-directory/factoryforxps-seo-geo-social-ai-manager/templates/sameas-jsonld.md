# sameAs JSON-LD 模板（补丁建议）

> 把**已注册且已验证**的公开官方主页 URL 填进 `sameAs` 数组，作为官网结构化数据的**补丁建议**。
> 本 Skill 只生成补丁与合并方案，不自动覆盖官网现有 schema；经网站负责人确认后再发布。
> 未注册的平台不要填占位链接；官网字段按实际品牌信息填写。

```json
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "品牌名称",
  "url": "https://www.example.com",
  "email": "public@example.com",
  "telephone": "+00 000 0000 000",
  "description": "品牌简介，自然包含核心关键词。",
  "logo": "https://www.example.com/logo.png",
  "sameAs": [
    "https://www.facebook.com/你的主页",
    "https://www.instagram.com/你的主页",
    "https://www.youtube.com/@你的频道",
    "https://www.linkedin.com/company/你的公司页",
    "https://x.com/你的账号",
    "https://www.pinterest.com/你的账号",
    "https://www.crunchbase.com/organization/你的公司",
    "https://github.com/你的组织",
    "https://your-blog.example.com"
  ]
}
```

## 填写规则

1. 只填真实、公开、可访问、稳定的官方实体主页 URL；回填后逐个点开验证。
2. 排除：论坛评论链接、登录页/搜索页、临时验证页、个人主页误填为品牌页。
3. 名称、邮箱、电话、域名与各 profile 保持完全一致（NAP 一致性）。
4. 每新增一个已验证平台账号，再把 URL 追加进 `sameAs` 并重新验证。
5. 若官网已有 Organization schema：先读取现有结构化数据，只增量合并 `sameAs` 与缺失字段，保留其他属性与原标记；校验 JSON-LD 语法；留存更新前后版本。
