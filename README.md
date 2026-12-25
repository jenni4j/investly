<a id="readme-top"></a>

<!-- PROJECT SHIELDS -->
[![Issues][issues-shield]][issues-url]
[![LinkedIn][linkedin-shield]][linkedin-url]

<!-- PROJECT LOGO -->
<br />
<div align="center">
  <h3 align="center">Investly</h3>
  <p align="center">
    Your stock watchlist, with email alerts in plain English
    <br />
    <br />
    <a href="https://investly.dev">View Live</a>
    &middot;
    <a href="https://github.com/jenni4j/investly/issues/new?labels=bug">Report Bug</a>
    &middot;
    <a href="https://github.com/jenni4j/investly/issues/new?labels=enhancement">Request Feature</a>
  </p>
</div>

---

<!-- TABLE OF CONTENTS -->
<details>
  <summary>Table of Contents</summary>
  <ol>
    <li><a href="#about-the-project">About The Project</a>
      <ul>
        <li><a href="#built-with">Built With</a></li>
      </ul>
    </li>
    <li><a href="#getting-started">Getting Started</a>
      <ul>
        <li><a href="#prerequisites">Prerequisites</a></li>
        <li><a href="#installation">Installation</a></li>
      </ul>
    </li>
    <li><a href="#usage">Usage</a></li>
    <li><a href="#roadmap">Roadmap</a></li>
    <li><a href="#acknowledgments">Acknowledgments</a></li>
  </ol>
</details>

---

<!-- ABOUT THE PROJECT -->
## About The Project

<img width="1392" height="761" alt="Investly screenshot" src="https://github.com/user-attachments/assets/6d97f616-2830-4215-8ca1-a72da70abbbb" />

Investly is a simple stock watchlist that emails you when something you care about happens. You describe it in your own words, such as *"email me when this stock stops dropping at least two days in a row"*, and the app does the rest.

Key features:
* **Watchlist**: see each stock's price, today's change and how it has moved since you added it, with room for notes
* **Email alerts in plain English**: Claude turns your sentence into a rule, the app reads it back for you to confirm, and ordinary code checks it after each market close
* **Charts**: price history from 1 day to 5 years, company background and recent news
* **Benji**: an assistant powered by Claude that answers questions about your stocks

