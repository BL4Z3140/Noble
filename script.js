
"use strict";

/* =========================================
   NOBLE AI — BLOCK 1
   UTILITIES & CONFIGURATION
========================================= */

const $ = (id) => document.getElementById(id);

const BACKEND_URL = "https://noble-ai-13ol.onrender.com";

const STORAGE_KEYS = {
  chats: "noble_chats_v2",
  settings: "noble_settings_v2",
  profile: "noble_profile_v2",
  pro: "noble_pro_v2"
};

const PERSONALITIES = [
  "balanced",
  "friendly",
  "professional",
  "funny"
];

const elements = {
  sidebar: $("sidebar"),
  sidebarBackdrop: $("sidebarBackdrop"),
  menuBtn: $("menuBtn"),
  closeSidebarBtn: $("closeSidebarBtn"),
  newChatBtn: $("newChatBtn"),
  chatHistory: $("chatHistory"),
  messages: $("messages"),
  welcome: $("welcome"),

  userInput: $("userInput"),
  sendBtn: $("sendBtn"),
  stopBtn: $("stopBtn"),
  attachBtn: $("attachBtn"),
  fileInput: $("fileInput"),
  filePreview: $("filePreview"),
  voiceBtn: $("voiceBtn"),

  settingsBtn: $("settingsBtn"),
  closeSettingsBtn: $("closeSettingsBtn"),
  settingsModal: $("settingsModal"),
  saveSettingsBtn: $("saveSettingsBtn"),
  themeBtn: $("themeBtn"),
  topThemeBtn: $("topThemeBtn"),
  themeSelect: $("themeSelect"),
  enterToSend: $("enterToSend"),

  accountBtn: $("accountBtn"),
  accountModal: $("accountModal"),
  closeAccountBtn: $("closeAccountBtn"),
  saveAccountBtn: $("saveAccountBtn"),
  profileNameInput: $("profileNameInput"),
  usernameInput: $("usernameInput"),
  accentColorInput: $("accentColorInput"),
  personalitySelect: $("personalitySelect"),
  profileImageInput: $("profileImageInput"),
  accountAvatarPreview: $("accountAvatarPreview"),
  sidebarProfileAvatar: $("sidebarProfileAvatar"),
  sidebarProfileName: $("sidebarProfileName"),
  sidebarProfileStatus: $("sidebarProfileStatus"),

  proBtn: $("proBtn"),
  proModal: $("proModal"),
  closeProBtn: $("closeProBtn"),
  activateProBtn: $("activateProBtn"),
  deactivateProBtn: $("deactivateProBtn"),
  proStatusText: $("proStatusText"),
  proStatusDescription: $("proStatusDescription"),

  persistentAvatarBar: $("persistentAvatarBar"),
  chatAvatar: $("chatAvatar"),
  avatarActivity: $("avatarActivity"),

  accountPreviewName: $("accountPreviewName"),
  customAvatarPreview: $("customAvatarPreview"),
  customAvatarStatus: $("customAvatarStatus"),
  openPersonalityFromSettings: $("openPersonalityFromSettings")
};

/* =========================================
   BASIC UTILITIES
========================================= */

