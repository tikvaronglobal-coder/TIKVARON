"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { validateAppointmentRequest } from "./appointment-validation.js";

type Message = { role: "user" | "assistant"; content: string };
type ChatMode = "checking" | "simulation" | "ai" | "unavailable";
type RequestStatus = "new" | "contacted" | "confirmed" | "declined";
type AppointmentRequest = {
  id: string;
  patientName: string;
  phone: string;
  service: string;
  preferredDate: string;
  preferredTime: string;
  note: string;
  status: RequestStatus;
  createdAt: string;
};

const STORAGE_KEY = "tikvaron-dental-demo-requests-v1";
const greeting = "Welcome to the TIKVARON Dental AI demonstration. No live clinic, calendar, or staff member is connected. I can show how a receptionist conversation works. How may I help?";

const services = ["Routine check-up", "Dental cleaning", "Toothache assessment", "Cosmetic consultation", "Orthodontic consultation", "Other / not sure"];

function todayLocal() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export default function Home() {
  const [tab, setTab] = useState<"reception" | "appointments">("reception");
  const [messages, setMessages] = useState<Message[]>([{ role: "assistant", content: greeting }]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [chatError, setChatError] = useState("");
  const [chatMode, setChatMode] = useState<ChatMode>("checking");
  const [requests, setRequests] = useState<AppointmentRequest[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [form, setForm] = useState({ patientName: "", phone: "", service: services[0], preferredDate: "", preferredTime: "09:00", note: "" });
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [savedNotice, setSavedNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/chat")
      .then(async response => {
        if (!response.ok) throw new Error("Mode check failed");
        return response.json();
      })
      .then(data => {
        if (!active) return;
        setChatMode(data.mode === "ai" ? "ai" : data.mode === "simulation" ? "simulation" : "unavailable");
      })
      .catch(() => {
        if (active) setChatMode("unavailable");
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) setRequests(parsed);
      }
    } catch {
      setSavedNotice("This browser could not load saved demo requests.");
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
    } catch {
      setSavedNotice("Browser storage is unavailable. Your demo changes may not persist after closing this page.");
    }
  }, [requests, loaded]);

  const today = todayLocal();
  const newCount = useMemo(() => requests.filter(item => item.status === "new").length, [requests]);
  const confirmedCount = useMemo(() => requests.filter(item => item.status === "confirmed").length, [requests]);

  async function send(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    const next: Message[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setDraft("");
    setChatError("");
    setBusy(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-12) })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The receptionist is unavailable.");
      setChatMode(data.mode === "ai" ? "ai" : "simulation");
      setMessages([...next, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function submitRequest(event: FormEvent) {
    event.preventDefault();
    const errors = validateAppointmentRequest(form, today);
    setFormErrors(errors);
    setSavedNotice("");
    if (errors.length) return;
    const request: AppointmentRequest = {
      ...form,
      id: globalThis.crypto?.randomUUID?.() ?? String(Date.now()),
      status: "new",
      createdAt: new Date().toISOString()
    };
    setRequests(current => [request, ...current]);
    setForm({ patientName: "", phone: "", service: services[0], preferredDate: "", preferredTime: "09:00", note: "" });
    setFormErrors([]);
    setSavedNotice("Demo request saved in this browser. No clinic has received it and no appointment is booked.");
    setTab("appointments");
  }

  function updateStatus(id: string, status: RequestStatus) {
    setRequests(current => current.map(item => item.id === id ? { ...item, status } : item));
  }

  return (
    <main className="appShell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="TIKVARON Dental home"><span className="brandIcon">T</span><span><b>TIKVARON</b><small>DENTAL AI</small></span></a>
        <div className="sideLabel">WORKSPACE</div>
        <button className={`navItem ${tab === "reception" ? "active" : ""}`} onClick={() => setTab("reception")}><span>◉</span> Reception</button>
        <button className={`navItem ${tab === "appointments" ? "active" : ""}`} onClick={() => setTab("appointments")}><span>▦</span> Appointment requests <em>{requests.length}</em></button>
        <div className="sidebarBottom"><span className="demoDot" /> DEMO WORKSPACE <p>Local browser data only</p></div>
      </aside>

      <section className="mainArea">
        <header className="pageTop"><div><span className="crumb">TIKVARON / DENTAL</span><h1>{tab === "reception" ? "Reception desk" : "Appointment requests"}</h1></div><span className="demoPill">STAGING · NO LIVE CLINIC</span></header>

        <section className="metricGrid" aria-label="Demo request summary">
          <article className="metric"><span>Total requests</span><strong>{requests.length}</strong><small>Saved in this browser</small></article>
          <article className="metric"><span>Needs review</span><strong>{newCount}</strong><small>New demo requests</small></article>
          <article className="metric"><span>Marked confirmed</span><strong>{confirmedCount}</strong><small>Demo status only</small></article>
        </section>

        {tab === "reception" ? (
          <div className="contentGrid">
            <section className="panel chatPanel">
              <div className="panelHeader"><div className="personIcon">T</div><div><b>Dental Receptionist</b><small>Text demo · English and Kiswahili</small></div><span className="liveTag">{chatMode === "ai" ? "AI PREVIEW · MAY INCUR API COST" : chatMode === "simulation" ? "SIMULATION · NO API BILLING" : chatMode === "checking" ? "CHECKING MODE…" : "MODE UNAVAILABLE"}</span></div>
              <div className="messages" aria-live="polite">
                {messages.map((message, index) => <div className={`message ${message.role}`} key={index}><span>{message.content}</span></div>)}
                {busy && <div className="message assistant"><span>One moment, please…</span></div>}
              </div>
              {chatError && <p className="error" role="alert">{chatError}</p>}
              <form className="composer" onSubmit={send}><label className="srOnly" htmlFor="message">Your message</label><input id="message" value={draft} onChange={event => setDraft(event.target.value)} maxLength={2000} placeholder="Ask a general reception question…" disabled={busy}/><button type="submit" disabled={busy || !draft.trim()}>{busy ? "…" : "Send"}</button></form>
              <p className="privacy">{chatMode === "simulation" ? "Scripted simulation only. No OpenAI API call or API charge is made." : chatMode === "ai" ? "AI preview mode. API usage may be billed; no clinic or staff workflow is connected." : "The operating mode could not be confirmed. Do not enter personal or patient information."} Use fictional values only. Do not enter real patient details, symptoms, medical records or payment information.</p>
            </section>

            <section className="panel bookingPanel">
              <div className="sectionIntro"><span className="eyebrow">PATIENT INTAKE DEMO</span><h2>Prepare an appointment request</h2><p>Show how a preferred time is captured. The request stays in this browser; no clinic receives it and no booking is made.</p></div>
              <form className="bookingForm" onSubmit={submitRequest} noValidate>
                <label>Demo name (fictional data only)<input value={form.patientName} onChange={e => setForm({...form, patientName:e.target.value})} maxLength={100} placeholder="Example Patient" autoComplete="off"/></label>
                <label>Demo phone (fictional data only)<input value={form.phone} onChange={e => setForm({...form, phone:e.target.value})} maxLength={30} placeholder="+254 700 000 000" autoComplete="off"/></label>
                <label>Service requested<select value={form.service} onChange={e => setForm({...form, service:e.target.value})}>{services.map(service => <option key={service}>{service}</option>)}</select></label>
                <div className="fieldRow"><label>Preferred date<input type="date" min={today} value={form.preferredDate} onChange={e => setForm({...form, preferredDate:e.target.value})}/></label><label>Preferred time<select value={form.preferredTime} onChange={e => setForm({...form, preferredTime:e.target.value})}>{["08:00","08:30","09:00","09:30","10:00","10:30","11:00","11:30","12:00","13:00","13:30","14:00","14:30","15:00","15:30","16:00"].map(time => <option key={time} value={time}>{time}</option>)}</select></label></div>
                <label>Optional note <span className="muted">(no medical details)</span><textarea value={form.note} onChange={e => setForm({...form,note:e.target.value})} maxLength={500} rows={2} placeholder="e.g. Prefer a morning callback"/></label>
                {formErrors.length > 0 && <div className="formErrors" role="alert">{formErrors.map(error => <p key={error}>{error}</p>)}</div>}
                <button className="primaryButton" type="submit">Save demo request <span>→</span></button>
                <p className="formFootnote">Use fictional test values only. Submissions stay in this browser and are not delivered to a clinic.</p>
              </form>
            </section>
          </div>
        ) : (
          <section className="panel requestsPanel">
            <div className="requestsHeading"><div><span className="eyebrow">FRONT DESK WORKFLOW</span><h2>Appointment request queue</h2><p>Review, update and track demonstration requests.</p></div><button className="outlineButton" onClick={() => setTab("reception")}>＋ New request</button></div>
            {savedNotice && <p className="notice" role="status">{savedNotice}</p>}
            {requests.length === 0 ? <div className="emptyState"><div>▦</div><h3>No appointment requests yet</h3><p>Use the receptionist intake form to create your first demo request.</p><button className="primaryButton" onClick={() => setTab("reception")}>Create a request <span>→</span></button></div> : (
              <div className="requestList">{requests.map(item => <article className="requestCard" key={item.id}>
                <div className="requestMain"><div className="requestAvatar">{item.patientName.trim().charAt(0).toUpperCase()}</div><div><b>{item.patientName}</b><small>{item.service} · {item.phone}</small><small>Preferred: {item.preferredDate} at {item.preferredTime}</small>{item.note && <p>{item.note}</p>}</div></div>
                <div className="requestControls"><span className={`statusLabel ${item.status}`}>{item.status.replace("-", " ")}</span><label className="statusSelectLabel">Update demo status<select value={item.status} onChange={e => updateStatus(item.id,e.target.value as RequestStatus)}><option value="new">New</option><option value="contacted">Contacted</option><option value="confirmed">Confirmed (demo)</option><option value="declined">Declined</option></select></label></div>
              </article>)}</div>
            )}
            <div className="demoWarning"><b>Important:</b> This is a local prototype. Request records are stored only in this browser and are not sent to a clinic, staff member, calendar or database. Changing a status does not confirm a real appointment.</div>
          </section>
        )}
        <footer className="appFooter">TIKVARON Dental AI · A more responsive front desk <span>No clinic connection · Not for patient data</span></footer>
      </section>
    </main>
  );
}
