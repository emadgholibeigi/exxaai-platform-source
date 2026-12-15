# EXXA — From AI to X

A bilingual (Persian/English) portfolio and project showcase built with Laravel, PHP, Twig, and a custom WebGL/Three.js front end. The repository contains the application source, static visual assets, content fixtures, database migrations, and selected local tests.

## Included

- Public portfolio pages, project case studies, and a browser-based game catalog.
- Admin application source for managing site content and inquiries. No production account or access data is included.
- Laravel application structure, migrations, frontend assets, and selected tests.

## Website screenshots

The following captures show pages from the live bilingual website. The website address is intentionally not listed here.

### English homepage

![English homepage](screenshots/site/homepage-en.png)

### Persian project page

![Persian EXXA Biz project page](screenshots/site/exxa-biz-fa.png)

## Local development

Requirements: PHP 8.3+, Composer, and the PHP extensions required by Laravel.

```bash
cp .env.example .env
composer install
php artisan key:generate
touch database/database.sqlite
php artisan migrate --seed
php artisan serve
```

The sample environment is for local development only and points to localhost with SQLite. Configure any local credentials only in your ignored `.env` file. Do not copy production credentials or connect this checkout to a production database.

Run the selected local tests with `php artisan test`.

## Excluded from this repository

Production environment files, database snapshots, logs, uploaded user data, deployment and hosting access tools, deployment instructions, generated release archives, dependency directories, and the source Git history.

## Third-party assets

Licensing and attribution notices for included assets are kept alongside the assets in `public/static/`.

## License

No open-source license is granted by this repository. The source package currently identifies itself as proprietary; public visibility does not grant permission to reuse or redistribute it.
