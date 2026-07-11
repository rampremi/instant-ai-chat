// ============================================================
// Rampremi — editable text
// ------------------------------------------------------------
// All easily-editable UI text lives here. Change any string and
// the site updates on next reload. Mirrored (as commented HTML)
// in public/text.html for quick reference.
// ============================================================

export const siteContent = {
  brand: "Rampremi",
  tagline: "by @nowAradhya",
  navLeft: "Free for Everyone",
  aboutDeveloper: "About Developer",
  developerUrl: "https://nowaradhya.vercel.app/",
  heroTitle: "Ask Rampremi anything",
  heroSubtitle: "Free, private AI chat powered by NVIDIA. No signup, no history.",
  inputPlaceholder: "Ask Rampremi anything…",
  footerNote: "No data stored · Enter to send, Shift+Enter for new line",
  suggestions: [
    "Explain quantum entanglement like I'm 12",
    "Draft a punchy product launch tweet",
    "Refactor this Python loop to be idiomatic",
    "Give me a 20-min HIIT workout, no equipment",
  ],
  unlockTitle: "Unlock RAMPremi Pro",
  unlockSubtitle: "Enter today's Pro password",
  unlockJoinText: "Join our WhatsApp channel to get today's Pro password.",
  leaveTitle: "Leaving already?",
  leaveBody:
    "Rampremi doesn't save chat history. If you close the tab, this conversation is gone. Copy a summary so you can resume it later.",
  leaveCopy: "Copy Conversation Summary",
  leaveStay: "Stay on page",
  leaveClose: "Leave anyway",
} as const;