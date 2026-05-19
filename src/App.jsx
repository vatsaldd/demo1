import { useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "ezyreview_businesses";

const DEFAULT_BUSINESSES = [
  {
    id: "demo_gym_001",
    name: "FitZone Gym",
    tagline: "Fitness Center · Ahmedabad",
    logo: "💪",
    color: "#DC2626",
    googleUrl: "https://maps.google.com",
    keywords: ["Modern equipment","Expert trainers","Clean facilities","Motivating atmosphere","Flexible timings","Great results","Friendly community","Affordable membership","Personal attention","Best gym in town","Diet guidance","Hygienic showers"],
    active: true,
    createdAt: Date.now() - 86400000
  },
  {
    id: "demo_cafe_002",
    name: "Brew & Co. Café",
    tagline: "Specialty Coffee · Surat",
    logo: "☕",
    color: "#92400E",
    googleUrl: "https://maps.google.com",
    keywords: ["Amazing coffee","Cozy ambiance","Great wifi","Delicious snacks","Friendly baristas","Perfect for work","Fresh pastries","Quick service","Quiet atmosphere","Best cappuccino","Instagrammable decor","Perfect for dates"],
    active: true,
    createdAt: Date.now() - 172800000
  }
];

const COLORS = ["#4F46E5","#DC2626","#16A34A","#92400E","#0891B2","#7C3AED","#DB2777","#D97706","#059669","#2563EB"];
const EMOJIS = ["🏋️","☕","💍","🍦","🏨","💇","🍕","🥗","🏥","📚","🎨","🚗","🏪","💆","🌺"];

function generateId() { return Math.random().toString(36).substr(2, 9); }

function getQRUrl(bizId) {
  const base = window.location.href.split('?')[0];
  const reviewUrl = `${base}?biz=${bizId}`;
  return `https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=10&data=${encodeURIComponent(reviewUrl)}`;
}

async function generateReview(business, stars, keywords, language, previousReviews) {
  const tones = { 1: "very disappointed", 2: "a bit let down", 3: "okay, neutral", 4: "happy and impressed", 5: "absolutely delighted" };
  const langNote = language === "Gujarati" ? "Write in Gujarati script only." : "Write in English.";
  const avoid = previousReviews.length ? `Do NOT repeat or paraphrase: ${previousReviews.slice(-3).join(" | ")}` : "";

  const prompt = `Write a Google review for "${business.name}" (${business.tagline}).
Feeling: ${tones[stars]} — ${stars} star${stars > 1 ? "s" : ""}.
Highlighted qualities: ${keywords.length ? keywords.join(", ") : "overall experience"}.
${langNote}
${avoid}
RULES: Exactly 2 sentences. Casual and genuine. Mention 1 keyword naturally. No hashtags, no emojis, no quotes around text.
Return ONLY the review.`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 120,
      messages: [{ role: "user", content: prompt }]
    })
  });
  const data = await res.json();
  return data.content?.[0]?.text?.trim() || "";
}

// ─── STARS ────────────────────────────────────────────────────────────────────
function Stars({ value, onChange, size = 34 }) {
  const [hov, setHov] = useState(0);
  return (
    <div style={{ display: "flex", gap: 4 }}>
      {[1,2,3,4,5].map(s => (
        <button key={s} onClick={() => onChange?.(s)}
          onMouseEnter={() => onChange && setHov(s)}
          onMouseLeave={() => onChange && setHov(0)}
          style={{ background: "none", border: "none", cursor: onChange ? "pointer" : "default",
            padding: 2, fontSize: size, lineHeight: 1,
            color: s <= (hov || value) ? "#F59E0B" : "#E5E7EB",
            transition: "color 0.12s, transform 0.12s",
            transform: onChange && s === (hov || value) ? "scale(1.2)" : "scale(1)" }}>★</button>
      ))}
    </div>
  );
}