Portfolios, the home dashboard and the industry breakdown are still in the code but hidden. See [Bringing hidden pages back](#bringing-hidden-pages-back).

New user? Read the [one-page guide](docs/guide-for-mom.md).

<p align="right">(<a href="#readme-top">back to top</a>)</p>

### Built With

[![React][React-shield]][React-url]
[![TypeScript][TypeScript-shield]][TypeScript-url]
[![Vite][Vite-shield]][Vite-url]
[![TailwindCSS][Tailwind-shield]][Tailwind-url]
[![Node.js][Node-shield]][Node-url]
[![Express][Express-shield]][Express-url]
[![Supabase][Supabase-shield]][Supabase-url]
[![Anthropic][Anthropic-shield]][Anthropic-url]
[![Vercel][Vercel-shield]][Vercel-url]

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

<!-- GETTING STARTED -->
## Getting Started

The project has two parts: a Vite + React client (`portfolio_tracker/`) and an Express API (`portfolio_tracker/server/`). They deploy to Vercel as separate projects.

### Prerequisites

* Node.js 22 (`nvm use` picks it up from `.nvmrc`)
* A [Supabase](https://supabase.com) project with `portfolios`, `stocks` and `watchlist` tables
* An [Anthropic API key](https://platform.claude.com)
* A [Resend](https://resend.com) account with a verified domain, for alert emails

### Installation

1. Clone the repo and install both parts
   ```sh
   git clone https://github.com/jenni4j/investly.git
   cd investly/portfolio_tracker
   npm install
   (cd server && npm install)
   ```

2. Run `portfolio_tracker/supabase/migrations/001_alerts.sql` in the Supabase SQL editor

3. Create `portfolio_tracker/.env.local` for the client
   ```sh
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   VITE_API_URL=http://localhost:3001
   ```

4. Copy `server/.env.example` to `server/.env` and fill it in. Add the same values to the Vercel server project. The service role key bypasses database security, so it must stay on the server.

5. Start the API and the client in two terminals
   ```sh
   cd portfolio_tracker/server && npm run dev
   ```
   ```sh
   cd portfolio_tracker && npm run dev
   ```

### Checks

| Where | Command | What it does |
|---|---|---|
| client | `npm run lint`, `npm run build` | Lint, typecheck and build |
| server | `npm run typecheck`, `npm test` | Typecheck and tests |
| server | `npm run alerts:phrases` | Checks how real requests are understood (uses API credit) |
| server | `npm run alerts:check -- --dry-run` | Shows which alerts would be sent, without sending or saving |
| server | `npm run alerts:test-email -- you@example.com` | Sends one sample email |

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

<!-- USAGE -->
## Usage

The [guide](docs/guide-for-mom.md) covers everyday use.

### How alerts work

1. `server/src/alerts/parse.ts` asks Claude to turn the request into a fixed rule, a question, or a polite no.
2. `describe.ts` writes the confirmation from the rule itself, so what you confirm is what runs.
3. Each weekday at 22:00 UTC, after the US market closes, Vercel calls `/api/cron/check-alerts`. `evaluate.ts` checks each rule against completed daily closing prices; no AI is involved.
4. When a condition newly becomes true, Resend sends one email to the account's address and the alert is marked as sent. Each run is logged in the `job_runs` table.

### Bringing hidden pages back

Set the page to `true` in `src/config/features.ts`. For portfolios, also set `PORTFOLIOS_ENABLED` in `server/src/features.ts` so Benji can use them.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

<!-- ROADMAP -->
## Roadmap

- [x] Watchlist with change since added
- [x] Stock charts and company news
- [x] Multi-currency support
- [x] Benji, the AI assistant
- [x] Email alerts in plain English
- [ ] Checks during market hours
- [ ] Support for assets beyond equities (cash, crypto)

See the [open issues](https://github.com/jenni4j/investly/issues) for a full list of proposed features and known issues.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

<!-- ACKNOWLEDGMENTS -->
## Acknowledgments

* [Yahoo Finance 2](https://github.com/gadicc/node-yahoo-finance2) — market data
* [Supabase](https://supabase.com) — authentication and database
* [Resend](https://resend.com) — alert emails
* [Anthropic Claude](https://www.anthropic.com) — alert requests and AI assistant (Benji)
* [Best-README-Template](https://github.com/othneildrew/Best-README-Template)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

---

<!-- MARKDOWN LINKS & IMAGES -->
[issues-shield]: https://img.shields.io/github/issues/jenni4j/investly.svg?style=for-the-badge
[issues-url]: https://github.com/jenni4j/investly/issues
[linkedin-shield]: https://img.shields.io/badge/-LinkedIn-black.svg?style=for-the-badge&logo=linkedin&colorB=555
[linkedin-url]: https://linkedin.com/in/jenniferjordache

[React-shield]: https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB
[React-url]: https://reactjs.org/
[TypeScript-shield]: https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white
[TypeScript-url]: https://www.typescriptlang.org/
[Vite-shield]: https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white
[Vite-url]: https://vitejs.dev/
[Tailwind-shield]: https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white
[Tailwind-url]: https://tailwindcss.com/
[Node-shield]: https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white
[Node-url]: https://nodejs.org/
[Express-shield]: https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white
[Express-url]: https://expressjs.com/
[Supabase-shield]: https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white
[Supabase-url]: https://supabase.com/
[Anthropic-shield]: https://img.shields.io/badge/Anthropic-191919?style=for-the-badge&logo=anthropic&logoColor=white
[Anthropic-url]: https://www.anthropic.com/
[Vercel-shield]: https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white
[Vercel-url]: https://vercel.com/
