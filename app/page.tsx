"use client";
import { FormEvent, useEffect, useState } from "react";
import type { User } from "@/lib/auth";
import { ALLERGENS, CITIES } from "@/lib/options";

// Sends JSON to our API and throws the server's error message if it fails.
async function api(path: string, method: string, body?: unknown) {
  const res = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({ error: "Server error. Try again." }));
  if (!res.ok) throw new Error(data.error);
  return data;
}

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isNew, setIsNew] = useState(true);
  const [message, setMessage] = useState("");

  const loadUser = () =>
    api("/api/profile", "GET").then(setUser).catch(() => setUser(null)).finally(() => setLoading(false));
  useEffect(() => { loadUser(); }, []);

  async function run(task: () => Promise<unknown>) {
    setMessage("");
    try { await task(); } catch (e) { setMessage((e as Error).message); }
  }

  function submitAccount(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => {
      await api(isNew ? "/api/signup" : "/api/login", "POST", form);
      await loadUser();
    });
  }

  function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const f = Object.fromEntries(data) as Record<string, string>;
    run(async () => {
      await api("/api/profile", "PUT", {
        ...f,
        lat: Number(f.lat),
        lng: Number(f.lng),
        budget: Number(f.budget),
        allergens: data.getAll("allergens"),
      });
      setMessage("Profile saved");
    });
  }

  function useMyLocation() {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        (document.getElementById("lat") as HTMLInputElement).value = coords.latitude.toFixed(5);
        (document.getElementById("lng") as HTMLInputElement).value = coords.longitude.toFixed(5);
      },
      () => setMessage("Location is blocked. Type latitude and longitude."),
    );
  }

  if (loading) return <main>Loading…</main>;

  return (
    <main>
      <h1>Twiggy Genie</h1>
      {!user ? (
        <form onSubmit={submitAccount}>
          <label>Email<input name="email" type="email" required autoComplete="email" /></label>
          <label>Password<input name="password" type="password" required minLength={8}
            autoComplete={isNew ? "new-password" : "current-password"} /></label>
          <button>{isNew ? "Sign up" : "Log in"}</button>
          <button type="button" className="plain" onClick={() => { setIsNew(!isNew); setMessage(""); }}>
            {isNew ? "I already have an account" : "Create an account"}
          </button>
        </form>
      ) : (
        <form onSubmit={saveProfile}>
          <p><a href="/genie">Order with Genie →</a></p>
          <h2>Your profile</h2>
          <label>Address<input name="address" required minLength={3} defaultValue={user.address ?? ""} /></label>
          <label>City
            <select name="city" defaultValue={user.city ?? "Chennai"}>
              {CITIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <div className="row">
            <label>Latitude<input id="lat" name="lat" type="number" step="any" required defaultValue={user.lat ?? ""} /></label>
            <label>Longitude<input id="lng" name="lng" type="number" step="any" required defaultValue={user.lng ?? ""} /></label>
          </div>
          <button type="button" className="plain" onClick={useMyLocation}>Use my location</button>
          <label>Diet
            <select name="diet" defaultValue={user.diet}>
              <option value="veg">Vegetarian</option>
              <option value="jain">Jain</option>
              <option value="eggetarian">Eggetarian</option>
              <option value="nonveg">Non-vegetarian</option>
            </select>
          </label>
          <fieldset>
            <legend>Allergens</legend>
            {ALLERGENS.map((a) => (
              <label key={a} className="check">
                <input type="checkbox" name="allergens" value={a} defaultChecked={user.allergens.includes(a)} />
                {a.replace("_", " ")}
              </label>
            ))}
          </fieldset>
          <label>Default budget (₹)<input name="budget" type="number" min={1} required defaultValue={user.budget} /></label>
          <button>Save profile</button>
          <button type="button" className="plain"
            onClick={() => run(async () => { await api("/api/logout", "POST"); setUser(null); setIsNew(false); })}>
            Log out
          </button>
        </form>
      )}
      <p role="status">{message}</p>
    </main>
  );
}
