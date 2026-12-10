# AONE AI Lead Generation — Aone Refrigeration

Starter MVP for collecting service enquiries into one lead database and replying to inbound WhatsApp messages.

## Included
- Public website service-request form
- Node.js API: POST /api/leads
- Admin lead list, filters, status updates and CSV export
- Lead source fields for Facebook, Instagram, Google, WhatsApp, website and Android
- WhatsApp Cloud API webhook with automatic Punjabi/English service-menu replies to inbound text messages
- Duplicate webhook message protection
- Meta webhook receiver for Facebook Lead Ads (lead-detail Graph API retrieval still needs implementation and credentials)

## Run locally
1. Install Node.js 20+.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and set strong admin credentials and integration secrets.
4. Run `npm start`.
5. Open `http://localhost:3000` and `http://localhost:3000/admin.html`.

## WhatsApp setup required
1. Create/configure a Meta Developer App and add the WhatsApp product.
2. Connect a WhatsApp Business Account and a phone number.
3. Set `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_API_VERSION`, and a private random `WHATSAPP_VERIFY_TOKEN` in the hosting environment.
4. Set `META_APP_SECRET` to enable webhook signature verification.
5. In Meta webhook settings, subscribe the WhatsApp object to the `messages` field and use the public callback URL `https://YOUR-DOMAIN/webhooks/whatsapp`.
6. Verify the webhook using the exact same `WHATSAPP_VERIFY_TOKEN`.

The automatic responder currently uses a simple Punjabi/English menu and keyword rules. It is not yet a generative AI model. Customer-initiated messages can be answered inside WhatsApp's customer-service window. For business-initiated messages outside that window, use an approved WhatsApp message template and respect customer opt-in. Never put tokens or secrets in GitHub.

## Facebook, Instagram and Google
These sources are not fully connected yet. Each needs its own authorized API, webhook/OAuth setup, and permissions. Google Business Profile messages/lead sources have separate eligibility and API requirements. Do not claim these integrations are live until configured and tested.

## Free deployment and data
Free hosting may sleep and may not provide persistent disk. Use a persistent database for production leads; ephemeral local SQLite storage can be lost on redeploy/restart.

## Privacy
Collect only details needed to respond to a service request, tell customers how their details will be used, and protect/export/delete lead data according to applicable privacy requirements.

## Website AI receptionist
- Floating AONE AI chat widget supports Punjabi, Hindi and English conversations.
- POST /api/chat sends the recent conversation to an OpenAI-compatible chat-completions endpoint.
- The assistant asks for customer name, phone, service and village/city, then saves a lead when the required details are present.
- Configure `AI_API_KEY`, optionally `AI_MODEL` and `AI_BASE_URL`, as private environment variables on the host. Do not put secrets in GitHub or browser code.
- Without `AI_API_KEY`, the chat falls back to a basic service-menu reply; this is not generative AI.
- Test with sample enquiries before sharing publicly. Confirm service availability and pricing manually; the bot must not promise unverified appointments or prices.
