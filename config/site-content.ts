// ============================================================
// Rampremi — editable text (SINGLE SOURCE OF TRUTH)
// ------------------------------------------------------------
// This file: config/site-content.ts
// Every user-visible string on the site lives here. Change any
// value and the site updates on next reload. Nothing else needs
// to be touched to rename titles, labels, buttons, or popups.
// ============================================================

export const siteContent = {
  brand: "Rampremi",
  tagline: "by @nowAradhya",
  navLeft: "Free for Everyone",
  aboutDeveloper: "About Developer",
  developerUrl: "https://nowaradhya.vercel.app/",
  heroTitle: "Ask Rampremi",
  heroSubtitle: "Rampremi doesn't save chat history (SAVE CHAT BEFORE LEAVING). No signup needed.",
  inputPlaceholder: "Ask Rampremi anything…",
  footerNote: "No data stored · Enter to send, Shift+Enter for new line",
  cooldownPrefix: "You can send your next message in",
  newChat: "New chat",
  saveChat: "Save chat",
  privacyTitle: "Privacy first",
  privacyBody: "No login. No history. Every visit starts fresh.",
  freeLabel: "Free plan",
  proLabel: "Rampremi Pro",
  unlockProBtn: "Unlock Pro",
  continueFree: "Continue with Free",
  upgradeFree: "Upgrade for Free",
  errorGeneric: "Something went wrong. Please try again later.",
  contactSupport: "Contact Support",
  supportEmail: "contactrampremi@gmail.com",
  whatsappUrl: "https://whatsapp.com/channel/0029VbCCEWvFcowGFmGJfB0h",
  suggestions: [
    "Explain quantum entanglement like I'm 12",
    "Plan a 7-day trip to Japan",
    "Create a high-protein meal plan",
    "Explain AI like I'm 10",
  ],
  unlockTitle: "Unlock Rampremi Pro",
  unlockSubtitle: "Enter today's Pro password",
  unlockJoinText: "Join our WhatsApp channel to get today's Pro password.",
  leaveTitle: "Leaving already?",
  leaveBody:
    "Rampremi doesn't save chat history. If you close the tab, this conversation is gone. Copy a summary so you can resume it later.",
  leaveCopy: "Copy Conversation Summary",
  leaveStay: "Stay on page",
  leaveClose: "Leave anyway",
} as const;
