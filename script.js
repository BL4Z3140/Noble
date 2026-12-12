
"use strict";

/* =========================================
   NOBLE AI — COMPLETE REPLACEMENT SCRIPT
   BLOCK 1 OF 2
========================================= */

const $ = id => document.getElementById(id);

const BACKEND_URL = "https://noble-ai-13ol.onrender.com";

/* =========================================
   DOM ELEMENTS
========================================= */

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
  proStatusDescription: $("proStatusDescription")
};

/* =========================================
   APPLICATION STATE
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
   STORAGE
========================================= */

function loadStorage() {
  try {
    const savedChats = JSON.parse(
      localStorage.getItem("noble_chats") || "[]"
    );

    chats = Array.isArray(savedChats)
      ? savedChats.filter(chat =>
          chat &&
          typeof chat.id === "string" &&
          Array.isArray(chat.messages)
        )
      : [];

    const savedSettings = JSON.parse(
      localStorage.getItem("noble_settings") || "{}"
    );

    settings = {
      ...settings,
      ...savedSettings
    };

    const savedProfile = JSON.parse(
      localStorage.getItem("noble_profile") || "{}"
    );

    profile = {
      ...profile,
      ...savedProfile
    };

    isPro =
      localStorage.getItem("noble_pro_demo") === "true";

  } catch (error) {
    console.error("Storage loading failed:", error);
    chats = [];
  }

  if (!["dark", "light"].includes(settings.theme)) {
    settings.theme = "dark";
  }

  if (
    !["balanced", "friendly", "professional", "funny"]
      .includes(profile.personality)
  ) {
    profile.personality = "balanced";
  }
}

function saveChats() {
  try {
    localStorage.setItem(
      "noble_chats",
      JSON.stringify(chats)
    );
  } catch (error) {
    console.error("Could not save chats:", error);
    showToast("Storage full. Some chats may not be saved.");
  }
}

function saveSettings() {
  try {
    localStorage.setItem(
      "noble_settings",
      JSON.stringify(settings)
    );
  } catch (error) {
    showToast("Could not save settings.");
  }
}

function saveProfile() {
  try {
    localStorage.setItem(
      "noble_profile",
      JSON.stringify(profile)
    );
  } catch (error) {
    showToast("Profile storage is full. Try a smaller picture.");
  }
}

/* =========================================
   UTILITIES
========================================= */

function createId() {
  return (
    Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8)
  );
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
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

    Object.assign(toast.style, {
      position: "fixed",
      bottom: "95px",
      left: "50%",
      transform: "translateX(-50%)",
      padding: "11px 17px",
      background: "#242638",
      color: "#fff",
      borderRadius: "10px",
      fontSize: "12px",
      zIndex: "9999",
      boxShadow: "0 8px 25px #0005",
      maxWidth: "90%",
      textAlign: "center"
    });

    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.style.display = "block";

  clearTimeout(toast.hideTimer);

  toast.hideTimer = setTimeout(() => {
    toast.style.display = "none";
  }, 2800);
}

function on(element, event, callback) {
  if (element) {
    element.addEventListener(event, callback);
  }
}

function scrollToBottom() {
  if (!elements.messages) return;

  elements.messages.scrollTop =
    elements.messages.scrollHeight;
}

/* =========================================
   SAFE MESSAGE FORMATTING
========================================= */

