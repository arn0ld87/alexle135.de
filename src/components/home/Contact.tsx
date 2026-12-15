import React from 'react';
import { Button, Input } from '../ds';

type Status = 'idle' | 'sending' | 'sent' | 'error';

/**
 * Homepage contact section. Posts JSON to the real, CSRF/rate-limit/honeypot
 * protected `/api/contact` endpoint — the hidden `website` field is the
 * honeypot and must stay present and empty for humans. Only the looks live in
 * `src/styles/home.css`; behaviour, fields and messages are unchanged.
 */
export function Contact() {
  const [status, setStatus] = React.useState<Status>('idle');
  const [error, setError] = React.useState<string | null>(null);
  const successRef = React.useRef<HTMLDivElement>(null);

  // The submit button unmounts on success; move focus to the confirmation so
  // keyboard and screen-reader users are not dropped onto <body>.
  React.useEffect(() => {
    if (status === 'sent') successRef.current?.focus();
  }, [status]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === 'sending') return;
    const form = e.currentTarget;
    const data = new FormData(form);
    // Honeypot: bots fill `website`; humans leave it empty.
    if (String(data.get('website') || '').trim().length > 0) {
      setStatus('sent');
      return;
    }
    setStatus('sending');
    setError(null);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.get('name'),
          email: data.get('email'),
          message: data.get('message'),
          website: data.get('website') || '',
        }),
      });
      if (res.ok) {
        window.gtag?.('event', 'generate_lead', { form: 'home_contact' });
        setStatus('sent');
        form.reset();
      } else {
        const body = await res.json().catch(() => ({}));
        setError(body.error || 'Nachricht konnte nicht gesendet werden.');
        setStatus('error');
      }
    } catch {
      setError('Netzwerkfehler — bitte später erneut versuchen.');
      setStatus('error');
    }
  }

  return (
    <section id="kontakt" className="contact-section">
      <div>
        <h2 className="home-h2">Schreib mir</h2>
        <p className="contact-lead">
          Frage zu einem Beitrag, Fehler gefunden oder Lust auf ein Projekt: Die Nachricht landet
          direkt bei mir.
        </p>
      </div>
      <div className="contact-panel">
        {status === 'sent' ? (
          <div className="contact-success" ref={successRef} tabIndex={-1} role="status">
            <div className="contact-success-title">Nachricht gesendet</div>
            <div className="contact-success-sub">
              Antwort folgt in der Regel innerhalb eines Tages.
            </div>
          </div>
        ) : (
          <form
            action="/api/contact"
            method="post"
            onSubmit={handleSubmit}
            className="contact-form"
            aria-busy={status === 'sending'}
          >
            <Input
              label="Name"
              name="name"
              placeholder="Dein Name"
              required
              minLength={1}
              maxLength={120}
              autoComplete="name"
            />
            <Input
              label="E-Mail"
              name="email"
              type="email"
              placeholder="du@beispiel.de"
              required
              maxLength={254}
              autoComplete="email"
            />
            <Input
              label="Nachricht"
              name="message"
              multiline
              placeholder="Worum geht es?"
              required
              minLength={10}
              maxLength={5000}
            />
            {/* Honeypot — visually hidden, not announced to screen readers. */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="contact-honeypot"
            />
            {status === 'error' && error && (
              <p role="alert" className="contact-error">
                {error}
              </p>
            )}
            <Button type="submit" variant="primary" size="lg" loading={status === 'sending'}>
              Nachricht senden
            </Button>
          </form>
        )}
      </div>
    </section>
  );
}

export default Contact;
