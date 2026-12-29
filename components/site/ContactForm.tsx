"use client";

// The site's contact form: posts to the site's own Worker
// (/api/_site/contact), which stores the message in D1 and answers. The
// status line says whether the message was stored.
import { useState } from "react";
import type { FormEvent } from "react";
import { Field } from "@/components/Layout";
import type { UiStrings } from "@/lib/ui-strings";

type Status = "idle" | "sending" | "sent" | "error";

export function ContactForm({ t }: { t: UiStrings }) {
  const [status, setStatus] = useState<Status>("idle");
  const [note, setNote] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setStatus("error");
      setNote(t.contactEmailInvalid);
      return;
    }
    if (!message) {
      setStatus("error");
      setNote(t.contactMessageRequired);
      return;
    }
    setStatus("sending");
    setNote(t.contactSending);
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });
      if (!response.ok) throw new Error(`contact ${response.status}`);
      setStatus("sent");
      setNote(t.contactSent);
      form.reset();
    } catch {
      setStatus("error");
      setNote(t.contactFailed);
    }
  }

  return (
    <form className="ss-contact" data-shipsite-contact onSubmit={onSubmit} noValidate>
      <div className="ss-contact-fields">
        <Field label={t.contactName} htmlFor="contact-name">
          <input className="ss-input" id="contact-name" name="name" type="text" autoComplete="name" />
        </Field>
        <Field label={t.contactEmail} htmlFor="contact-email">
          <input className="ss-input" id="contact-email" name="email" type="email" autoComplete="email" required />
        </Field>
      </div>
      <Field label={t.contactMessage} htmlFor="contact-message">
        <textarea className="ss-input ss-textarea" id="contact-message" name="message" rows={6} required />
      </Field>
      <div className="ss-contact-actions">
        <button className="ss-primary" type="submit" aria-busy={status === "sending"}>
          {status === "sending" ? t.contactSending : t.contactSend}
        </button>
        <p
          className={`ss-form-status${status === "error" ? " is-error" : ""}`}
          data-shipsite-status
          role="status"
          aria-live="polite"
        >
          {note}
        </p>
      </div>
    </form>
  );
}