function formatText(text) {
  let html = escapeHTML(text);
  const codeBlocks = [];

  html = html.replace(
    /```([\w-]*)\n?([\s\S]*?)```/g,
    (_, language, code) => {
      const index = codeBlocks.length;

      codeBlocks.push(
        `<pre><code>${code.trim()}</code></pre>`
      );

      return `NOBLECODE${index}END`;
    }
  );

  html = html.replace(
    /`([^`\n]+)`/g,
    "<code>$1</code>"
  );

  html = html.replace(
    /\*\*(.*?)\*\*/g,
    "<strong>$1</strong>"
  );

  html = html.replace(
    /\*(.*?)\*/g,
    "<em>$1</em>"
  );

  html = html.replace(
    /^### (.*)$/gm,
    "<h3>$1</h3>"
  );

  html = html.replace(
    /^## (.*)$/gm,
    "<h2>$1</h2>"
  );

  html = html.replace(
    /^# (.*)$/gm,
    "<h1>$1</h1>"
  );

  html = html.replace(
    /(?:^|\n)((?:- .*(?:\n|$))+)/g,
    (_, list) => {
      const items = list
        .trim()
        .split("\n")
        .map(line =>
          `<li>${line.replace(/^- /, "")}</li>`
        )
        .join("");

      return `\n<ul>${items}</ul>`;
    }
  );

  html = html.replace(/\n/g, "<br>");

  codeBlocks.forEach((code, index) => {
    html = html.replace(
      `NOBLECODE${index}END`,
      code
    );
  });

  return html;
}

/* =========================================
   ROBOT AVATAR
========================================= */

function setAvatarExpression(expression = "neutral") {
  document.querySelectorAll(".noble-avatar").forEach(avatar => {
    avatar.classList.remove(
      "happy",
      "thinking",
      "surprised",
      "confused"
    );

    if (expression !== "neutral") {
      avatar.classList.add(expression);
    }
  });
}

function setAvatarTalking(active) {
  document.querySelectorAll(".noble-avatar").forEach(avatar => {
    avatar.classList.toggle("talking", active);
  });
}

function updateAvatarExpressionFromReply(reply) {
  const text = String(reply).toLowerCase();
  let expression = "neutral";

  if (/😂|🤣|haha|lol|great|awesome|amazing|congratulations|glad/.test(text)) {
    expression = "happy";
  } else if (/surprise|wow|unexpected|incredible|really\?/.test(text)) {
    expression = "surprised";
  } else if (/hmm|let me think|consider|perhaps|maybe/.test(text)) {
    expression = "thinking";
  } else if (/confusing|unclear|not sure|i'm confused/.test(text)) {
    expression = "confused";
  }

  setAvatarExpression(expression);

  setTimeout(() => {
    setAvatarExpression("neutral");
  }, 4500);
}

/* =========================================
   CHAT CREATION
========================================= */

function createChat() {
  const chat = {
    id: createId(),
    title: "New chat",
    messages: [],
    createdAt: Date.now()
  };

  chats.unshift(chat);
  currentChatId = chat.id;

  saveChats();
  renderHistory();
  renderMessages();

  return chat;
}

function getCurrentChat() {
  return chats.find(
    chat => chat.id === currentChatId
  );
}

function newChat() {
  if (isGenerating) {
    stopGeneration();
  }

  clearSelectedFiles();
  createChat();
  closeSidebar();

  elements.userInput.value = "";
  elements.userInput.focus();
}

function updateChatTitle(chat) {
  if (chat.title !== "New chat") return;

  const firstUserMessage = chat.messages.find(
    message => message.role === "user"
  );

  if (firstUserMessage) {
    chat.title =
      firstUserMessage.content.slice(0, 35) +
      (firstUserMessage.content.length > 35 ? "..." : "");
  }
}

/* =========================================
   CHAT HISTORY
========================================= */

function renderHistory() {
  if (!elements.chatHistory) return;

  elements.chatHistory.innerHTML = "";

  chats.forEach(chat => {
    const button = document.createElement("button");

    button.className =
      chat.id === currentChatId ? "active" : "";

    button.textContent = chat.title;
    button.title = chat.title;

    button.addEventListener("click", () => {
      if (isGenerating) {
        stopGeneration();
      }

      currentChatId = chat.id;

      clearSelectedFiles();
      renderHistory();
      renderMessages();
      closeSidebar();
    });

    elements.chatHistory.appendChild(button);
  });
}

/* =========================================
   MESSAGE DISPLAY
========================================= */

function renderMessages() {
  if (!elements.messages) return;

  elements.messages.innerHTML = "";

  const chat = getCurrentChat();

  if (!chat || chat.messages.length === 0) {
    if (elements.welcome) {
      elements.messages.appendChild(elements.welcome);
    }

    setAvatarTalking(false);
    setAvatarExpression("neutral");
    return;
  }

  chat.messages.forEach(message => {
    addMessageToScreen(
      message.role,
      message.content
    );
  });

  scrollToBottom();
}

function addMessageToScreen(role, content) {
  const message = document.createElement("div");

  message.className = `message ${role}`;

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = role === "user" ? "U" : "N";

  const body = document.createElement("div");
  body.className = "message-content";
  body.innerHTML = formatText(content);

  message.append(avatar, body);

  elements.messages.appendChild(message);
  scrollToBottom();

  return message;
}

function addMessage(role, content) {
  const chat = getCurrentChat();

  if (!chat) return;

  if (chat.messages.length === 0 && elements.welcome) {
    elements.welcome.remove();
  }

  chat.messages.push({
    role,
    content
  });

  updateChatTitle(chat);
  saveChats();
  renderHistory();

  return addMessageToScreen(role, content);
}

/* =========================================
   TYPING INDICATOR
========================================= */

function showTyping() {
  removeTyping();

  const typing = document.createElement("div");

  typing.className = "message assistant";
  typing.id = "typingIndicator";

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = "N";

  const body = document.createElement("div");
  body.className = "message-content";

  const indicator = document.createElement("div");
  indicator.className = "typing-indicator";

  for (let i = 0; i < 3; i++) {
    indicator.appendChild(document.createElement("span"));
  }

  body.appendChild(indicator);
  typing.append(avatar, body);

  elements.messages.appendChild(typing);
  scrollToBottom();
}

function removeTyping() {
  $("typingIndicator")?.remove();
}

/* =========================================
   SEND MESSAGE
========================================= */

async function sendMessage() {
  if (isGenerating) return;

  const text = elements.userInput.value.trim();

  if (!text && selectedFiles.length === 0) {
    return;
  }

  if (!getCurrentChat()) {
    createChat();
  }

  const chat = getCurrentChat();
  const outgoingFiles = [...selectedFiles];

  addMessage(
    "user",
    text || "Please analyze the attached file."
  );

  elements.userInput.value = "";
  elements.userInput.style.height = "auto";

  clearSelectedFiles();

  isGenerating = true;
  controller = new AbortController();

  if (elements.sendBtn) elements.sendBtn.hidden = true;
  if (elements.stopBtn) elements.stopBtn.hidden = false;

  setAvatarExpression("thinking");
  setAvatarTalking(true);

  showTyping();

  try {
    const formData = new FormData();

    formData.append(
      "messages",
      JSON.stringify(chat.messages)
    );

    outgoingFiles.forEach(file => {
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

    let data;

    try {
      data = await response.json();
    } catch {
      throw new Error("Invalid server response.");
    }

    if (!response.ok) {
      throw new Error(
        data.error || "The server returned an error."
      );
    }

    if (!data.reply) {
      throw new Error("The AI returned an empty reply.");
    }

    removeTyping();

    const reply = String(data.reply);

    addMessage("assistant", reply);
    updateAvatarExpressionFromReply(reply);

  } catch (error) {
    removeTyping();

    if (error.name === "AbortError") {
      showToast("Generation stopped.");
    } else {
      console.error("Chat error:", error);

      addMessage(
        "assistant",
        `Sorry, something went wrong: ${error.message}`
      );

      setAvatarExpression("confused");
    }

  } finally {
    isGenerating = false;
    controller = null;

    setAvatarTalking(false);

    if (elements.sendBtn) elements.sendBtn.hidden = false;
    if (elements.stopBtn) elements.stopBtn.hidden = true;

    elements.userInput.focus();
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
   FILE ATTACHMENTS
========================================= */

function renderFilePreview() {
  if (!elements.filePreview) return;

  elements.filePreview.innerHTML = "";

  selectedFiles.forEach((file, index) => {
    const chip = document.createElement("div");
    chip.className = "file-chip";

    const name = document.createElement("span");
    name.textContent = file.name;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "✕";
    remove.setAttribute("aria-label", "Remove file");

    remove.addEventListener("click", () => {
      selectedFiles.splice(index, 1);
      renderFilePreview();
    });

    chip.append(name, remove);
    elements.filePreview.appendChild(chip);
  });
}

function clearSelectedFiles() {
  selectedFiles = [];

  if (elements.fileInput) {
    elements.fileInput.value = "";
  }

  renderFilePreview();
}

function handleFiles(files) {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "text/plain"
  ];

  for (const file of files) {
    if (!allowedTypes.includes(file.type)) {
      showToast(`${file.name}: Unsupported file type.`);
      continue;
    }

    if (file.size > 8 * 1024 * 1024) {
      showToast(`${file.name}: Maximum size is 8 MB.`);
      continue;
    }

    if (selectedFiles.length >= 5) {
      showToast("You can attach up to 5 files.");
      break;
    }

    selectedFiles.push(file);
  }

  renderFilePreview();
}

/* =========================================
   SIDEBAR
========================================= */

function openSidebar() {
  elements.sidebar?.classList.add("open");
  elements.sidebarBackdrop?.classList.add("active");
}

function closeSidebar() {
  elements.sidebar?.classList.remove("open");
  elements.sidebarBackdrop?.classList.remove("active");
}

/* =========================================
   THEME
========================================= */

function applyTheme() {
  document.body.classList.toggle(
    "light",
    settings.theme === "light"
  );

  if (elements.themeSelect) {
    elements.themeSelect.value = settings.theme;
  }
}

function toggleTheme() {
  settings.theme =
    settings.theme === "dark" ? "light" : "dark";

  applyTheme();
  saveSettings();
}

/* =========================================
   SETTINGS
========================================= */

function openSettings() {
  if (!elements.settingsModal) return;

  elements.settingsModal.classList.add("active");

  if (elements.themeSelect) {
    elements.themeSelect.value = settings.theme;
  }

  if (elements.enterToSend) {
    elements.enterToSend.checked = settings.enterToSend;
  }
}

function closeSettings() {
  elements.settingsModal?.classList.remove("active");
}

function saveSettingsChanges() {
  if (elements.themeSelect) {
    settings.theme = elements.themeSelect.value;
  }

  if (elements.enterToSend) {
    settings.enterToSend = elements.enterToSend.checked;
  }

  applyTheme();
  saveSettings();
  closeSettings();

  showToast("Settings saved.");
}

/* =========================================
   ACCOUNT CUSTOMIZATION
========================================= */

function updateProfileDisplay() {
  if (elements.sidebarProfileName) {
    elements.sidebarProfileName.textContent =
      profile.name || "Noble User";
  }

  if (elements.sidebarProfileStatus) {
    elements.sidebarProfileStatus.textContent =
      isPro ? "Pro Demo Account" : "Free Account";
  }

  if (elements.accountAvatarPreview) {
    elements.accountAvatarPreview.innerHTML = "";
  }

  if (elements.sidebarProfileAvatar) {
    elements.sidebarProfileAvatar.innerHTML = "";
  }

  if (profile.picture) {
    const previewImage = document.createElement("img");
    previewImage.src = profile.picture;
    previewImage.alt = "Profile picture";

    const sidebarImage = document.createElement("img");
    sidebarImage.src = profile.picture;
    sidebarImage.alt = "Profile picture";

    elements.accountAvatarPreview?.appendChild(previewImage);
    elements.sidebarProfileAvatar?.appendChild(sidebarImage);

  } else {
    const initial = (profile.name || "N")
      .charAt(0)
      .toUpperCase();

    if (elements.accountAvatarPreview) {
      elements.accountAvatarPreview.textContent = initial;
    }

    if (elements.sidebarProfileAvatar) {
      elements.sidebarProfileAvatar.textContent = initial;
    }
  }

  document.documentElement.style.setProperty(
    "--accent",
    profile.accent || "#a78bfa"
  );
}

function openAccount() {
  if (elements.profileNameInput) {
    elements.profileNameInput.value = profile.name;
  }

  if (elements.usernameInput) {
    elements.usernameInput.value = profile.username;
  }

  if (elements.accentColorInput) {
    elements.accentColorInput.value = profile.accent;
  }

  if (elements.personalitySelect) {
    elements.personalitySelect.value = profile.personality;
  }

  updateProfileDisplay();
  elements.accountModal?.classList.add("active");
}

function closeAccount() {
  elements.accountModal?.classList.remove("active");
}

function saveAccount() {
  const name = elements.profileNameInput?.value.trim() || "";
  const username = elements.usernameInput?.value.trim() || "";

  if (!name) {
    showToast("Please enter a display name.");
    return;
  }

  profile.name = name.slice(0, 30);

  profile.username = username
    ? (username.startsWith("@") ? username : "@" + username)
    : "@nobleuser";

  profile.username = profile.username.slice(0, 21);

  if (elements.accentColorInput) {
    profile.accent = elements.accentColorInput.value;
  }

  if (elements.personalitySelect) {
    profile.personality = elements.personalitySelect.value;
  }

  saveProfile();
  updateProfileDisplay();
  closeAccount();

  showToast("Your profile has been saved!");
}

/* =========================================
   PROFILE IMAGE
========================================= */

function processProfileImage(file) {
  if (!file) return;

  const allowed = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowed.includes(file.type)) {
    showToast("Choose a JPG, PNG or WebP image.");
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showToast("Profile picture must be under 5 MB.");
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    const image = new Image();

    image.onload = () => {
      const canvas = document.createElement("canvas");
      const maxSize = 256;

      const scale = Math.min(
        maxSize / image.width,
        maxSize / image.height,
        1
      );

      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);

      const context = canvas.getContext("2d");

      if (!context) {
        showToast("Could not process this image.");
        return;
      }

      context.drawImage(
        image,
        0,
        0,
        canvas.width,
        canvas.height
      );

      profile.picture = canvas.toDataURL(
        "image/jpeg",
        0.78
      );

      updateProfileDisplay();

      showToast(
        "Profile picture ready. Save your profile to keep it."
      );
    };

    image.onerror = () => {
      showToast("Could not load this image.");
    };

    image.src = reader.result;
  };

  reader.onerror = () => {
    showToast("Could not read this image.");
  };

  reader.readAsDataURL(file);
}

/* =========================================
   NOBLE AI PRO — DEMO MODE
========================================= */

function updateProDisplay() {
  if (elements.proStatusText) {
    elements.proStatusText.textContent = isPro
      ? "Noble AI Pro is Active"
      : "You are using the Free version";
  }

  if (elements.proStatusDescription) {
    elements.proStatusDescription.textContent = isPro
      ? "Your demo Pro mode is enabled on this device."
      : "Activate the Pro demo to preview the golden avatar.";
  }

  if (elements.activateProBtn) {
    elements.activateProBtn.hidden = isPro;
  }

  if (elements.deactivateProBtn) {
    elements.deactivateProBtn.hidden = !isPro;
  }

  if (elements.sidebarProfileStatus) {
    elements.sidebarProfileStatus.textContent = isPro
      ? "Pro Demo Account"
      : "Free Account";
  }

  document.querySelectorAll(".noble-avatar").forEach(avatar => {
    avatar.classList.toggle("pro", isPro);
  });
}

function openPro() {
  updateProDisplay();
  elements.proModal?.classList.add("active");
}

function closePro() {
  elements.proModal?.classList.remove("active");
}

function activatePro() {
  isPro = true;

  localStorage.setItem("noble_pro_demo", "true");

  updateProDisplay();
  updateProfileDisplay();

  showToast("Noble AI Pro demo activated!");
}

function deactivatePro() {
  isPro = false;

  localStorage.setItem("noble_pro_demo", "false");

  updateProDisplay();
  updateProfileDisplay();

  showToast("Pro demo deactivated.");
}

/* =========================================
   VOICE INPUT
========================================= */

function setupVoice() {
  if (!elements.voiceBtn) return;

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    elements.voiceBtn.disabled = true;
    elements.voiceBtn.title =
      "Voice input is not supported in this browser.";
    return;
  }

  recognition = new SpeechRecognition();

  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.lang = "en-IN";

  recognition.onstart = () => {
    elements.voiceBtn.classList.add("recording");
    showToast("Listening...");
  };

  recognition.onresult = event => {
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

  recognition.onerror = event => {
    console.error("Voice input error:", event.error);
    showToast("Voice input failed. Try again.");
  };

  recognition.onend = () => {
    elements.voiceBtn.classList.remove("recording");
  };

  elements.voiceBtn.addEventListener("click", () => {
    try {
      recognition.start();
    } catch (error) {
      recognition.stop();
    }
  });
}

/* =========================================
   SUGGESTIONS
========================================= */

function setupSuggestions() {
  document.querySelectorAll(
    ".suggestion, .suggestion-btn"
  ).forEach(button => {
    button.addEventListener("click", () => {
      const prompt =
        button.dataset.prompt ||
        button.textContent.trim();

      if (!prompt) return;

      elements.userInput.value = prompt;
      elements.userInput.focus();

      elements.userInput.dispatchEvent(
        new Event("input")
      );
    });
  });
}

/* =========================================
   INPUT HANDLING
========================================= */

function setupInput() {
  on(elements.userInput, "input", () => {
    elements.userInput.style.height = "auto";

    elements.userInput.style.height =
      Math.min(elements.userInput.scrollHeight, 180) + "px";
  });

  on(elements.userInput, "keydown", event => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      settings.enterToSend
    ) {
      event.preventDefault();
      sendMessage();
    }
  });

  on(elements.sendBtn, "click", sendMessage);
  on(elements.stopBtn, "click", stopGeneration);
}

/* =========================================
   FILE INPUT EVENTS
========================================= */

function setupAttachments() {
  on(elements.attachBtn, "click", () => {
    elements.fileInput?.click();
  });

  on(elements.fileInput, "change", event => {
    handleFiles(Array.from(event.target.files || []));
  });
}

/* =========================================
   SIDEBAR EVENTS
========================================= */

function setupSidebar() {
  on(elements.menuBtn, "click", openSidebar);
  on(elements.closeSidebarBtn, "click", closeSidebar);
  on(elements.sidebarBackdrop, "click", closeSidebar);
  on(elements.newChatBtn, "click", newChat);
}

/* =========================================
   THEME EVENTS
========================================= */

function setupTheme() {
  on(elements.themeBtn, "click", toggleTheme);
  on(elements.topThemeBtn, "click", toggleTheme);
}

/* =========================================
   SETTINGS EVENTS
========================================= */

function setupSettings() {
  on(elements.settingsBtn, "click", openSettings);
  on(elements.closeSettingsBtn, "click", closeSettings);
  on(elements.saveSettingsBtn, "click", saveSettingsChanges);
}

/* =========================================
   ACCOUNT EVENTS
========================================= */

function setupAccount() {
  on(elements.accountBtn, "click", openAccount);
  on(elements.closeAccountBtn, "click", closeAccount);
  on(elements.saveAccountBtn, "click", saveAccount);

  on(elements.profileImageInput, "change", event => {
    const file = event.target.files?.[0];

    if (file) {
      processProfileImage(file);
    }

    event.target.value = "";
  });
}

/* =========================================
   PRO EVENTS
========================================= */

function setupPro() {
  on(elements.proBtn, "click", openPro);
  on(elements.closeProBtn, "click", closePro);
  on(elements.activateProBtn, "click", activatePro);
  on(elements.deactivateProBtn, "click", deactivatePro);
}

/* =========================================
   MODAL CLOSE HANDLING
========================================= */

function setupModalClosing() {
  [
    elements.settingsModal,
    elements.accountModal,
    elements.proModal
  ].forEach(modal => {
    if (!modal) return;

    modal.addEventListener("click", event => {
      if (event.target === modal) {
        modal.classList.remove("active");
      }
    });
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeSidebar();
      closeSettings();
      closeAccount();
      closePro();
    }
  });
}

/* =========================================
   APPLICATION INITIALIZATION
========================================= */

function initializeNoble() {
  loadStorage();

  applyTheme();

  if (chats.length > 0) {
    currentChatId = chats[0].id;
  } else {
    createChat();
  }

  renderHistory();
  renderMessages();

  updateProfileDisplay();
  updateProDisplay();

  setupInput();
  setupAttachments();
  setupSidebar();
  setupTheme();
  setupSettings();
  setupAccount();
  setupPro();
  setupModalClosing();
  setupSuggestions();
  setupVoice();

  if (elements.sendBtn) {
    elements.sendBtn.hidden = false;
  }

  if (elements.stopBtn) {
    elements.stopBtn.hidden = true;
  }

  console.log("Noble AI initialized successfully.");
}

/* =========================================
   START NOBLE AI
========================================= */

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeNoble
  );
} else {
  initializeNoble();
       }
