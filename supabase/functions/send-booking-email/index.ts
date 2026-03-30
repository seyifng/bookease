// supabase/functions/send-booking-email/index.ts
// Deploy with: supabase functions deploy send-booking-email
//
// Set secrets:
//   supabase secrets set RESEND_API_KEY=your_key_here
//
// This function is triggered via a Supabase Database Webhook:
//   Table: bookings | Event: INSERT | URL: https://<project>.supabase.co/functions/v1/send-booking-email

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')!
const APP_URL = Deno.env.get('APP_URL') || 'https://yourdomain.com'

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  try {
    const payload = await req.json()
    const booking = payload.record

    if (!booking || !booking.guest_email) {
      return new Response('Invalid payload', { status: 400 })
    }

    // Format date/time
    const startDate = new Date(booking.start_time)
    const endDate = new Date(booking.end_time)
    const dateStr = startDate.toLocaleDateString('en-US', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    })
    const timeStr = `${startDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} – ${endDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`

    // Fetch host info for the confirmation email
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2')
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const { data: host } = await supabase
      .from('profiles')
      .select('full_name, email, meeting_link')
      .eq('id', booking.user_id)
      .single()

    // 1. Send confirmation to guest
    await sendEmail({
      to: booking.guest_email,
      subject: `Booking confirmed: ${dateStr}`,
      html: guestConfirmationEmail({
        guestName: booking.guest_name,
        hostName: host?.full_name || 'Your host',
        dateStr,
        timeStr,
        meetingLink: host?.meeting_link,
        notes: booking.guest_notes,
      })
    })

    // 2. Notify host
    if (host?.email) {
      await sendEmail({
        to: host.email,
        subject: `New booking: ${booking.guest_name} on ${dateStr}`,
        html: hostNotificationEmail({
          guestName: booking.guest_name,
          guestEmail: booking.guest_email,
          guestNotes: booking.guest_notes,
          dateStr,
          timeStr,
          dashboardUrl: `${APP_URL}/bookings`,
        })
      })
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { 'Content-Type': 'application/json' }
    })
  } catch (err) {
    console.error('Email function error:', err)
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    })
  }
})

async function sendEmail({ to, subject, html }: { to: string; subject: string; html: string }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'Scheduly <bookings@yourdomain.com>',
      to,
      subject,
      html,
    })
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Resend error: ${err}`)
  }
  return res.json()
}

function guestConfirmationEmail({ guestName, hostName, dateStr, timeStr, meetingLink, notes }: any) {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0d0d0f;font-family:'Helvetica Neue',sans-serif;">
  <div style="max-width:520px;margin:40px auto;background:#141418;border:1px solid rgba(255,255,255,0.08);border-radius:16px;overflow:hidden;">
    <!-- Header -->
    <div style="padding:32px 40px 24px;border-bottom:1px solid rgba(255,255,255,0.08);">
      <div style="font-size:1.5rem;color:#f0ede8;letter-spacing:-0.02em;font-weight:400;">
        Sched<span style="color:#c8f564;">uly</span>
      </div>
    </div>
    <!-- Body -->
    <div style="padding:32px 40px;">
      <h2 style="color:#f0ede8;font-size:1.25rem;font-weight:500;margin:0 0 8px;">You're booked! ✓</h2>
      <p style="color:#9e9b96;font-size:0.9rem;margin:0 0 24px;">Hi ${guestName}, your meeting with ${hostName} is confirmed.</p>
      
      <div style="background:#1c1c22;border-radius:10px;padding:20px;margin-bottom:24px;">
        <div style="color:#9e9b96;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">Date &amp; time</div>
        <div style="color:#f0ede8;font-size:1rem;font-weight:500;">${dateStr}</div>
        <div style="color:#c8f564;font-size:0.9rem;margin-top:2px;">${timeStr}</div>
      </div>

      ${meetingLink ? `
      <div style="background:#1c1c22;border-radius:10px;padding:20px;margin-bottom:24px;">
        <div style="color:#9e9b96;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">Join link</div>
        <a href="${meetingLink}" style="color:#c8f564;font-size:0.9rem;word-break:break-all;">${meetingLink}</a>
      </div>
      ` : ''}

      ${notes ? `
      <div style="background:#1c1c22;border-radius:10px;padding:20px;margin-bottom:24px;">
        <div style="color:#9e9b96;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">Your notes</div>
        <div style="color:#f0ede8;font-size:0.9rem;">${notes}</div>
      </div>
      ` : ''}

      <p style="color:#5a5855;font-size:0.8rem;margin:0;">Need to cancel? Reply to this email.</p>
    </div>
  </div>
</body>
</html>`
}

function hostNotificationEmail({ guestName, guestEmail, guestNotes, dateStr, timeStr, dashboardUrl }: any) {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#0d0d0f;font-family:'Helvetica Neue',sans-serif;">
  <div style="max-width:520px;margin:40px auto;background:#141418;border:1px solid rgba(255,255,255,0.08);border-radius:16px;overflow:hidden;">
    <div style="padding:32px 40px 24px;border-bottom:1px solid rgba(255,255,255,0.08);">
      <div style="font-size:1.5rem;color:#f0ede8;">Sched<span style="color:#c8f564;">uly</span></div>
    </div>
    <div style="padding:32px 40px;">
      <h2 style="color:#f0ede8;font-size:1.25rem;font-weight:500;margin:0 0 8px;">New booking</h2>
      <p style="color:#9e9b96;font-size:0.9rem;margin:0 0 24px;">${guestName} just booked a meeting with you.</p>
      
      <div style="background:#1c1c22;border-radius:10px;padding:20px;margin-bottom:16px;">
        <div style="color:#9e9b96;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">Guest</div>
        <div style="color:#f0ede8;font-weight:500;">${guestName}</div>
        <div style="color:#9e9b96;font-size:0.875rem;">${guestEmail}</div>
      </div>

      <div style="background:#1c1c22;border-radius:10px;padding:20px;margin-bottom:16px;">
        <div style="color:#9e9b96;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">When</div>
        <div style="color:#f0ede8;font-weight:500;">${dateStr}</div>
        <div style="color:#c8f564;">${timeStr}</div>
      </div>

      ${guestNotes ? `
      <div style="background:#1c1c22;border-radius:10px;padding:20px;margin-bottom:16px;">
        <div style="color:#9e9b96;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">Their notes</div>
        <div style="color:#f0ede8;">${guestNotes}</div>
      </div>
      ` : ''}

      <a href="${dashboardUrl}" style="display:inline-block;background:#c8f564;color:#0d0d0f;padding:10px 20px;border-radius:8px;font-size:0.875rem;font-weight:500;text-decoration:none;margin-top:8px;">
        View in dashboard →
      </a>
    </div>
  </div>
</body>
</html>`
}
