# Jayaram Mittai Backend

Merged from `jayaram_mittai_backend` (public storefront API) and `backend` (admin API).

## Routes

| Area | Route | Data layer |
|---|---|---|
| Catalog | `GET /api/catalog/products`, `GET /api/catalog/products/search` | Supabase JS |
| Orders | `POST /api/orders/create`, `GET /api/orders`, `GET /api/orders/search` | Supabase JS |
| Customer OTP | `POST /api/auth/otp/request`, `POST /api/auth/otp/verify` | Supabase Auth |
| Admin auth | `POST /admin/auth/login`, `/register`, `/refresh`, `/logout` | TypeORM (`users`) |
| Admin products | `POST/GET /admin/products`, `GET/PATCH /admin/products/:id` | TypeORM (`products`) |

## Setup

```bash
npm install
cp .env.example .env   # fill in DATABASE_URL, JWT_*, SUPABASE_URL, SUPABASE_KEY, SUPABASE_SECRET_KEY
npm run seed:admin     # creates the first admin (admin@jayarammittai.com)
npm run start:dev
```

`DB_SYNCHRONIZE` is `false` by default. The admin `Product` entity and the catalog both use the
`products` table, so don't enable auto-sync against the live Supabase database.

---

<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observer](https://observer.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).

## Supabase configuration

Set the following environment variables before running the server so the backend can connect to your Supabase project:

- `SUPABASE_URL` — your Supabase project URL (e.g. https://xyz.supabase.co)
- `SUPABASE_KEY` — the publishable (anon) key; customer requests run under RLS
- `SUPABASE_SECRET_KEY` — the secret (service role) key, used only by admin orders and analytics. It bypasses RLS, so keep it server-side

Example (Windows PowerShell):

```powershell
$env:SUPABASE_URL="https://xyz.supabase.co"
$env:SUPABASE_KEY="publishable-key"
$env:SUPABASE_SECRET_KEY="secret-key"
npm run start:dev
```

Create a table named `orders` in Supabase with columns matching the saved JSON fields (or use a JSONB column for the full payload).

## Telemetry configuration

Observe telemetry is opt-in. Set `OBSERVE_ENABLED=true` and provide
`OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` to send telemetry. Leave it unset
or set it to `false` to disable telemetry and its Nest instrumentation. If
Observe reports HTTP 429, disable it while the account is rate-limited; API
functionality does not depend on telemetry.

## Special Festival / Combos products

Create a festival product with the admin API. Use an admin access token in the
`Authorization` header:

```http
POST /admin/products
Authorization: Bearer <admin-access-token>
Content-Type: application/json
```

```json
{
  "categorySlug": "special-combos",
  "categoryName": "Special Festival",
  "productId": "diwali-gift-pack",
  "name": "Diwali Gift Pack",
  "description": "A festive assortment of sweets and savouries.",
  "price": 799,
  "originalPrice": 999,
  "quantity": 0.5,
  "unitType": "Kg",
  "images": ["https://your-public-image-url.example/diwali-pack.jpg"]
}
```

`originalPrice` is optional and, when provided, must be higher than `price`.
`quantity` is the amount in one sellable item; `stock` is the number of items
available. `unitType` must be `Ltr`, `Kg`, or `Piece`.

Check saved products with `GET /admin/products` (admin token required), or
check what the storefront receives with `GET /api/catalog/products` (public).
To look up a single product, use:

```http
GET /api/catalog/products/search?categorySlug=special-combos&productId=diwali-gift-pack
```

The public catalog returns the sale price as `price`, the crossed-out value as
`original_price`, and the structured amount as `quantity` plus `unit_type`,
along with `description` and `image_url`.