function createId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showToast(message) {
  let toast = $("nobleToast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "nobleToast";
    toast.className = "noble-toast";
    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toast._timer);

  toast._timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

function scrollToBottom() {
  if (elements.messages) {
    elements.messages.scrollTop =
      elements.messages.scrollHeight;
  }
}

function formatText(text) {
  let safe = escapeHTML(text || "");

  safe = safe.replace(
    /```([\s\S]*?)```/g,
    (_, code) => `<pre><code>${code.trim()}</code></pre>`
  );

  safe = safe.replace(/`([^`]+)`/g, "<code>$1</code>");
  safe = safe.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
  safe = safe.replace(/\*(.*?)\*/g, "<em>$1</em>");
  safe = safe.replace(/\n/g, "<br>");

  return safe;
}
/* =========================================
   NOBLE AI — BLOCK 2
   STATE & STORAGE
========================================= */

let chats = [];
let currentChatId = null;

let selectedFiles = [];
let controller = null;
let isGenerating = false;
let recognition = null;

let settings = {
  theme: "dark",
  enterToSend: true
};

let profile = {
  name: "Noble User",
  username: "@nobleuser",
  accent: "#a78bfa",
  personality: "balanced",
  picture: ""
};

let isPro = false;

/* =========================================
   LOAD STORAGE
========================================= */

function loadStorage() {
  try {
    chats =
      JSON.parse(localStorage.getItem(STORAGE_KEYS.chats)) || [];

    settings = {
      ...settings,
      ...(JSON.parse(
        localStorage.getItem(STORAGE_KEYS.settings)
      ) || {})
    };

    profile = {
      ...profile,
      ...(JSON.parse(
        localStorage.getItem(STORAGE_KEYS.profile)
      ) || {})
    };

    isPro =
      localStorage.getItem(STORAGE_KEYS.pro) === "true";

    if (!PERSONALITIES.includes(profile.personality)) {
      profile.personality = "balanced";
    }

    if (!["dark", "light"].includes(settings.theme)) {
      settings.theme = "dark";
    }

    if (!Array.isArray(chats)) {
      chats = [];
    }

  } catch (error) {
    console.error("Storage loading error:", error);

    chats = [];
    isPro = false;
  }
}

/* =========================================
   SAVE STORAGE
========================================= */

function saveStorage() {
  try {
    localStorage.setItem(
      STORAGE_KEYS.chats,
      JSON.stringify(chats)
    );

    localStorage.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify(settings)
    );

    localStorage.setItem(
      STORAGE_KEYS.profile,
      JSON.stringify(profile)
    );

    localStorage.setItem(
      STORAGE_KEYS.pro,
      String(isPro)
    );

  } catch (error) {
    console.error("Storage error:", error);

    showToast(
      "Storage full. Try deleting some old chats."
    );
  }
}
/* =========================================
   NOBLE AI — BLOCK 3
   AVATAR SYSTEM
========================================= */

function setAvatarExpression(expression = "idle") {
  document.querySelectorAll(".noble-avatar").forEach((avatar) => {
    avatar.classList.remove(
      "happy",
      "thinking",
      "surprised",
      "confused",
      "talking"
    );

    if (expression !== "idle") {
      avatar.classList.add(expression);
    }
  });
}

/* =========================================
   TALKING ANIMATION
========================================= */

function setAvatarTalking(active) {
  document.querySelectorAll(".noble-avatar").forEach((avatar) => {
    avatar.classList.toggle("talking", Boolean(active));
  });
}

/* =========================================
   AVATAR ACTIVITY TEXT
========================================= */

function setAvatarActivity(message) {
  if (elements.avatarActivity) {
    elements.avatarActivity.textContent = message;
  }
}

/* =========================================
   RESPONSE-BASED EXPRESSIONS
========================================= */

function updateAvatarExpressionFromReply(reply) {
  const text = String(reply || "").toLowerCase();

  if (/sorry|confused|unclear|misunderstand/.test(text)) {
    setAvatarExpression("confused");
  } else if (/wow|amazing|surprise|incredible/.test(text)) {
    setAvatarExpression("surprised");
  } else if (/great|awesome|glad|happy|perfect|welcome/.test(text)) {
    setAvatarExpression("happy");
  } else {
    setAvatarExpression("idle");
  }

  setAvatarActivity("Online • Ready to help");
}
/* =========================================
   NOBLE AI — BLOCK 4
   PROFILE & CUSTOMIZATION
========================================= */

function updateProfileUI() {
  const name = profile.name || "Noble User";
  const username = profile.username || "@nobleuser";

  if (elements.sidebarProfileName) {
    elements.sidebarProfileName.textContent = name;
  }

  if (elements.sidebarProfileStatus) {
    elements.sidebarProfileStatus.textContent =
      isPro ? "Noble Pro Member" : username;
  }

  if (elements.accountPreviewName) {
    elements.accountPreviewName.textContent = name;
  }

  if (elements.profileNameInput) {
    elements.profileNameInput.value = name;
  }

  if (elements.usernameInput) {
    elements.usernameInput.value = username;
  }

  if (elements.accentColorInput) {
    elements.accentColorInput.value = profile.accent;
  }

  if (elements.personalitySelect) {
    elements.personalitySelect.value = profile.personality;
  }

  document.documentElement.style.setProperty(
    "--accent",
    profile.accent
  );

  const avatarElements = [
    elements.sidebarProfileAvatar,
    elements.accountAvatarPreview,
    elements.customAvatarPreview
  ];

  avatarElements.forEach((avatar) => {
    if (!avatar) return;

    if (profile.picture) {
      const image = document.createElement("img");
      image.src = profile.picture;
      image.alt = "Profile picture";

      avatar.replaceChildren(image);
    } else {
      avatar.textContent =
        name.charAt(0).toUpperCase();
    }
  });

  updateProUI();
}

/* =========================================
   SAVE PROFILE
========================================= */

function saveProfile() {
  profile.name =
    elements.profileNameInput?.value.trim() || "Noble User";

  profile.username =
    elements.usernameInput?.value.trim() || "@nobleuser";

  if (!profile.username.startsWith("@")) {
    profile.username = "@" + profile.username;
  }

  profile.accent =
    elements.accentColorInput?.value || "#a78bfa";

  profile.personality =
    elements.personalitySelect?.value || "balanced";

  updateProfileUI();
  saveStorage();

  closeModal(elements.accountModal);
  showToast("Profile updated successfully!");
}

/* =========================================
   LIVE PROFILE PREVIEW
========================================= */

function previewProfile() {
  const name = elements.profileNameInput?.value.trim();

  if (elements.accountPreviewName) {
    elements.accountPreviewName.textContent =
      name || "Noble User";
  }

  if (elements.customAvatarPreview && !profile.picture) {
    elements.customAvatarPreview.textContent =
      (name || "N").charAt(0).toUpperCase();
  }

  const color = elements.accentColorInput?.value;

  if (color) {
    document.documentElement.style.setProperty(
      "--accent",
      color
    );
  }
}

/* =========================================
   PROFILE IMAGE UPLOAD
========================================= */

function handleProfileImage(event) {
  const file = event.target.files?.[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    showToast("Please select an image.");
    return;
  }

  if (file.size > 3 * 1024 * 1024) {
    showToast("Image must be smaller than 3 MB.");
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    const image = new Image();

    image.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      const maxSize = 300;

      const scale = Math.min(
        maxSize / image.width,
        maxSize / image.height,
        1
      );

      canvas.width = image.width * scale;
      canvas.height = image.height * scale;

      ctx.drawImage(
        image,
        0,
        0,
        canvas.width,
        canvas.height
      );

      profile.picture = canvas.toDataURL(
        "image/jpeg",
        0.8
      );

      updateProfileUI();
      saveStorage();

      showToast("Profile picture updated!");
    };

    image.src = reader.result;
  };

  reader.readAsDataURL(file);
         }
/* =========================================
   NOBLE AI — BLOCK 5
   THEME SYSTEM
========================================= */

function applyTheme() {
  document.documentElement.dataset.theme = settings.theme;
  document.body.dataset.theme = settings.theme;

  document.documentElement.classList.toggle(
    "light",
    settings.theme === "light"
  );

  if (elements.themeSelect) {
    elements.themeSelect.value = settings.theme;
  }
}

/* =========================================
   TOGGLE DARK / LIGHT
========================================= */

function toggleTheme() {
  settings.theme =
    settings.theme === "dark" ? "light" : "dark";

  applyTheme();
  saveStorage();
}

/* =========================================
   SAVE SETTINGS
========================================= */

function saveSettings() {
  settings.theme =
    elements.themeSelect?.value || "dark";

  settings.enterToSend =
    elements.enterToSend?.checked ?? true;

  applyTheme();
  saveStorage();

  closeModal(elements.settingsModal);

  showToast("Settings saved!");
}
/* =========================================
   NOBLE AI — BLOCK 6
   MODAL SYSTEM
========================================= */

/* =========================================
   OPEN MODAL
========================================= */

function openModal(modal) {
  if (!modal) return;

  modal.classList.add("active");
}

/* =========================================
   CLOSE MODAL
========================================= */

function closeModal(modal) {
  if (!modal) return;

  modal.classList.remove("active");
}

/* =========================================
   CLOSE ALL MODALS
========================================= */

function closeAllModals() {
  [
    elements.settingsModal,
    elements.accountModal,
    elements.proModal
  ].forEach((modal) => {
    closeModal(modal);
  });
}
/* =========================================
   NOBLE AI — BLOCK 7
   SIDEBAR SYSTEM
========================================= */

/* =========================================
   OPEN SIDEBAR
========================================= */

function openSidebar() {
  elements.sidebar?.classList.add("open");

  elements.sidebarBackdrop?.classList.add("active");
}

/* =========================================
   CLOSE SIDEBAR
========================================= */

function closeSidebar() {
  elements.sidebar?.classList.remove("open");

  elements.sidebarBackdrop?.classList.remove("active");
}
/* =========================================
   BLOCK 8 — CHAT MANAGEMENT
========================================= */

function createChat() {
  const chat = {
    id: createId(),
    title: "New Chat",
    messages: [],
    createdAt: Date.now()
  };

  chats.unshift(chat);
  currentChatId = chat.id;

  saveStorage();
  renderHistory();
  renderMessages();

  return chat;
}

function getCurrentChat() {
  return chats.find(
    (chat) => chat.id === currentChatId
  );
}

function newChat() {
  if (isGenerating) {
    stopGeneration();
  }

  createChat();
  closeSidebar();

  elements.userInput?.focus();
}

function updateChatTitle(chat) {
  if (!chat || chat.messages.length !== 1) return;

  const firstMessage = chat.messages[0].content || "";

  chat.title = firstMessage.length > 30
    ? firstMessage.slice(0, 30) + "..."
    : firstMessage || "New Chat";
}

/* =========================================
   RENDER CHAT HISTORY
========================================= */

function renderHistory() {
  if (!elements.chatHistory) return;

  elements.chatHistory.innerHTML = "";

  chats.forEach((chat) => {
    const item = document.createElement("button");

    item.className = "history-item";
    item.type = "button";

    if (chat.id === currentChatId) {
      item.classList.add("active");
    }

    const icon = document.createElement("span");
    icon.className = "history-icon";
    icon.textContent = "◷";

    const title = document.createElement("span");
    title.className = "history-title";
    title.textContent = chat.title || "New Chat";

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-chat";
    deleteButton.type = "button";
    deleteButton.textContent = "×";
    deleteButton.title = "Delete chat";

    item.append(icon, title, deleteButton);

    item.addEventListener("click", (event) => {
      if (event.target.closest(".delete-chat")) return;

      currentChatId = chat.id;

      renderHistory();
      renderMessages();
      closeSidebar();
    });

    deleteButton.addEventListener("click", (event) => {
      event.stopPropagation();

      chats = chats.filter((c) => c.id !== chat.id);

      if (currentChatId === chat.id) {
        currentChatId = chats[0]?.id || null;
      }

      if (!currentChatId) {
        createChat();
      }

      saveStorage();
      renderHistory();
      renderMessages();

      showToast("Chat deleted.");
    });

    elements.chatHistory.appendChild(item);
  });
}

/* =========================================
   RENDER MESSAGES
========================================= */

function renderMessages() {
  if (!elements.messages) return;

  const chat = getCurrentChat();

  elements.messages.innerHTML = "";

  if (!chat || chat.messages.length === 0) {
    if (elements.welcome) {
      elements.messages.appendChild(elements.welcome);
    }

    return;
  }

  chat.messages.forEach((message) => {
    addMessageToScreen(
      message.role,
      message.content
    );
  });

  scrollToBottom();
}

/* =========================================
   ADD MESSAGE TO SCREEN
========================================= */

function addMessageToScreen(role, content) {
  const wrapper = document.createElement("div");

  wrapper.className = `message ${role}-message`;

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";

  avatar.textContent = role === "user" ? "You" : "N";

  const bubble = document.createElement("div");
  bubble.className = "message-content";

  if (role === "assistant") {
    bubble.innerHTML = formatText(content);
  } else {
    bubble.textContent = content;
  }

  wrapper.append(avatar, bubble);

  elements.messages.appendChild(wrapper);

  return wrapper;
}

/* =========================================
   ADD MESSAGE TO CHAT
========================================= */

function addMessage(role, content) {
  const chat = getCurrentChat();

  if (!chat) return;

  chat.messages.push({
    role,
    content,
    timestamp: Date.now()
  });

  if (role === "user") {
    updateChatTitle(chat);
  }

  saveStorage();
  renderHistory();

  return addMessageToScreen(role, content);
}
/* =========================================
   BLOCK 9 — TYPING INDICATOR
========================================= */

function showTypingIndicator() {
  removeTypingIndicator();

  const typing = document.createElement("div");

  typing.id = "nobleTyping";
  typing.className = "message assistant-message";

  typing.innerHTML = `
    <div class="message-avatar">N</div>

    <div class="message-content typing-indicator">
      <span></span>
      <span></span>
      <span></span>
    </div>
  `;

  elements.messages?.appendChild(typing);

  scrollToBottom();
}

/* =========================================
   REMOVE TYPING INDICATOR
========================================= */

function removeTypingIndicator() {
  $("nobleTyping")?.remove();
}
/* =========================================
   BLOCK 10 — FILE ATTACHMENTS
========================================= */

function handleFiles(files) {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "text/plain"
  ];

  for (const file of Array.from(files)) {

    if (selectedFiles.length >= 5) {
      showToast("Maximum 5 files allowed.");
      break;
    }

    if (!allowedTypes.includes(file.type)) {
      showToast(`Unsupported file: ${file.name}`);
      continue;
    }

    if (file.size > 8 * 1024 * 1024) {
      showToast(`${file.name} is larger than 8 MB.`);
      continue;
    }

    selectedFiles.push(file);
  }

  renderFilePreview();
}

/* =========================================
   RENDER FILE PREVIEW
========================================= */

function renderFilePreview() {
  if (!elements.filePreview) return;

  elements.filePreview.innerHTML = "";

  selectedFiles.forEach((file, index) => {
    const chip = document.createElement("div");

    chip.className = "file-preview";

    const name = document.createElement("span");
    name.textContent = file.name;

    const remove = document.createElement("button");

    remove.type = "button";
    remove.textContent = "×";
    remove.title = "Remove file";

    remove.addEventListener("click", () => {
      selectedFiles.splice(index, 1);

      renderFilePreview();
    });

    chip.append(name, remove);

    elements.filePreview.appendChild(chip);
  });
}
/* =========================================
   BLOCK 11 — PERSONALITY SYSTEM
========================================= */

function getPersonalityInstruction() {
  const instructions = {
    balanced:
      "Use a balanced, helpful, clear and natural communication style.",

    friendly:
      "Use a warm, friendly and encouraging communication style.",

    professional:
      "Use a professional, precise and structured communication style.",

    funny:
      "Use a witty, playful and humorous communication style when appropriate. Keep answers useful and respectful."
  };

  return instructions[profile.personality] ||
    instructions.balanced;
}
/* =========================================
   BLOCK 12 — SEND MESSAGE & BACKEND
========================================= */

async function sendMessage() {
  if (isGenerating) return;

  const text = elements.userInput?.value.trim();

  if (!text && selectedFiles.length === 0) return;

  if (!getCurrentChat()) {
    createChat();
  }

  const chat = getCurrentChat();

  const userMessage =
    text || "Please analyze the attached file.";

  elements.userInput.value = "";
  elements.userInput.style.height = "auto";

  addMessage("user", userMessage);

  const filesToSend = [...selectedFiles];

  selectedFiles = [];
  renderFilePreview();

  isGenerating = true;
  controller = new AbortController();

  elements.sendBtn?.classList.add("hidden");
  elements.stopBtn?.classList.remove("hidden");

  setAvatarExpression("thinking");
  setAvatarActivity("Thinking...");

  showTypingIndicator();

  try {
    const personalityMessage = {
      role: "system",
      content:
        "Communication style preference: " +
        getPersonalityInstruction() +
        " Follow this style while following all higher-priority instructions."
    };

    const conversation = [
      personalityMessage,
      ...chat.messages.map((message) => ({
        role: message.role,
        content: message.content
      }))
    ];

    const formData = new FormData();

    formData.append(
      "messages",
      JSON.stringify(conversation)
    );

    filesToSend.forEach((file) => {
      formData.append("files", file);
    });

    const response = await fetch(
      `${BACKEND_URL}/chat`,
      {
        method: "POST",
        body: formData,
        signal: controller.signal
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.error ||
        data.message ||
        `Server error: ${response.status}`
      );
    }

    const reply = data.reply || data.message;

    if (!reply) {
      throw new Error(
        "The server returned an empty response."
      );
    }

    removeTypingIndicator();

    addMessage("assistant", reply);

    updateAvatarExpressionFromReply(reply);

  } catch (error) {
    removeTypingIndicator();

    if (error.name === "AbortError") {
      setAvatarActivity("Generation stopped");
      setAvatarExpression("idle");

    } else {
      console.error("Noble AI error:", error);

      addMessage(
        "assistant",
        "Sorry, something went wrong. Please try again.\n\nError: " +
        error.message
      );

      setAvatarActivity("Connection issue");
      setAvatarExpression("confused");
    }

  } finally {
    isGenerating = false;
    controller = null;

    elements.sendBtn?.classList.remove("hidden");
    elements.stopBtn?.classList.add("hidden");

    saveStorage();
    scrollToBottom();
  }
}

/* =========================================
   STOP GENERATION
========================================= */

function stopGeneration() {
  if (controller) {
    controller.abort();
  }
}
/* =========================================
   BLOCK 13 — VOICE INPUT
========================================= */

function startVoiceInput() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    showToast(
      "Voice input is not supported in this browser."
    );
    return;
  }

  if (recognition) {
    recognition.stop();
    recognition = null;
    return;
  }

  recognition = new SpeechRecognition();

  recognition.lang = "en-IN";
  recognition.interimResults = true;
  recognition.continuous = false;

  recognition.onstart = () => {
    elements.voiceBtn?.classList.add("recording");
    showToast("Listening...");
  };

  recognition.onresult = (event) => {
    let transcript = "";

    for (
      let i = event.resultIndex;
      i < event.results.length;
      i++
    ) {
      transcript += event.results[i][0].transcript;
    }

    elements.userInput.value = transcript;

    elements.userInput.dispatchEvent(
      new Event("input")
    );
  };

  recognition.onerror = () => {
    showToast("Voice input failed. Try again.");
  };

  recognition.onend = () => {
    elements.voiceBtn?.classList.remove("recording");
    recognition = null;
  };

  recognition.start();
}
/* =========================================
   BLOCK 14 — PRO SYSTEM
========================================= */

function updateProUI() {
  if (elements.proStatusText) {
    elements.proStatusText.textContent =
      isPro ? "Noble Pro Active" : "Free Plan";
  }

  if (elements.proStatusDescription) {
    elements.proStatusDescription.textContent =
      isPro
        ? "Demo Pro status is enabled on this device."
        : "You are currently using the free plan.";
  }

  if (elements.activateProBtn) {
    elements.activateProBtn.classList.toggle("hidden", isPro);
  }

  if (elements.deactivateProBtn) {
    elements.deactivateProBtn.classList.toggle("hidden", !isPro);
  }

  if (elements.customAvatarStatus) {
    elements.customAvatarStatus.textContent =
      isPro ? "PRO AVATAR" : "FREE AVATAR";
  }

  document.querySelectorAll(".noble-avatar").forEach((avatar) => {
    avatar.classList.toggle("pro-avatar", isPro);
  });
}

function activatePro() {
  isPro = true;

  saveStorage();
  updateProfileUI();

  showToast("Demo Pro activated!");
}

function deactivatePro() {
  isPro = false;

  saveStorage();
  updateProfileUI();

  showToast("Demo Pro deactivated.");
}
/* =========================================
   BLOCK 15 — SUGGESTIONS & INPUT
========================================= */

function handleSuggestion(event) {
  const suggestion = event.target.closest(".suggestion");

  if (!suggestion) return;

  const text =
    suggestion.dataset.prompt ||
    suggestion.textContent.trim();

  if (!text) return;

  elements.userInput.value = text;
  elements.userInput.focus();

  elements.userInput.dispatchEvent(
    new Event("input")
  );
}

/* =========================================
   INPUT AUTO RESIZE
========================================= */

function resizeInput() {
  if (!elements.userInput) return;

  elements.userInput.style.height = "auto";

  elements.userInput.style.height =
    Math.min(elements.userInput.scrollHeight, 180) + "px";
}
/* =========================================
   BLOCK 16 — COLOR PRESETS
========================================= */

function handleColorPreset(event) {
  const button = event.target.closest(".color-preset");

  if (!button) return;

  const color = button.dataset.color;

  if (!color) return;

  profile.accent = color;

  if (elements.accentColorInput) {
    elements.accentColorInput.value = color;
  }

  document.documentElement.style.setProperty(
    "--accent",
    color
  );

  document.querySelectorAll(".color-preset").forEach((item) => {
    item.classList.toggle("active", item === button);
  });
}
/* =========================================
   BLOCK 17 — EVENTS SYSTEM
========================================= */

function bindEvents() {

  /* Sidebar */

  elements.menuBtn?.addEventListener(
    "click",
    openSidebar
  );

  elements.closeSidebarBtn?.addEventListener(
    "click",
    closeSidebar
  );

  elements.sidebarBackdrop?.addEventListener(
    "click",
    closeSidebar
  );

  elements.newChatBtn?.addEventListener(
    "click",
    newChat
  );

  /* Chat */

  elements.sendBtn?.addEventListener(
    "click",
    sendMessage
  );

  elements.stopBtn?.addEventListener(
    "click",
    stopGeneration
  );

  /* Attachments */

  elements.attachBtn?.addEventListener("click", () => {
    elements.fileInput?.click();
  });

  elements.fileInput?.addEventListener("change", (event) => {
    handleFiles(event.target.files);
    event.target.value = "";
  });

  /* Voice */

  elements.voiceBtn?.addEventListener(
    "click",
    startVoiceInput
  );

  /* Input */

  elements.userInput?.addEventListener(
    "input",
    resizeInput
  );

  elements.userInput?.addEventListener("keydown", (event) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      settings.enterToSend
    ) {
      event.preventDefault();
      sendMessage();
    }
  });

  /* Theme */

  elements.themeBtn?.addEventListener(
    "click",
    toggleTheme
  );

  elements.topThemeBtn?.addEventListener(
    "click",
    toggleTheme
  );

  /* Settings */

  elements.settingsBtn?.addEventListener("click", () => {
    if (elements.themeSelect) {
      elements.themeSelect.value = settings.theme;
    }

    if (elements.enterToSend) {
      elements.enterToSend.checked = settings.enterToSend;
    }

    openModal(elements.settingsModal);
    closeSidebar();
  });

  elements.closeSettingsBtn?.addEventListener(
    "click",
    () => closeModal(elements.settingsModal)
  );

  elements.saveSettingsBtn?.addEventListener(
    "click",
    saveSettings
  );

  /* Account */

  elements.accountBtn?.addEventListener("click", () => {
    updateProfileUI();
    openModal(elements.accountModal);
    closeSidebar();
  });

  elements.closeAccountBtn?.addEventListener(
    "click",
    () => closeModal(elements.accountModal)
  );

  elements.saveAccountBtn?.addEventListener(
    "click",
    saveProfile
  );

  elements.profileNameInput?.addEventListener(
    "input",
    previewProfile
  );

  elements.accentColorInput?.addEventListener("input", (event) => {
    document.documentElement.style.setProperty(
      "--accent",
      event.target.value
    );
  });

  elements.profileImageInput?.addEventListener(
    "change",
    handleProfileImage
  );

  elements.personalitySelect?.addEventListener(
    "change",
    (event) => {
      profile.personality = event.target.value;
    }
  );

  document.addEventListener(
    "click",
    handleColorPreset
  );

  /* Pro */

  elements.proBtn?.addEventListener("click", () => {
    updateProUI();
    openModal(elements.proModal);
    closeSidebar();
  });

  elements.closeProBtn?.addEventListener(
    "click",
    () => closeModal(elements.proModal)
  );

  elements.activateProBtn?.addEventListener(
    "click",
    activatePro
  );

  elements.deactivateProBtn?.addEventListener(
    "click",
    deactivatePro
  );

  /* Personality shortcut */

  elements.openPersonalityFromSettings?.addEventListener(
    "click",
    () => {
      closeModal(elements.settingsModal);
      updateProfileUI();
      openModal(elements.accountModal);

      setTimeout(() => {
        elements.personalitySelect?.focus();
      }, 100);
    }
  );

  /* Suggestions */

  elements.welcome?.addEventListener(
    "click",
    handleSuggestion
  );

  /* Keyboard shortcuts */

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeSidebar();
      closeAllModals();
    }
  });

  /* Close modal by clicking outside */

  [
    elements.settingsModal,
    elements.accountModal,
    elements.proModal
  ].forEach((modal) => {
    modal?.addEventListener("click", (event) => {
      if (event.target === modal) {
        closeModal(modal);
      }
    });
  });
}
/* =========================================
   BLOCK 18 — INITIALIZATION
========================================= */

function initializeNoble() {

  /* Load saved data */

  loadStorage();

  /* Restore or create chat */

  if (!chats.length) {
    createChat();
  } else {
    currentChatId = chats[0].id;
  }

  /* Apply saved settings */

  applyTheme();

  /* Update account and Pro UI */

  updateProfileUI();

  /* Render chat interface */

  renderHistory();
  renderMessages();

  /* Connect all events */

  bindEvents();

  /* Default avatar state */

  setAvatarExpression("idle");

  setAvatarActivity(
    "Online • Ready to help"
  );

  console.log(
    "Noble AI initialized successfully."
  );
}

/* =========================================
   START NOBLE AI
========================================= */

initializeNoble();
