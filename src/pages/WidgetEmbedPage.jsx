import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  format,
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

/**
 * This page is rendered inside the iframe injected by widget.js.
 * It validates the API key, loads host info, then shows the full booking flow.
 */
export default function WidgetEmbedPage() {
  const [params] = useSearchParams();
  const apiKey = params.get("key");

  const [host, setHost] = useState(null);
  const [error, setError] = useState("");
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [step, setStep] = useState("calendar");
  const [form, setForm] = useState({ name: "", email: "", notes: "" });
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (apiKey) validateKey();
  }, [apiKey]);
  useEffect(() => {
    if (selectedDate && host) fetchSlots(selectedDate);
  }, [selectedDate, host]);

  // Notify parent iframe of height changes
  useEffect(() => {
    const h = document.body.scrollHeight;
    window.parent?.postMessage({ type: "bookease-resize", height: h }, "*");
  });

  async function validateKey() {
    const { data, error } = await supabase.rpc("validate_api_key", {
      p_key: apiKey,
    });
    if (error || !data?.length) {
      setError("Invalid or inactive API key.");
      setLoading(false);
      return;
    }
    setHost(data[0]);
    setLoading(false);
  }

  async function fetchSlots(date) {
    setLoadingSlots(true);
    setSlots([]);
    setSelectedSlot(null);
    const { data } = await supabase.rpc("get_available_slots", {
      p_user_id: host.user_id,
      p_date: format(date, "yyyy-MM-dd"),
      p_duration: host.meeting_duration,
    });
    setSlots(data || []);
    setLoadingSlots(false);
  }

  async function submitBooking() {
    setSubmitting(true);
    const { error } = await supabase.from("bookings").insert({
      user_id: host.user_id,
      guest_name: form.name,
      guest_email: form.email,
      guest_notes: form.notes,
      start_time: selectedSlot.slot_start,
      end_time: selectedSlot.slot_end,
    });
    if (error) {
      setStep("calendar");
      setSubmitting(false);
      return;
    }
    setStep("confirmed");
    setSubmitting(false);
  }

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calDays = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startPadding = getDay(monthStart);
  const today = startOfDay(new Date());

  if (loading) return <div className="loading">Loading…</div>;
  if (error)
    return (
      <div
        style={{ padding: 24, color: "var(--danger)", fontSize: "0.875rem" }}
      >
        {error}
      </div>
    );

  return (
    <div style={{ padding: 4 }} className="booking-widget">
      {/* Host chip */}
      <div
        style={{
          marginBottom: 20,
          display: "flex",
          alignItems: "center",
          gap: 10,
        }}
      >
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            background: "var(--accent-dim)",
            border: "1.5px solid var(--accent)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "0.8rem",
            color: "var(--accent)",
            fontWeight: 600,
            flexShrink: 0,
          }}
        >
          {host.full_name
            ?.split(" ")
            .map((n) => n[0])
            .join("")
            .slice(0, 2)
            .toUpperCase()}
        </div>
        <div>
          <div style={{ fontWeight: 500, fontSize: "0.9rem" }}>
            {host.full_name}
          </div>
          <div
            style={{
              color: "var(--text2)",
              fontSize: "0.8rem",
              display: "flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Clock size={11} /> {host.meeting_duration}-minute meeting
          </div>
        </div>
      </div>

      {step === "confirmed" ? (
        <div style={{ textAlign: "center", padding: "32px 0" }}>
          <CheckCircle
            size={40}
            color="var(--accent)"
            style={{ marginBottom: 12 }}
          />
          <h3
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "1.3rem",
              marginBottom: 6,
            }}
          >
            You're booked!
          </h3>
          <p style={{ color: "var(--text2)", fontSize: "0.875rem" }}>
            {format(
              new Date(selectedSlot.slot_start),
              "EEEE, MMMM d 'at' h:mm a",
            )}
          </p>
          <p
            style={{ color: "var(--text3)", fontSize: "0.8rem", marginTop: 8 }}
          >
            Confirmation sent to {form.email}
          </p>
        </div>
      ) : step === "form" ? (
        <div>
          <button
            style={{
              color: "var(--text3)",
              marginBottom: 16,
              display: "flex",
              alignItems: "center",
              gap: 4,
              fontSize: "0.8rem",
              background: "none",
              border: "none",
              cursor: "pointer",
            }}
            onClick={() => setStep("calendar")}
          >
            <ChevronLeft size={13} /> Back
          </button>
          <div
            style={{
              marginBottom: 16,
              padding: "10px 14px",
              background: "var(--accent-dim)",
              borderRadius: 8,
              fontSize: "0.85rem",
              fontWeight: 500,
            }}
          >
            {format(
              new Date(selectedSlot.slot_start),
              "EEE, MMM d 'at' h:mm a",
            )}{" "}
            · {host.meeting_duration} min
          </div>
          <div className="field">
            <label>Your name</label>
            <input
              className="input"
              placeholder="Jane Smith"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
          </div>
          <div className="field">
            <label>Email</label>
            <input
              className="input"
              type="email"
              placeholder="jane@example.com"
              value={form.email}
              onChange={(e) =>
                setForm((p) => ({ ...p, email: e.target.value }))
              }
            />
          </div>
          <div className="field">
            <label>Notes (optional)</label>
            <textarea
              className="input"
              rows={2}
              value={form.notes}
              onChange={(e) =>
                setForm((p) => ({ ...p, notes: e.target.value }))
              }
              style={{ resize: "vertical" }}
            />
          </div>
          <button
            className="btn btn-primary"
            style={{ width: "100%", justifyContent: "center" }}
            onClick={submitBooking}
            disabled={submitting || !form.name || !form.email}
          >
            {submitting ? "Confirming…" : "Confirm booking"}
          </button>
        </div>
      ) : (
        <div>
          {/* Calendar navigation */}
          <div className="cal-header" style={{ marginBottom: 12 }}>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
            >
              <ChevronLeft size={15} />
            </button>
            <span style={{ fontWeight: 500, fontSize: "0.9rem" }}>
              {format(currentMonth, "MMMM yyyy")}
            </span>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <div className="cal-grid">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
              <div key={d} className="cal-day-label">
                {d}
              </div>
            ))}
            {Array.from({ length: startPadding }).map((_, i) => (
              <div key={`pad-${i}`} className="cal-day empty" />
            ))}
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

          {selectedDate && (
            <div style={{ marginTop: 12 }}>
              <div
                style={{
                  fontWeight: 500,
                  fontSize: "0.85rem",
                  marginBottom: 10,
                }}
              >
                {format(selectedDate, "EEE, MMM d")}
              </div>
              {loadingSlots ? (
                <div
                  style={{
                    color: "var(--text3)",
                    fontSize: "0.8rem",
                    textAlign: "center",
                    padding: 16,
                  }}
                >
                  Loading slots…
                </div>
              ) : slots.length === 0 ? (
                <div
                  style={{
                    color: "var(--text3)",
                    fontSize: "0.8rem",
                    textAlign: "center",
                    padding: 16,
                  }}
                >
                  No availability on this day.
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
                        marginTop: 12,
                      }}
                      onClick={() => setStep("form")}
                    >
                      Continue →
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