// ─── CUSTOMER REVIEW PAGE — no admin UI at all ────────────────────────────────
function ReviewPage({ business }) {
  const [stars, setStars]       = useState(0);
  const [lang, setLang]         = useState("English");
  const [selected, setSelected] = useState([]);
  const [showMore, setShowMore] = useState(false);
  const [review, setReview]     = useState("");
  const [loading, setLoading]   = useState(false);
  const [history, setHistory]   = useState({});
  const [toast, setToast]       = useState("");
  const [editMode, setEditMode] = useState(false);
  const [editText, setEditText] = useState("");

  const visible = showMore ? business.keywords : business.keywords.slice(0, 6);
  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(""), 2500); };

  const generate = useCallback(async (kws, l, st) => {
    if (!st) return;
    setLoading(true); setEditMode(false);
    const key = `${st}_${l}_${[...kws].sort().join(",")}`;
    const prev = history[key] || [];
    try {
      const text = await generateReview(business, st, kws, l, prev);
      setReview(text);
      setHistory(h => ({ ...h, [key]: [...(h[key] || []), text] }));
    } catch { showToast("Error. Please try again."); }
    finally { setLoading(false); }
  }, [business, history]);

  const handleKeyword = (kw) => {
    const next = selected.includes(kw) ? selected.filter(k => k !== kw) : [...selected, kw];
    setSelected(next);
    if (stars) generate(next, lang, stars);
  };
  const handleStar = (s) => { setStars(s); if (selected.length) generate(selected, lang, s); };
  const handleLang = (l) => { setLang(l); if (stars && (selected.length || review)) generate(selected, l, stars); };

  const finalReview = editMode ? editText : review;

  const handleCopyPost = () => {
    if (!finalReview) return;
    navigator.clipboard.writeText(finalReview).catch(() => {});
    showToast("✓ Copied! Opening Google…");
    setTimeout(() => window.open(business.googleUrl, "_blank"), 1100);
  };

  return (
    <div style={{ minHeight: "100vh", background: "#F0F2F5", fontFamily: "'Poppins', sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet" />

      <div style={{ maxWidth: 420, margin: "0 auto", padding: "36px 16px 80px" }}>

        {/* Business header — only their branding */}
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <div style={{
            width: 80, height: 80, borderRadius: "50%",
            background: business.color + "18",
            border: `2.5px solid ${business.color}45`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 38, margin: "0 auto 14px",
            boxShadow: `0 4px 20px ${business.color}20`
          }}>{business.logo}</div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 4px", color: "#111827", letterSpacing: "-0.3px" }}>
            {business.name}
          </h1>
          <p style={{ fontSize: 13, color: "#6B7280", margin: 0 }}>{business.tagline}</p>
        </div>

        {/* Card */}
        <div style={{ background: "#fff", borderRadius: 20, padding: "24px 20px", boxShadow: "0 2px 24px rgba(0,0,0,0.08)" }}>

          {/* Stars */}
          <div style={{ textAlign: "center", marginBottom: 20 }}>
            <div style={{ display: "flex", justifyContent: "center" }}>
              <Stars value={stars} onChange={handleStar} />
            </div>
            {stars > 0
              ? <p style={{ fontSize: 12, fontWeight: 600, margin: "6px 0 0", color: ["","#EF4444","#F97316","#EAB308","#16A34A","#15803D"][stars] }}>
                  {["","Poor","Below average","Average","Good","Excellent!"][stars]}
                </p>
              : <p style={{ fontSize: 12, color: "#9CA3AF", margin: "6px 0 0" }}>Tap a star to begin</p>
            }
          </div>

          {/* Language */}
          <div style={{ marginBottom: 16 }}>
            <p style={{ fontSize: 11, fontWeight: 600, color: "#9CA3AF", margin: "0 0 8px", textTransform: "uppercase", letterSpacing: "0.07em" }}>✦ Language</p>
            <div style={{ display: "flex", gap: 8 }}>
              {["English","Gujarati"].map(l => (
                <button key={l} onClick={() => handleLang(l)} style={{
                  padding: "7px 20px", borderRadius: 50, fontSize: 13, fontWeight: 500,
                  border: lang === l ? "none" : "1.5px solid #E5E7EB",
                  background: lang === l ? business.color : "#F9FAFB",
                  color: lang === l ? "#fff" : "#374151",
                  cursor: "pointer", fontFamily: "'Poppins', sans-serif", transition: "all 0.15s"
                }}>{l}</button>
              ))}
            </div>
          </div>

          {/* Keywords */}
          <div style={{ marginBottom: 20 }}>
            <p style={{ fontSize: 11, fontWeight: 600, color: "#9CA3AF", margin: "0 0 10px", textTransform: "uppercase", letterSpacing: "0.07em" }}>✦ Highlight a Service</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {visible.map(kw => (
                <button key={kw} onClick={() => handleKeyword(kw)} style={{
                  padding: "6px 14px", borderRadius: 50, fontSize: 12,
                  fontWeight: selected.includes(kw) ? 600 : 400,
                  border: selected.includes(kw) ? "none" : "1.5px solid #E5E7EB",
                  background: selected.includes(kw) ? business.color : "#F9FAFB",
                  color: selected.includes(kw) ? "#fff" : "#374151",
                  cursor: "pointer", fontFamily: "'Poppins', sans-serif", transition: "all 0.15s"
                }}>{kw}</button>
              ))}
              {business.keywords.length > 6 && (
                <button onClick={() => setShowMore(!showMore)} style={{
                  padding: "6px 13px", borderRadius: 50, fontSize: 12,
                  border: "1.5px dashed #D1D5DB", background: "transparent",
                  color: "#6B7280", cursor: "pointer", fontFamily: "'Poppins', sans-serif"
                }}>{showMore ? "▲ Less" : `+${business.keywords.length - 6} More`}</button>
              )}
            </div>
          </div>

          {/* Review box */}
          <div style={{ minHeight: 80, background: "#F9FAFB", borderRadius: 12, border: "1.5px solid #E5E7EB", padding: "14px 16px", marginBottom: 14 }}>
            {loading ? (
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#9CA3AF" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                  style={{ animation: "spin 0.8s linear infinite", flexShrink: 0 }}>
                  <circle cx="12" cy="12" r="10" strokeOpacity="0.2"/>
                  <path d="M12 2a10 10 0 0 1 10 10"/>
                </svg>
                <span style={{ fontSize: 13, fontStyle: "italic" }}>Generating your review…</span>
              </div>
            ) : editMode ? (
              <textarea value={editText} onChange={e => setEditText(e.target.value)}
                style={{ width: "100%", border: "none", background: "transparent", fontSize: 14,
                  lineHeight: 1.65, color: "#111827", fontFamily: "'Poppins', sans-serif",
                  resize: "none", outline: "none", minHeight: 70, boxSizing: "border-box" }} />
            ) : review ? (
              <>
                <p style={{ fontSize: 14, color: "#111827", margin: 0, lineHeight: 1.7 }}>"{review}"</p>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10 }}>
                  <span style={{ fontSize: 11, color: business.color, fontWeight: 600 }}>
                    {"★".repeat(stars)}{"☆".repeat(5 - stars)}
                  </span>
                  <div style={{ display: "flex", gap: 12 }}>
                    <button onClick={() => { navigator.clipboard.writeText(review).catch(() => {}); showToast("Copied!"); }}
                      style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, color: "#6B7280", fontFamily: "'Poppins', sans-serif" }}>
                      📋 Copy
                    </button>
                    <button onClick={() => { setEditMode(true); setEditText(review); }}
                      style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, color: "#6B7280", fontFamily: "'Poppins', sans-serif" }}>
                      ✎ Edit
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <p style={{ fontSize: 13, color: "#C4C9D4", margin: 0, fontStyle: "italic" }}>
                {!stars ? "Rate first, then pick a keyword…" : "Pick a keyword above…"}
              </p>
            )}
          </div>

          {/* Action buttons */}
          <button onClick={handleCopyPost} disabled={!finalReview || loading} style={{
            width: "100%", padding: "13px", borderRadius: 12, border: "none",
            background: finalReview && !loading ? business.color : "#E5E7EB",
            color: finalReview && !loading ? "#fff" : "#9CA3AF",
            fontSize: 14, fontWeight: 700, cursor: finalReview && !loading ? "pointer" : "not-allowed",
            fontFamily: "'Poppins', sans-serif", marginBottom: 10, letterSpacing: "0.01em", transition: "all 0.2s"
          }}>🔗 Copy &amp; Post to Google</button>

          <button onClick={() => generate(selected, lang, stars)} disabled={!stars || loading} style={{
            width: "100%", padding: "11px", borderRadius: 12,
            border: "1.5px solid #E5E7EB", background: "#fff",
            color: stars && !loading ? "#374151" : "#C4C9D4",
            fontSize: 13, fontWeight: 500, cursor: stars && !loading ? "pointer" : "not-allowed",
            fontFamily: "'Poppins', sans-serif", transition: "all 0.2s"
          }}>✦ Regenerate</button>
        </div>

        <p style={{ textAlign: "center", fontSize: 11, color: "#D1D5DB", marginTop: 16 }}>Powered by ezyreview</p>
      </div>

      {/* Toast */}
      {toast && (
        <div style={{ position: "fixed", bottom: 28, left: "50%", transform: "translateX(-50%)",
          background: "#111827", color: "#fff", padding: "10px 22px", borderRadius: 12,
          fontSize: 13, fontWeight: 500, zIndex: 999, boxShadow: "0 4px 20px rgba(0,0,0,0.2)", whiteSpace: "nowrap"
        }}>{toast}</div>
      )}

      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

