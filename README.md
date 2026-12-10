# AONE AI Lead Generation — Aone Refrigeration

Starter MVP for collecting service enquiries from the website, Facebook Lead Ads and Android app into one lead database.

## Included
- Public website service-request form
- Node.js API: POST /api/leads
- Admin lead list, filters, status updates and CSV export
- WhatsApp click-to-chat follow-up links
- Meta Lead Ads webhook verification/event receiver (lead-detail Graph API fetch still needs Meta credentials and configuration)
- Android API payload example

## Run locally
1. Install Node.js 20+.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and change the admin password and secrets.
4. Run `npm start`.
5. Open `http://localhost:3000` and `http://localhost:3000/admin.html`.

## Free deployment
Use a free Node hosting tier such as Render for the API and a persistent database service for production data. Free hosting can sleep, and free database storage/retention limits apply. Do not use ephemeral local disk for important customer leads.

## Integrations not yet live
Facebook/Meta requires a Meta Developer App, Page/Lead Ads permissions, webhook configuration, and Graph API lead retrieval. WhatsApp requires WhatsApp Cloud API credentials and customer opt-in. AI replies require a separate AI provider key and backend integration. Never commit API keys or passwords to GitHub.

## Privacy
Collect only details needed to respond to a service request, tell customers how their details will be used, and protect/export/delete lead data according to applicable privacy requirements.
