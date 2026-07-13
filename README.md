# Erik's Auto Care — Website

A professional, single-page website for Erik's auto repair business.

## What's Inside

- **Hero section** with clear calls to action (book a service / call now)
- **Trust stats** (years of experience, cars repaired, warranty, rating)
- **Services grid** — brakes, oil changes, diagnostics, maintenance, tires, electrical
- **About Erik** — the shop's story and promises to customers
- **Customer reviews**
- **Contact section** — phone, address, email, hours, and an appointment request form
- Fully responsive (mobile menu included), smooth scrolling, and subtle scroll animations

## Tech

Just one file: `index.html`. No build step, no dependencies, no backend.
The appointment form opens the visitor's email app with the request pre-filled.

## Before Going Live — Update the Placeholders

Search `index.html` and replace:

- `(555) 012-3456` and `+15550123456` — the shop's real phone number
- `erik@eriksautocare.com` — the shop's real email address
- `123 Main Street, Your Town, ST 00000` — the real shop address
- Business hours in the Contact section
- Stats in the hero (years of experience, cars repaired, warranty terms)

## How to Host It (Free)

**GitHub Pages:** In this repo, go to Settings → Pages → set Source to the
`main` branch (root folder). The site will be live at
`https://<username>.github.io/<repo-name>/` in a minute or two.

Netlify, Vercel, or Cloudflare Pages also work — just point them at this repo
with no build command and `/` as the output directory.

## Preview Locally

Open `index.html` in any browser, or run:

```bash
python3 -m http.server 8000
```

and visit `http://localhost:8000`.