// ─── ADMIN PANEL ──────────────────────────────────────────────────────────────
function AdminPanel({ businesses, onEdit, onPreview, onAdd, onToggle }) {
  const [qrBiz, setQrBiz] = useState(null);

  return (
    <div style={{ minHeight: "100vh", background: "#F8F9FB", fontFamily: "'Poppins', sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={{ background: "#fff", borderBottom: "1px solid #E5E7EB", padding: "16px 24px",
        display: "flex", justifyContent: "space-between", alignItems: "center",
        position: "sticky", top: 0, zIndex: 10 }}>
        <div>
          <h1 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: "#111827" }}>⚡ ezyreview</h1>
          <p style={{ fontSize: 12, color: "#6B7280", margin: 0 }}>Admin Panel</p>
        </div>
        <button onClick={onAdd} style={{
          background: "#4F46E5", color: "#fff", border: "none", borderRadius: 10,
          padding: "9px 18px", fontSize: 13, fontWeight: 600, cursor: "pointer",
          fontFamily: "'Poppins', sans-serif"
        }}>+ Add Business</button>
      </div>

      <div style={{ maxWidth: 680, margin: "0 auto", padding: "24px 16px" }}>
        <p style={{ fontSize: 13, color: "#6B7280", marginBottom: 16 }}>
          {businesses.length} business{businesses.length !== 1 ? "es" : ""}
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {businesses.map(b => (
            <div key={b.id} style={{
              background: "#fff", borderRadius: 16,
              border: `1.5px solid ${b.active ? "#E5E7EB" : "#F3F4F6"}`,
              padding: "16px 20px", opacity: b.active ? 1 : 0.55, transition: "all 0.2s"
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                {/* Logo */}
                <div style={{ width: 50, height: 50, borderRadius: "50%",
                  background: b.color + "20", border: `2px solid ${b.color}40`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 24, flexShrink: 0 }}>{b.logo}</div>

                {/* Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: 15, fontWeight: 600, margin: "0 0 2px", color: "#111827" }}>{b.name}</p>
                  <p style={{ fontSize: 12, color: "#6B7280", margin: 0 }}>{b.tagline}</p>
                  <p style={{ fontSize: 11, color: "#9CA3AF", margin: "2px 0 0" }}>{b.keywords.length} keywords</p>
                </div>

                {/* Buttons */}
                <div style={{ display: "flex", flexDirection: "column", gap: 6, flexShrink: 0 }}>
                  <button onClick={() => onPreview(b)} style={{
                    padding: "5px 12px", borderRadius: 8, fontSize: 12, fontWeight: 600,
                    border: `1.5px solid ${b.color}`, background: b.color + "10",
                    color: b.color, cursor: "pointer", fontFamily: "'Poppins', sans-serif"
                  }}>Preview</button>
                  <button onClick={() => onEdit(b)} style={{
                    padding: "5px 12px", borderRadius: 8, fontSize: 12,
                    border: "1.5px solid #E5E7EB", background: "#F9FAFB",
                    color: "#374151", cursor: "pointer", fontFamily: "'Poppins', sans-serif"
                  }}>Edit</button>
                </div>
              </div>

              {/* Footer row */}
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #F3F4F6",
                display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>

                {/* QR Button */}
                <button onClick={() => setQrBiz(qrBiz?.id === b.id ? null : b)} style={{
                  fontSize: 11, color: "#4F46E5", background: "#EEF2FF",
                  border: "none", padding: "4px 10px", borderRadius: 6,
                  cursor: "pointer", fontFamily: "'Poppins', sans-serif", fontWeight: 600
                }}>📷 QR Code</button>

                {/* Customer link */}
                <span style={{ fontSize: 11, color: "#6B7280", background: "#F3F4F6",
                  padding: "4px 10px", borderRadius: 6, fontFamily: "monospace",
                  overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 180
                }}>?biz={b.id}</span>

                {/* Active toggle */}
                <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 11, color: b.active ? "#16A34A" : "#9CA3AF", fontWeight: 500 }}>
                    {b.active ? "Active" : "Inactive"}
                  </span>
                  <div onClick={() => onToggle(b.id)} style={{
                    width: 36, height: 20, borderRadius: 10,
                    background: b.active ? "#4F46E5" : "#D1D5DB",
                    cursor: "pointer", position: "relative", transition: "background 0.2s"
                  }}>
                    <div style={{ position: "absolute", top: 2,
                      left: b.active ? 18 : 2, width: 16, height: 16,
                      borderRadius: "50%", background: "#fff",
                      transition: "left 0.2s", boxShadow: "0 1px 3px rgba(0,0,0,0.2)" }} />
                  </div>
                </div>
              </div>

              {/* QR Modal — inline below card */}
              {qrBiz?.id === b.id && (
                <div style={{ marginTop: 14, padding: 16, background: "#F9FAFB",
                  borderRadius: 12, border: "1px solid #E5E7EB", textAlign: "center" }}>
                  <p style={{ fontSize: 12, fontWeight: 600, color: "#374151", margin: "0 0 10px" }}>
                    📷 QR for {b.name}
                  </p>
                  <img
                    src={getQRUrl(b.id)}
                    alt={`QR code for ${b.name}`}
                    style={{ width: 160, height: 160, borderRadius: 8, border: "1px solid #E5E7EB" }}
                  />
                  <p style={{ fontSize: 11, color: "#9CA3AF", margin: "10px 0 0" }}>
                    Customer phone se scan kare → seedha review page khulega
                  </p>
                  <a href={getQRUrl(b.id)} download={`${b.name}-QR.png`} target="_blank" rel="noreferrer"
                    style={{ display: "inline-block", marginTop: 10, padding: "7px 18px",
                      borderRadius: 8, background: "#4F46E5", color: "#fff",
                      fontSize: 12, fontWeight: 600, textDecoration: "none", fontFamily: "'Poppins', sans-serif"
                    }}>⬇ Download QR</a>
                </div>
              )}
            </div>
          ))}
        </div>

        {businesses.length === 0 && (
          <div style={{ textAlign: "center", padding: "48px 0", color: "#9CA3AF" }}>
            <p style={{ fontSize: 32, margin: "0 0 12px" }}>🏪</p>
            <p style={{ fontSize: 15, fontWeight: 500 }}>No businesses yet</p>
            <p style={{ fontSize: 13 }}>Click "Add Business" to get started</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── BUSINESS FORM ────────────────────────────────────────────────────────────
function BusinessForm({ initial, onSave, onCancel }) {
  const blank = { name: "", tagline: "", logo: "🏪", color: "#4F46E5", googleUrl: "", keywords: [], active: true };
  const [form, setForm] = useState(initial || blank);
  const [kwInput, setKwInput] = useState("");
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const addKw = () => {
    const kw = kwInput.trim();
    if (kw && !form.keywords.includes(kw) && form.keywords.length < 12) {
      set("keywords", [...form.keywords, kw]); setKwInput("");
    }
  };
  const removeKw = (kw) => set("keywords", form.keywords.filter(k => k !== kw));
  const valid = form.name.trim() && form.tagline.trim() && form.keywords.length >= 3;

  return (
    <div style={{ minHeight: "100vh", background: "#F8F9FB", fontFamily: "'Poppins', sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet" />

      <div style={{ background: "#fff", borderBottom: "1px solid #E5E7EB", padding: "16px 24px",
        display: "flex", justifyContent: "space-between", alignItems: "center",
        position: "sticky", top: 0, zIndex: 10 }}>
        <h1 style={{ fontSize: 17, fontWeight: 700, margin: 0, color: "#111827" }}>
          {initial ? "Edit Business" : "Add Business"}
        </h1>
        <button onClick={onCancel} style={{ background: "none", border: "1.5px solid #E5E7EB",
          borderRadius: 8, padding: "6px 14px", fontSize: 13, cursor: "pointer",
          fontFamily: "'Poppins', sans-serif" }}>Cancel</button>
      </div>

      <div style={{ maxWidth: 480, margin: "0 auto", padding: "24px 16px 60px" }}>

        {/* Live preview */}
        <div style={{ background: "#fff", borderRadius: 14, border: "1.5px solid #E5E7EB",
          padding: 16, marginBottom: 20, display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 52, height: 52, borderRadius: "50%",
            background: form.color + "20", border: `2px solid ${form.color}50`,
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26 }}>{form.logo}</div>
          <div>
            <p style={{ fontSize: 15, fontWeight: 600, margin: "0 0 2px", color: "#111827" }}>{form.name || "Business Name"}</p>
            <p style={{ fontSize: 12, color: "#6B7280", margin: 0 }}>{form.tagline || "Type · Location"}</p>
          </div>
        </div>

        {/* Text fields */}
        {[
          ["Business Name","name","text","e.g. FitZone Gym"],
          ["Tagline","tagline","text","e.g. Gym · Ahmedabad, Gujarat"],
          ["Google Review URL","googleUrl","url","Paste your Google review link here"]
        ].map(([label, key, type, ph]) => (
          <div key={key} style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: "#374151", display: "block", marginBottom: 6 }}>{label}</label>
            <input type={type} value={form[key]} onChange={e => set(key, e.target.value)} placeholder={ph}
              style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1.5px solid #E5E7EB",
                fontSize: 14, fontFamily: "'Poppins', sans-serif", outline: "none",
                boxSizing: "border-box", background: "#fff" }} />
          </div>
        ))}

        {/* Logo picker */}
        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: "#374151", display: "block", marginBottom: 8 }}>Logo Emoji</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {EMOJIS.map(e => (
              <button key={e} onClick={() => set("logo", e)} style={{
                width: 40, height: 40, borderRadius: 10, fontSize: 20, cursor: "pointer",
                border: form.logo === e ? `2.5px solid #4F46E5` : "1.5px solid #E5E7EB",
                background: form.logo === e ? "#EEF2FF" : "#fff"
              }}>{e}</button>
            ))}
            <input value={form.logo} onChange={e => set("logo", e.target.value)} placeholder="✏️" maxLength={2}
              style={{ width: 40, height: 40, borderRadius: 10, border: "1.5px dashed #D1D5DB",
                textAlign: "center", fontSize: 18, fontFamily: "'Poppins', sans-serif",
                outline: "none", background: "#F9FAFB", cursor: "text" }} />
          </div>
        </div>

        {/* Color picker */}
        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: "#374151", display: "block", marginBottom: 8 }}>Brand Color</label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {COLORS.map(c => (
              <button key={c} onClick={() => set("color", c)} style={{
                width: 32, height: 32, borderRadius: "50%", background: c, cursor: "pointer",
                border: form.color === c ? "3px solid #111827" : "2px solid transparent",
                transition: "border 0.1s"
              }} />
            ))}
            <input type="color" value={form.color} onChange={e => set("color", e.target.value)}
              style={{ width: 32, height: 32, borderRadius: "50%", border: "none", cursor: "pointer", padding: 0 }} />
          </div>
        </div>

        {/* Keywords */}
        <div style={{ marginBottom: 24 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: "#374151", display: "block", marginBottom: 6 }}>
            Keywords ({form.keywords.length}/12 · minimum 3)
          </label>
          <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
            <input value={kwInput} onChange={e => setKwInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && addKw()}
              placeholder="e.g. Friendly staff" maxLength={40}
              style={{ flex: 1, padding: "10px 14px", borderRadius: 10, border: "1.5px solid #E5E7EB",
                fontSize: 14, fontFamily: "'Poppins', sans-serif", outline: "none" }} />
            <button onClick={addKw} disabled={form.keywords.length >= 12} style={{
              padding: "10px 16px", borderRadius: 10, border: "none",
              background: "#4F46E5", color: "#fff", fontSize: 13, fontWeight: 600,
              cursor: "pointer", fontFamily: "'Poppins', sans-serif"
            }}>Add</button>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
            {form.keywords.map(kw => (
              <span key={kw} style={{ display: "flex", alignItems: "center", gap: 5,
                padding: "5px 12px", borderRadius: 50,
                background: form.color + "15", border: `1px solid ${form.color}40`,
                fontSize: 12, color: form.color, fontWeight: 500 }}>
                {kw}
                <button onClick={() => removeKw(kw)} style={{
                  background: "none", border: "none", cursor: "pointer",
                  color: form.color, fontSize: 15, padding: 0, lineHeight: 1
                }}>×</button>
              </span>
            ))}
          </div>
        </div>

        <button onClick={() => valid && onSave({ ...form, id: form.id || generateId(), createdAt: form.createdAt || Date.now() })}
          disabled={!valid} style={{
            width: "100%", padding: 14, borderRadius: 12, border: "none",
            background: valid ? "#4F46E5" : "#E5E7EB",
            color: valid ? "#fff" : "#9CA3AF",
            fontSize: 15, fontWeight: 700, cursor: valid ? "pointer" : "not-allowed",
            fontFamily: "'Poppins', sans-serif", letterSpacing: "0.01em"
          }}>{initial ? "Save Changes" : "Create Business Page"}</button>

        {!valid && <p style={{ fontSize: 12, color: "#9CA3AF", textAlign: "center", marginTop: 8 }}>
          Fill all fields and add at least 3 keywords
        </p>}
      </div>
    </div>
  );
}

