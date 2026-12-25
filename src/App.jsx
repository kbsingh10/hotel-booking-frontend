import { useEffect, useState } from "react";

const DAY_MS = 86400000;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

// Local calendar date as YYYY-MM-DD (toISOString would shift it in Nepal or Japan).
function toInputDate(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function addDays(value, days) {
  const [y, m, d] = value.split("-").map(Number);
  return toInputDate(new Date(y, m - 1, d + days));
}
const nightsBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

async function api(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error("Cannot reach the server. Check your connection and try again.");
  }
  const data = await response.json().catch(() => null);
  if (response.status === 429) throw new Error("Too many attempts. Wait a minute and try again.");
  if (!response.ok || data === null) {
    throw new Error(data?.message || "The booking service is unavailable right now.");
  }
  return data;
}

export default function App() {
  const today = toInputDate(new Date());
  const [stay, setStay] = useState({ check_in: addDays(today, 1), check_out: addDays(today, 3) });
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [roomId, setRoomId] = useState(null);
  const [guest, setGuest] = useState({ guest_name: "", email: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [refresh, setRefresh] = useState(0);

  const nights = stay.check_in && stay.check_out ? nightsBetween(stay.check_in, stay.check_out) : 0;
  const validStay = stay.check_in >= today && nights >= 1 && nights <= 30;
  const selected = rooms.find((room) => room.id === roomId);

  useEffect(() => {
    if (!validStay) {
      setRooms([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    api(`/api/rooms?${new URLSearchParams(stay)}`, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        setRooms(data);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setRooms([]);
        setLoadError(err.message);
        setLoading(false);
      });
    return () => controller.abort();
  }, [stay, validStay, refresh]);

  const changeDate = (event) => {
    const { name, value } = event.target;
    setError("");
    setConfirmation(null);
    setStay((current) => {
      const next = { ...current, [name]: value };
      if (name === "check_in" && value && next.check_out <= value) next.check_out = addDays(value, 1);
      return next;
    });
  };

  const changeGuest = (event) => setGuest({ ...guest, [event.target.name]: event.target.value });

  const submit = async (event) => {
    event.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    setError("");
    try {
      const result = await api("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...guest, ...stay, room_id: selected.id }),
      });
      setConfirmation({ ...result, ...stay, ...guest });
      setGuest({ guest_name: "", email: "" });
      setRoomId(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
      setRefresh((n) => n + 1);
    }
  };

  return (
    <>
      <header className="hero">
        <div className="wrap">
          <p className="brand">Grand Horizon Hotel</p>
          <h1>Book your perfect stay with us.</h1>
        </div>
      </header>

      <main className="wrap">
        <div className="search" role="search">
          <label>
            Check-in
            <input type="date" name="check_in" min={today} value={stay.check_in} onChange={changeDate} />
          </label>
          <label>
            Check-out
            <input
              type="date"
              name="check_out"
              min={addDays(stay.check_in || today, 1)}
              value={stay.check_out}
              onChange={changeDate}
            />
          </label>
          <p className="nights">{validStay ? `${nights} night${nights > 1 ? "s" : ""}` : "Choose 1 to 30 nights"}</p>
        </div>

        <div className="layout">
          <section aria-labelledby="rooms-title">
            <h2 id="rooms-title">Available rooms</h2>
            {loading && <p className="notice">Checking availability…</p>}
            {loadError && (
              <p className="notice error" role="alert">
                {loadError}{" "}
                <button type="button" className="link" onClick={() => setRefresh((n) => n + 1)}>
                  Try again
                </button>
              </p>
            )}
            {!loading && !loadError && validStay && rooms.length === 0 && (
              <p className="notice">No rooms are free for these dates. Try different dates.</p>
            )}
            {!loading &&
              rooms.map((room) => (
                <label key={room.id} className={`room ${room.id === roomId ? "selected" : ""}`}>
                  <input
                    type="radio"
                    name="room"
                    checked={room.id === roomId}
                    onChange={() => {
                      setRoomId(room.id);
                      setConfirmation(null);
                      setError("");
                    }}
                  />
                  <span className="room-info">
                    <strong>{room.name}</strong>
                    <span>{room.description}</span>
                    <small>Sleeps {room.capacity}</small>
                  </span>
                  <span className="price">
                    <strong>{money.format(room.price)}</strong>
                    <small>per night</small>
                  </span>
                </label>
              ))}
          </section>

          <aside className="panel" aria-labelledby="book-title">
            {confirmation ? (
              <div role="status">
                <h2 id="book-title">Booking confirmed</h2>
                <p>Thank you, {confirmation.guest_name}.</p>
                <dl>
                  <dt>Booking ID</dt>
                  <dd>{confirmation.booking_id}</dd>
                  <dt>Room</dt>
                  <dd>{confirmation.room_name}</dd>
                  <dt>Dates</dt>
                  <dd>
                    <span className="nowrap">{confirmation.check_in}</span> to{" "}
                    <span className="nowrap">{confirmation.check_out}</span>
                  </dd>
                  <dt>Total</dt>
                  <dd>{money.format(confirmation.total_price)}</dd>
                </dl>
                <button type="button" onClick={() => setConfirmation(null)}>
                  Make another booking
                </button>
              </div>
            ) : (
              <form onSubmit={submit}>
                <h2 id="book-title">Your reservation</h2>
                {selected ? (
                  <p className="summary">
                    <span>
                      {selected.name}, {nights} night{nights > 1 ? "s" : ""}
                    </span>
                    <strong>{money.format(selected.price * nights)}</strong>
                  </p>
                ) : (
                  <p className="summary">Select a room to continue.</p>
                )}
                <label>
                  Full name
                  <input name="guest_name" autoComplete="name" maxLength="100" value={guest.guest_name} onChange={changeGuest} required />
                </label>
                <label>
                  Email address
                  <input type="email" name="email" autoComplete="email" maxLength="254" value={guest.email} onChange={changeGuest} required />
                </label>
                {error && (
                  <p className="notice error" role="alert">
                    {error}
                  </p>
                )}
                <button type="submit" disabled={!selected || !validStay || loading || submitting}>
                  {submitting ? "Booking…" : "Book now"}
                </button>
              </form>
            )}
          </aside>
        </div>
      </main>

      <footer className="wrap">Grand Horizon Hotel · A DevOps learning project</footer>
    </>
  );
}
