import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  format,
  addDays,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  getDay,
  isSameDay,
  isBefore,
  startOfDay,
  addMonths,
  subMonths,
} from "date-fns";
import { ChevronLeft, ChevronRight, Clock, CheckCircle } from "lucide-react";
import { supabase } from "../lib/supabase";

export default function BookingPage() {
  const { slug } = useParams();
  const [host, setHost] = useState(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [step, setStep] = useState("calendar"); // 'calendar' | 'form' | 'confirmed'
  const [form, setForm] = useState({ name: "", email: "", notes: "" });
  const [loading, setLoading] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchHost();
  }, [slug]);
  useEffect(() => {
    if (selectedDate && host) fetchSlots(selectedDate);
  }, [selectedDate, host]);

  async function fetchHost() {
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, meeting_duration, timezone")
      .eq("booking_page_slug", slug)
      .single();
    setHost(data);
    setLoading(false);
  }

  async function fetchSlots(date) {
    setLoadingSlots(true);
    setSlots([]);
    setSelectedSlot(null);
    const { data } = await supabase.rpc("get_available_slots", {
      p_user_id: host.id,
      p_date: format(date, "yyyy-MM-dd"),
      p_duration: host.meeting_duration,
    });
    setSlots(data || []);
    setLoadingSlots(false);
  }

  async function submitBooking() {
    if (!form.name || !form.email) return;
    setSubmitting(true);
    setError("");

    const { error } = await supabase.from("bookings").insert({
      user_id: host.id,
      guest_name: form.name,
      guest_email: form.email,
      guest_notes: form.notes,
      start_time: selectedSlot.slot_start,
      end_time: selectedSlot.slot_end,
    });

    if (error) {
      setError(
        "This slot may no longer be available. Please pick another time.",
      );
      setSubmitting(false);
      setStep("calendar");
      return;
    }

    setStep("confirmed");
    setSubmitting(false);
  }

  // Calendar helpers
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calDays = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startPadding = getDay(monthStart); // 0=Sun
  const today = startOfDay(new Date());

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--bg)",
          fontFamily: "var(--font)",
        }}
      >
        <div style={{ color: "var(--text3)" }}>Loading…</div>
      </div>
    );
  }

  if (!host) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--bg)",
        }}
      >
        <div style={{ textAlign: "center", color: "var(--text2)" }}>
          <div style={{ fontSize: "2rem", marginBottom: 8 }}>404</div>
          <div>Booking page not found.</div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--bg)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <div style={{ width: "100%", maxWidth: 480 }}>
        {/* Host info */}
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: "50%",
              background: "var(--accent-dim)",
              border: "2px solid var(--accent)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 12px",
              fontSize: "1.25rem",
              color: "var(--accent)",
              fontWeight: 600,
            }}
          >
            {host.full_name
              ?.split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <h1
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "1.5rem",
              marginBottom: 4,
            }}
          >
            {host.full_name}
          </h1>
          <p
            style={{
              color: "var(--text2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              fontSize: "0.9rem",
            }}
          >
            <Clock size={14} /> {host.meeting_duration}-minute meeting
          </p>
        </div>

        {step === "confirmed" ? (
          <div className="card" style={{ textAlign: "center", padding: 48 }}>
            <CheckCircle
              size={48}
              color="var(--accent)"
              style={{ marginBottom: 16 }}
            />
            <h2
              style={{
                fontFamily: "var(--font-serif)",
                fontSize: "1.5rem",
                marginBottom: 8,
              }}
            >
              You're booked!
            </h2>
            <p style={{ color: "var(--text2)", marginBottom: 8 }}>
              {format(
                new Date(selectedSlot.slot_start),
                "EEEE, MMMM d 'at' h:mm a",
              )}
            </p>
            <p style={{ color: "var(--text3)", fontSize: "0.875rem" }}>
              A confirmation has been sent to {form.email}.
            </p>
          </div>
        ) : step === "form" ? (
          <div className="card">
            <button
              style={{
                color: "var(--text3)",
                marginBottom: 20,
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: "0.875rem",
                background: "none",
                border: "none",
                cursor: "pointer",
              }}
              onClick={() => setStep("calendar")}
            >
              <ChevronLeft size={14} /> Back
            </button>
            <div
              style={{
                marginBottom: 20,
                padding: "12px 16px",
                background: "var(--accent-dim)",
                borderRadius: "var(--radius)",
                border: "1px solid rgba(200,245,100,0.2)",
              }}
            >
              <div style={{ fontWeight: 500, fontSize: "0.875rem" }}>
                {format(
                  new Date(selectedSlot.slot_start),
                  "EEEE, MMMM d 'at' h:mm a",
                )}
              </div>
              <div
                style={{
                  color: "var(--text2)",
                  fontSize: "0.8rem",
                  marginTop: 2,
                }}
              >
                {host.meeting_duration} minutes
              </div>
            </div>

            {error && <div className="alert alert-error">{error}</div>}

            <div className="field">
              <label>Your name</label>
              <input
                className="input"
                placeholder="Jane Smith"
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, name: e.target.value }))
                }
                required
              />
            </div>
            <div className="field">
              <label>Email address</label>
              <input
                className="input"
                type="email"
                placeholder="jane@example.com"
                value={form.email}
                onChange={(e) =>
                  setForm((p) => ({ ...p, email: e.target.value }))
                }
                required
              />
            </div>
            <div className="field">
              <label>Notes (optional)</label>
              <textarea
                className="input"
                rows={3}
                placeholder="Anything you'd like to discuss…"
                value={form.notes}
                onChange={(e) =>
                  setForm((p) => ({ ...p, notes: e.target.value }))
                }
                style={{ resize: "vertical" }}
              />
            </div>
            <button
              className="btn btn-primary btn-lg"
              style={{ width: "100%", justifyContent: "center" }}
              onClick={submitBooking}
              disabled={submitting || !form.name || !form.email}
            >
              {submitting ? "Confirming…" : "Confirm booking"}
            </button>
          </div>
        ) : (
          <div className="card">
            {/* Calendar header */}
            <div className="cal-header">
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
              >
                <ChevronLeft size={16} />
              </button>
              <span style={{ fontWeight: 500 }}>
                {format(currentMonth, "MMMM yyyy")}
              </span>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {/* Day labels */}
            <div className="cal-grid">
              {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                <div key={d} className="cal-day-label">
                  {d}
                </div>
              ))}
              {/* Padding days */}
              {Array.from({ length: startPadding }).map((_, i) => (
                <div key={`pad-${i}`} className="cal-day empty" />
              ))}
              {/* Month days */}
              {calDays.map((day) => {
                const isPast = isBefore(day, today);
                const isSelected = selectedDate && isSameDay(day, selectedDate);
                const isToday = isSameDay(day, today);
                return (
                  <button
                    key={day.toISOString()}
                    className={`cal-day ${isPast ? "past" : ""} ${isSelected ? "selected" : ""} ${isToday && !isSelected ? "today" : ""}`}
                    onClick={() => !isPast && setSelectedDate(day)}
                    disabled={isPast}
                  >
                    {format(day, "d")}
                  </button>
                );
              })}
            </div>

            {/* Time slots */}
            {selectedDate && (
              <>
                <div
                  style={{
                    marginBottom: 12,
                    fontWeight: 500,
                    fontSize: "0.9rem",
                  }}
                >
                  {format(selectedDate, "EEEE, MMMM d")}
                </div>
                {loadingSlots ? (
                  <div
                    style={{
                      color: "var(--text3)",
                      textAlign: "center",
                      padding: 24,
                    }}
                  >
                    Loading slots…
                  </div>
                ) : slots.length === 0 ? (
                  <div
                    style={{
                      color: "var(--text3)",
                      textAlign: "center",
                      padding: 24,
                      fontSize: "0.875rem",
                    }}
                  >
                    No availability on this day. Try another date.
                  </div>
                ) : (
                  <>
                    <div className="slots-grid">
                      {slots.map((s) => (
                        <button
                          key={s.slot_start}
                          className={`slot-btn ${selectedSlot?.slot_start === s.slot_start ? "selected" : ""}`}
                          onClick={() => setSelectedSlot(s)}
                        >
                          {format(new Date(s.slot_start), "h:mm a")}
                        </button>
                      ))}
                    </div>
                    {selectedSlot && (
                      <button
                        className="btn btn-primary"
                        style={{
                          width: "100%",
                          justifyContent: "center",
                          marginTop: 16,
                        }}
                        onClick={() => setStep("form")}
                      >
                        Continue with{" "}
                        {format(new Date(selectedSlot.slot_start), "h:mm a")}
                      </button>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        )}

        <p
          style={{
            textAlign: "center",
            marginTop: 20,
            fontSize: "0.75rem",
            color: "var(--text3)",
          }}
        >
          Powered by BookEase
        </p>
      </div>
    </div>
  );
}
