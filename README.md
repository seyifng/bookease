# BookEase — Your personal Calendly

A full-featured booking platform you own and control. Create API keys per website, embed booking widgets anywhere, and manage everything from a single dashboard.

## Features

- **Auth** — Signup/login via Supabase Auth
- **Dashboard** — Stats, upcoming meetings at a glance
- **Availability** — Set weekly hours + meeting duration
- **Bookings** — View, filter, and cancel bookings
- **API Keys** — Generate per-site keys, revoke anytime
- **Embeddable widget** — Drop a `<script>` tag on any website
- **Email notifications** — Guest confirmation + host alert via Resend

---

## Setup guide

### 1. Clone and install

```bash
git clone <your-repo>
cd bookease
npm install
```

### 2. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Once created, go to **Settings → API** and copy:
   - `Project URL` → `VITE_SUPABASE_URL`
   - `anon public` key → `VITE_SUPABASE_ANON_KEY`

### 3. Run the database schema

1. In Supabase, go to **SQL Editor**
2. Paste the entire contents of `supabase-schema.sql`
3. Click **Run**

This creates all tables, RLS policies, and helper functions.

### 4. Set environment variables

```bash
cp .env.example .env
```

Edit `.env`:

```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGc...
```

### 5. Run the app

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173), sign up, and you're live.

---

## Email notifications (optional but recommended)

Emails are sent from a Supabase Edge Function triggered by a database webhook.

### Step 1 — Set up Resend

1. Sign up at [resend.com](https://resend.com) (free tier: 3,000 emails/month)
2. Add and verify your sending domain
3. Create an API key

### Step 2 — Deploy the Edge Function

```bash
# Install Supabase CLI
npm install -g supabase

# Link to your project
supabase login
supabase link --project-ref YOUR_PROJECT_REF

# Set secrets
supabase secrets set RESEND_API_KEY=re_xxxx
supabase secrets set APP_URL=https://yourdomain.com

# Deploy
supabase functions deploy send-booking-email
```

### Step 3 — Create a database webhook

In Supabase dashboard → **Database → Webhooks → Create webhook**:

| Field    | Value                  |
| -------- | ---------------------- |
| Name     | `new-booking-email`    |
| Table    | `bookings`             |
| Events   | `INSERT`               |
| Type     | Supabase Edge Function |
| Function | `send-booking-email`   |

That's it — every new booking triggers confirmation emails automatically.

---

## Embedding the booking widget

After creating an API key in the dashboard:

1. Go to **API Keys** → click **Embed code** on any key
2. Copy the snippet and paste it into any website's HTML:

```html
<div id="bookease-widget"></div>
<script
  src="https://yourdomain.com/widget.js"
  data-api-key="sk_your_key_here"
  data-container="bookease-widget"
></script>
```

The widget validates the API key, shows your availability, and creates bookings — all without sharing your Supabase credentials.

---

## Deploying to production

### Vercel (recommended)

```bash
npm install -g vercel
vercel
```

Set environment variables in Vercel dashboard → Project → Settings → Environment Variables.

Add a `vercel.json` for SPA routing:

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

### Netlify

```bash
npm run build
# Deploy the dist/ folder
```

Add `_redirects` file in `public/`:

```
/*  /index.html  200
```

---

## Project structure

```
bookease/
├── src/
│   ├── components/
│   │   ├── Sidebar.jsx          # Nav sidebar
│   │   └── ProtectedLayout.jsx  # Auth guard wrapper
│   ├── hooks/
│   │   ├── useAuth.jsx          # Auth context + helpers
│   │   └── useToast.jsx         # Toast notifications
│   ├── lib/
│   │   └── supabase.js          # Supabase client
│   ├── pages/
│   │   ├── LoginPage.jsx
│   │   ├── SignupPage.jsx
│   │   ├── DashboardPage.jsx    # Stats + upcoming meetings
│   │   ├── AvailabilityPage.jsx # Weekly schedule editor
│   │   ├── BookingsPage.jsx     # All bookings table
│   │   ├── ApiKeysPage.jsx      # Key management + embed code
│   │   ├── SettingsPage.jsx     # Profile + timezone
│   │   ├── BookingPage.jsx      # Public booking page (/book/:slug)
│   │   └── WidgetEmbedPage.jsx  # Iframe content for widget
│   ├── styles/
│   │   └── global.css           # Full design system
│   ├── App.jsx                  # Router
│   └── main.jsx                 # Entry point
├── supabase/
│   └── functions/
│       └── send-booking-email/
│           └── index.ts         # Email Edge Function
├── public/
│   └── widget.js                # Embeddable widget script
├── supabase-schema.sql          # Full DB schema
├── .env.example
└── package.json
```

---

## Customisation ideas

- **Buffer time** — Add a `buffer_minutes` column to availability to block time between meetings
- **Multiple event types** — Let users create "15-min call", "1-hour consult" as separate booking types
- **Google Calendar sync** — Use Supabase Edge Functions + Google Calendar API to auto-create events
- **Cancellation flow** — Add a cancellation token to booking confirmation emails
- **Payment** — Integrate Stripe before confirming a booking
