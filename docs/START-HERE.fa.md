# راهنمای سریع مجموعهٔ Skillهای آهو

[صفحهٔ اصلی](../README.md) · [کاتالوگ تعاملی آفلاین](skill-browser.html) · [راهنمای انگلیسی](START-HERE.md)

این مجموعه شامل ۹۴۰ Skill است، اما لازم نیست همه را یکجا نصب کنی. Skillهای موردنیاز پروژه را انتخاب کن؛ مثلاً ۱۰ Skill برای Cloudflare یا AWS و Kubernetes، یا مجموعه‌ای برای تست مرورگر و طراحی UI.

## انتخاب

۱. فایل HTML کاتالوگ را دانلود و محلی باز کن. می‌توانی جست‌وجو، فیلتر دسته‌بندی و انتخاب چند Skill انجام دهی. لینک‌های منبع در فایل به شاخهٔ main اشاره دارند.
۲. یا از خط فرمان در همان ریپو استفاده کن:

```bash
python3 scripts/skill_catalog.py search "kubernetes" --kind curated
python3 scripts/skill_catalog.py profiles
bash scripts/install.sh --profile aws-devops --dry-run
```

## نصب در همان پروژه

Claude Code:

```bash
bash scripts/install.sh --dest /path/to/project/.claude/skills --profile web-design
```

Codex:

```bash
bash scripts/install.sh --dest /path/to/project/.agents/skills --profile qa-ci
```

مسیر نمونه را با پروژهٔ خودت جایگزین کن. Skillهای موجود بدون `--force` جایگزین نمی‌شوند. `--dry-run` فقط پیش‌نمایش است. بهتر است ابتدا در پروژهٔ آزمایشی تست کنی و همهٔ ۹۴۰ مورد را سراسری نصب نکنی.

**امنیت:** Skill ممکن است اسکریپت یا دستور کار با API داشته باشد؛ دسترسی حساب، رمز، مجوز تولید و تغییرات واقعی را جداگانه بررسی کن. وجود فایل لایسنس یا نمرهٔ امنیتی به معنای تأیید کامل و قطعی نیست. [منابع و مجوزها](../NOTICE.md) را بخوان.

**نگهداری:** هر تغییر در Skill باید با اطلاعات منبع و لایسنس، tags و کاتالوگ به‌روزشده وارد PR شود. [راهنمای نگهداری](MAINTENANCE.md).