// ─── ROOT — smart routing ─────────────────────────────────────────────────────
export default function App() {
  const [businesses, setBusinesses] = useState(() => {
    try { const s = localStorage.getItem(STORAGE_KEY); return s ? JSON.parse(s) : DEFAULT_BUSINESSES; }
    catch { return DEFAULT_BUSINESSES; }
  });

  // Detect ?biz=ID in URL
  const params = new URLSearchParams(window.location.search);
  const bizIdFromUrl = params.get("biz");

  const [view, setView]         = useState(bizIdFromUrl ? "review" : "admin");
  const [editing, setEditing]   = useState(null);
  const [previewing, setPreviewing] = useState(null);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(businesses)); } catch {}
  }, [businesses]);

  // If URL has ?biz=ID → show ONLY the review page, nothing else
  if (bizIdFromUrl) {
    const biz = businesses.find(b => b.id === bizIdFromUrl && b.active);
    if (biz) return <ReviewPage business={biz} />;
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
        fontFamily: "'Poppins', sans-serif", flexDirection: "column", gap: 12, color: "#6B7280" }}>
        <p style={{ fontSize: 32 }}>🔍</p>
        <p style={{ fontSize: 15, fontWeight: 600 }}>Business not found</p>
        <p style={{ fontSize: 13 }}>This QR link may be inactive or incorrect.</p>
      </div>
    );
  }

  // Preview mode from admin
  if (view === "review" && previewing) {
    return <ReviewPage business={previewing} onBack={() => { setView("admin"); setPreviewing(null); }} />;
  }

  if (view === "form") {
    return <BusinessForm initial={editing}
      onSave={(b) => {
        setBusinesses(prev => prev.find(x => x.id === b.id) ? prev.map(x => x.id === b.id ? b : x) : [...prev, b]);
        setView("admin"); setEditing(null);
      }}
      onCancel={() => { setView("admin"); setEditing(null); }} />;
  }

  return (
    <AdminPanel
      businesses={businesses}
      onAdd={() => { setEditing(null); setView("form"); }}
      onEdit={(b) => { setEditing(b); setView("form"); }}
      onPreview={(b) => { setPreviewing(b); setView("review"); }}
      onToggle={(id) => setBusinesses(prev => prev.map(b => b.id === id ? { ...b, active: !b.active } : b))}
    />
  );
}
