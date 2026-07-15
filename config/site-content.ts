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
  heroSubtitle: "Save Chat Before Leaving. Say Continue if Bot Stops",
  inputPlaceholder: "Ask Rampremi anything…",
  footerNote: "Made with ❤️ by Aradhya",
  footerAuthorLabel: "Aradhya",
  footerAuthorUrl: "https://nowaradhya.vercel.app/",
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
  slowModelTitle: "This model is taking a while",
  slowModelBody:
    "The selected model looks overloaded. Switch to the fastest available model and keep this conversation?",
  slowModelConfirm: "Switch to fastest",
  slowModelCancel: "Keep waiting",
  voiceCancel: "Cancel",
  voiceStop: "Tap to stop",
  voiceListening: "Listening…",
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
  // Rotating loading messages shown while the AI is thinking.
  loadingMessages: [
    "Consulting the neural swarm…",
    "Bribing the GPUs with coffee ☕",
    "Warming up the silicon brain…",
    "Untangling a few billion parameters…",
    "Chasing photons through the cache…",
    "Rummaging through Rampremi's memory…",
    "Compiling a witty response…",
    "Aligning the stars (and tokens)…",
    "Whispering to the transformers…",
    "Sharpening every adjective…",
    "Consulting the digital ancients…",
    "Almost there — polishing the answer ✨",
  ],
  loadingLongWait: "Long answer incoming — hang tight, it'll be worth it.",
} as const;
