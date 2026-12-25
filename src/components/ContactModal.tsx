import { useState } from "react";
import { createPortal } from "react-dom";
import { X, Mail, Send, Check } from "lucide-react";

import { cover } from "@/lib/covers";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const reduceMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ContactModal = ({ isOpen, onClose }: ContactModalProps) => {
  const [formData, setFormData] = useState({ name: "", email: "", message: "" });
  const [status, setStatus] = useState<"idle" | "opening">("idle");
  const [dodge, setDodge] = useState(0); // -1 left, 0 centre, 1 right
  const [dodges, setDodges] = useState(0);

  if (!isOpen) return null;

  const nameOk = formData.name.trim().length > 0;
  const emailOk = EMAIL_RE.test(formData.email.trim());
  const msgOk = formData.message.trim().length >= 5;
  const valid = nameOk && emailOk && msgOk;
  const offset = valid ? 0 : dodge;

  // Runaway button: while the form is incomplete, it slides away from the pointer.
  const runAway = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (valid || reduceMotion() || e.pointerType === "touch") return;
    const r = e.currentTarget.getBoundingClientRect();
    const fromLeft = e.clientX < r.left + r.width / 2;
    setDodge(d => (d === 0 ? (fromLeft ? 1 : -1) : -d));
    setDodges(n => n + 1);
  };
  const hint = valid ? "Ready to go — it's stopped running."
    : dodges > 0 ? "Fill all three fields and it'll stop running away."
    : "Complete the form to send.";
  const tick = (ok: boolean) => ok ? <Check aria-hidden className="w-4 h-4 text-primary absolute right-3 top-1/2 -translate-y-1/2" /> : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = encodeURIComponent(`Portfolio contact from ${formData.name.trim()}`);
    const body = encodeURIComponent(`From: ${formData.name.trim()}\nEmail: ${formData.email.trim()}\n\nMessage:\n${formData.message.trim()}`);
    setStatus("opening");
    window.location.href = `mailto:mailtoyukesh33@gmail.com?subject=${subject}&body=${body}`;
  };

  // On the page body, so nothing in the page (search button, menu) can sit on top of it.
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-background/90 animate-fade-in" />
      <div className="relative w-full max-w-md max-h-[90svh] overflow-auto glass rounded-2xl p-6 animate-scale-in" onClick={(e) => e.stopPropagation()}>
        <button aria-label="Close contact form" onClick={onClose} className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full glass flex items-center justify-center hover:bg-primary/20 transition-all duration-200">
          <X className="w-4 h-4" />
        </button>

        <img src={cover("mail")} alt="" className="-mx-6 -mt-6 mb-5 h-28 w-[calc(100%+3rem)] max-w-none object-cover object-[50%_62%]" />
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-2">
            <Mail className="w-5 h-5 text-primary" />
            <h2 className="text-xl font-bold gradient-text">Get in Touch</h2>
          </div>
          <p className="text-xs text-muted-foreground">Prepare an email message to send directly to me.</p>
        </div>

        {status === "opening" ? (
          <div role="status" className="py-8 text-center">
            <Mail className="w-10 h-10 text-primary mx-auto mb-3" />
            <p className="text-sm font-medium">Your email app should open</p>
            <p className="text-xs text-muted-foreground mt-2">The message is not sent until you review it and press Send in your email app.</p>
            <button type="button" onClick={() => setStatus("idle")} className="mt-5 text-xs text-primary hover:underline">Back to form</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="contact-name" className="text-xs font-medium text-muted-foreground mb-1.5 block">Name</label>
              <div className="relative"><input id="contact-name" type="text" required maxLength={120} value={formData.name} onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} className="w-full pl-4 pr-9 py-2.5 rounded-lg glass bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all duration-200" placeholder="Your name" />{tick(nameOk)}</div>
            </div>
            <div>
              <label htmlFor="contact-email" className="text-xs font-medium text-muted-foreground mb-1.5 block">Email</label>
              <div className="relative"><input id="contact-email" type="email" required maxLength={254} value={formData.email} onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))} className="w-full pl-4 pr-9 py-2.5 rounded-lg glass bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all duration-200" placeholder="your@email.com" />{tick(emailOk)}</div>
            </div>
            <div>
              <label htmlFor="contact-message" className="text-xs font-medium text-muted-foreground mb-1.5 block">Message</label>
              <div className="relative"><textarea id="contact-message" required minLength={5} maxLength={5000} rows={4} value={formData.message} onChange={(e) => setFormData(prev => ({ ...prev, message: e.target.value }))} className="w-full pl-4 pr-9 py-2.5 rounded-lg glass bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all duration-200 resize-none" placeholder="What would you like to say?" />{msgOk ? <Check aria-hidden className="w-4 h-4 text-primary absolute right-3 top-3" /> : null}</div>
            </div>
            <div className="relative h-11 rounded-xl bg-background/40 border border-border/40 overflow-hidden">
              <button type="submit" onPointerEnter={runAway}
                style={{ transform: `translateX(${offset * 70}%) rotate(${offset * -4}deg)`, transition: "transform 420ms cubic-bezier(.34,1.56,.64,1), opacity 200ms" }}
                className={`absolute inset-y-1 left-1/2 -ml-[22%] w-[44%] rounded-lg text-sm font-medium flex items-center justify-center gap-2 ${valid ? "bg-primary text-primary-foreground shadow-[0_0_18px_hsl(var(--primary)/0.45)]" : "bg-secondary text-muted-foreground"}`}>
                <Send className="w-4 h-4" /> Send
              </button>
            </div>
            <p aria-live="polite" className="text-[11px] text-center text-muted-foreground -mt-1">{hint}</p>
          </form>
        )}

        <div className="mt-4 pt-4 border-t border-border/50 text-center space-y-1">
          <p className="text-[10px] text-muted-foreground">Email: <a href="mailto:mailtoyukesh33@gmail.com" className="text-primary hover:underline">mailtoyukesh33@gmail.com</a></p>
          <p className="text-[10px] text-muted-foreground">WhatsApp: <a href="https://wa.me/918189936361" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">8189936361</a></p>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default ContactModal;
