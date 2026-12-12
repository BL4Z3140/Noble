
"use strict";

/* =====================================
   NOBLE AI — COMPLETE SCRIPT
   PART 1/4 — SETUP + CHAT SYSTEM
===================================== */

const $ = (id) => document.getElementById(id);

const BACKEND_URL = "https://noble-ai-13ol.onrender.com";

let chats = [];
let activeChat = [];
let currentChat = null;

let selectedFiles = [];
let controller = null;
let isGenerating = false;

let voiceActive = false;
let isMuted = false;
let recognition = null;

const STORAGE_KEY = "noble_ai_chats";
const THEME_KEY = "noble_ai_theme";
const MODEL_KEY = "noble_ai_model";

function on(id, event, callback) {
  const element = $(id);
  if (element) element.addEventListener(event, callback);
}

function safeJSON(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

/* THEME */

function applyTheme(theme) {
  document.body.classList.toggle("light-theme", theme === "light");
  document.documentElement.style.colorScheme = theme;
  localStorage.setItem(THEME_KEY, theme);
}

function toggleTheme() {
  const current = document.body.classList.contains("light-theme")
    ? "light"
    : "dark";

  applyTheme(current === "dark" ? "light" : "dark");
}

function loadTheme() {
  const saved = localStorage.getItem(THEME_KEY) || "dark";
  applyTheme(saved);
}

/* CHAT STORAGE */

function saveChats() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
  } catch (error) {
    console.error("Chat save error:", error);
  }
}

function makeChatId() {
  return "chat_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
}

function createChat(title = "New Chat") {
  return {
    id: makeChatId(),
    title,
    messages: [],
    updatedAt: Date.now()
  };
}

function syncActiveChat() {
  if (!currentChat) return;

  currentChat.messages = activeChat;
  currentChat.updatedAt = Date.now();

  const index = chats.findIndex(chat => chat.id === currentChat.id);

  if (index >= 0) {
    chats[index] = currentChat;
  } else {
    chats.unshift(currentChat);
  }

  saveChats();
  renderHistory();
}

function loadChats() {
  const saved = safeJSON(localStorage.getItem(STORAGE_KEY), []);

  chats = Array.isArray(saved) ? saved : [];

  chats = chats.filter(chat =>
    chat &&
    typeof chat.id === "string" &&
    Array.isArray(chat.messages)
  );

  renderHistory();
}

function newChat() {
  currentChat = createChat();
  activeChat = [];
  selectedFiles = [];

  if ($("messages")) $("messages").innerHTML = "";
  if ($("welcome")) $("welcome").hidden = false;

  renderFilePreview();
  renderHistory();
  saveChats();

  $("userInput")?.focus();
}

function loadChat(chatId) {
  const chat = chats.find(item => item.id === chatId);
  if (!chat) return;

  currentChat = chat;
  activeChat = [...chat.messages];

  if ($("messages")) $("messages").innerHTML = "";

  if ($("welcome")) {
    $("welcome").hidden = activeChat.length > 0;
  }

  activeChat.forEach(message => renderMessage(message, false));

  renderHistory();
  closeSidebar();

  $("messages")?.scrollTo({
    top: $("messages").scrollHeight,
    behavior: "smooth"
  });
}

function deleteChat(chatId) {
  chats = chats.filter(chat => chat.id !== chatId);

  if (currentChat?.id === chatId) {
    newChat();
  }

  saveChats();
  renderHistory();
}

/* HISTORY UI */

function renderHistory(filter = "") {
  const box = $("chatHistory");
  if (!box) return;

  box.innerHTML = "";

  const filtered = chats
    .filter(chat => chat.title.toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "empty-history";
    empty.textContent = "No conversations yet.";
    box.appendChild(empty);
    return;
  }

  filtered.forEach(chat => {
    const item = document.createElement("div");
    item.className = "history-item";

    if (currentChat?.id === chat.id) {
      item.classList.add("active");
    }

    const title = document.createElement("span");
    title.className = "history-title";
    title.textContent = chat.title || "New Chat";

    const remove = document.createElement("button");
    remove.className = "history-delete";
    remove.type = "button";
    remove.textContent = "×";
    remove.title = "Delete chat";

    remove.addEventListener("click", event => {
      event.stopPropagation();
      deleteChat(chat.id);
    });

    item.append(title, remove);

    item.addEventListener("click", () => loadChat(chat.id));

    box.appendChild(item);
  });
}

/* MESSAGE RENDERING */

function renderMessage(message, save = true) {
  const box = $("messages");
  if (!box) return;

  if ($("welcome")) $("welcome").hidden = true;

  const row = document.createElement("div");
  row.className = "message " + (
    message.role === "user" ? "user" : "assistant"
  );

  const content = document.createElement("div");
  content.className = "message-content";
  content.textContent = message.content || "";

  row.appendChild(content);
  box.appendChild(row);

  if (save) {
    activeChat.push(message);

    if (currentChat && currentChat.title === "New Chat" &&
        message.role === "user") {
      currentChat.title = (message.content || "New Chat")
        .trim()
        .slice(0, 38) || "New Chat";
    }

    syncActiveChat();
  }

  box.scrollTop = box.scrollHeight;
}
/* =====================================
   PART 2/4 — FILES + BACKEND + MESSAGES
===================================== */

/* FILE ATTACHMENTS */

function openFilePicker() {
  const picker = $("fileInput");
  if (!picker) return;

  picker.click();
}

function addFiles(fileList) {
  const files = Array.from(fileList || []);

  const allowed = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "text/plain"
  ];

  files.forEach(file => {
    if (!allowed.includes(file.type)) {
      alert("This file type is not supported: " + file.name);
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      alert("File is too large. Maximum size is 8 MB.");
      return;
    }

    if (selectedFiles.length >= 5) {
      alert("Maximum 5 files allowed.");
      return;
    }

    const duplicate = selectedFiles.some(item =>
      item.name === file.name &&
      item.size === file.size
    );

    if (!duplicate) selectedFiles.push(file);
  });

  renderFilePreview();
}

function removeFile(index) {
  selectedFiles.splice(index, 1);
  renderFilePreview();
}

function renderFilePreview() {
  const box = $("filePreview");
  if (!box) return;

  box.innerHTML = "";

  selectedFiles.forEach((file, index) => {
    const chip = document.createElement("div");
    chip.className = "file-chip";

    const name = document.createElement("span");
    name.textContent = file.name;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.title = "Remove file";

    remove.addEventListener("click", () => removeFile(index));

    chip.append(name, remove);
    box.appendChild(chip);
  });
}

/* AVATAR EXPRESSIONS */

function setAvatarExpression(expression = "idle") {
  document.querySelectorAll(".noble-avatar").forEach(avatar => {
    avatar.dataset.expression = expression;
  });

  const status = $("presenceStatus");

  if (status) {
    const labels = {
      idle: "Ready to help",
      thinking: "Thinking...",
      happy: "Happy to help",
      surprised: "Oh!",
      sad: "Something went wrong"
    };

    status.textContent = labels[expression] || "Ready to help";
  }
}

/* MESSAGE HELPERS */

function getAssistantReply(data) {
  if (typeof data === "string") return data;

  if (!data || typeof data !== "object") {
    return "I couldn't understand the server response.";
  }

  return (
    data.reply ||
    data.response ||
    data.message ||
    data.output ||
    data.content ||
    data.answer ||
    "I couldn't generate a response."
  );
}

function setGenerating(value) {
  isGenerating = value;

  if ($("sendBtn")) $("sendBtn").hidden = value;
  if ($("stopBtn")) $("stopBtn").hidden = !value;

  if ($("userInput")) $("userInput").disabled = value;

  setAvatarExpression(value ? "thinking" : "idle");
}

/* SEND MESSAGE */

async function sendMessage() {
  if (isGenerating) return;

  const input = $("userInput");
  if (!input) return;

  const text = input.value.trim();

  if (!text && selectedFiles.length === 0) return;

  if (!currentChat) {
    currentChat = createChat();
  }

  const userMessage = {
    role: "user",
    content: text || "Please check the attached file."
  };

  renderMessage(userMessage);
  input.value = "";
  input.style.height = "auto";

  const filesToSend = [...selectedFiles];
  selectedFiles = [];
  renderFilePreview();

  setGenerating(true);

  controller = new AbortController();

  try {
    const formData = new FormData();

    const history = activeChat.slice(-30);

    formData.append("messages", JSON.stringify(history));

    filesToSend.forEach(file => {
      formData.append("files", file);
    });

    const response = await fetch(BACKEND_URL + "/chat", {
      method: "POST",
      body: formData,
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error("Server error: " + response.status);
    }

    const data = await response.json();
    const reply = getAssistantReply(data);

    const assistantMessage = {
      role: "assistant",
      content: String(reply)
    };

    renderMessage(assistantMessage);

    setAvatarExpression("happy");

    if (voiceActive && !isMuted) {
      speakReply(assistantMessage.content);
    }

  } catch (error) {
    if (error.name === "AbortError") {
      return;
    }

    console.error("Noble AI error:", error);

    renderMessage({
      role: "assistant",
      content: "Sorry, something went wrong while connecting to Noble AI. Please try again."
    });

    setAvatarExpression("sad");

  } finally {
    controller = null;
    setGenerating(false);
    $("userInput")?.focus();
  }
}

/* STOP GENERATION */

function stopGeneration() {
  if (controller) {
    controller.abort();
    controller = null;
  }

  setGenerating(false);
}

/* INPUT EVENTS */

on("sendBtn", "click", sendMessage);
on("stopBtn", "click", stopGeneration);

on("userInput", "keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

on("userInput", "input", event => {
  const input = event.target;

  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 150) + "px";
});

on("attachBtn", "click", openFilePicker);
on("voiceAttachBtn", "click", openFilePicker);

on("fileInput", "change", event => {
  addFiles(event.target.files);
  event.target.value = "";
});
        
/* =====================================
   PART 3/4 — VOICE + SIDEBAR + MENU
===================================== */

/* VOICE OUTPUT */

function speakReply(text) {
  if (!("speechSynthesis" in window) || isMuted) return;

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-IN";
  utterance.rate = 1;
  utterance.pitch = 1;

  utterance.onstart = () => {
    if ($("voiceStatus")) {
      $("voiceStatus").textContent = "Noble AI is speaking...";
    }
  };

  utterance.onend = () => {
    if (voiceActive && $("voiceStatus")) {
      $("voiceStatus").textContent = "Listening...";
    }
  };

  window.speechSynthesis.speak(utterance);
}

/* VOICE RECOGNITION */

function setupRecognition() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) return null;

  const engine = new SpeechRecognition();

  engine.lang = "en-IN";
  engine.continuous = true;
  engine.interimResults = false;

  engine.onresult = event => {
    const result = event.results[event.results.length - 1];

    if (!result || !result.isFinal) return;

    const transcript = result[0].transcript.trim();

    if (!transcript || isMuted) return;

    if ($("voiceCaption")) {
      $("voiceCaption").textContent = transcript;
    }

    if ($("userInput")) {
      $("userInput").value = transcript;
    }

    sendMessage();
  };

  engine.onerror = event => {
    console.warn("Voice recognition:", event.error);

    if (event.error === "not-allowed") {
      stopVoiceMode();
      alert("Please allow microphone access to use voice chat.");
    }
  };

  engine.onend = () => {
    if (voiceActive && !isMuted) {
      try {
        engine.start();
      } catch (error) {
        console.warn("Recognition restart:", error);
      }
    }
  };

  return engine;
}

function startVoiceMode() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert("Voice recognition is not supported in this browser.");
    return;
  }

  voiceActive = true;
  isMuted = false;

  recognition = setupRecognition();

  if ($("voiceOverlay")) $("voiceOverlay").hidden = false;
  if ($("voiceStatus")) $("voiceStatus").textContent = "Listening...";
  if ($("voiceCaption")) $("voiceCaption").textContent = "Speak to Noble AI";

  setAvatarExpression("happy");

  try {
    recognition.start();
  } catch (error) {
    console.warn("Could not start voice:", error);
  }
}

function stopVoiceMode() {
  voiceActive = false;
  isMuted = false;

  if (recognition) {
    try {
      recognition.onend = null;
      recognition.stop();
    } catch (error) {
      console.warn(error);
    }
  }

  recognition = null;

  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }

  if ($("voiceOverlay")) $("voiceOverlay").hidden = true;

  if ($("voiceStatus")) {
    $("voiceStatus").textContent = "Voice chat ended";
  }

  setAvatarExpression("idle");
}

function toggleMute() {
  isMuted = !isMuted;

  if (isMuted) {
    if (recognition) {
      try {
        recognition.stop();
      } catch {}
    }

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    if ($("voiceStatus")) {
      $("voiceStatus").textContent = "Microphone muted";
    }
  } else {
    if ($("voiceStatus")) {
      $("voiceStatus").textContent = "Listening...";
    }

    if (recognition) {
      try {
        recognition.start();
      } catch {}
    }
  }

  if ($("muteBtn")) {
    $("muteBtn").textContent = isMuted ? "🔇" : "🎙️";
  }
}

/* VOICE EVENTS */

on("voiceMainBtn", "click", startVoiceMode);
on("voiceCloseBtn", "click", stopVoiceMode);
on("voiceEndBtn", "click", stopVoiceMode);
on("muteBtn", "click", toggleMute);

/* SIDEBAR */

function openSidebar() {
  $("sidebar")?.classList.add("open");
  $("sidebarBackdrop")?.classList.add("active");
}

function closeSidebar() {
  $("sidebar")?.classList.remove("open");
  $("sidebarBackdrop")?.classList.remove("active");
}

on("menuBtn", "click", openSidebar);
on("closeSidebarBtn", "click", closeSidebar);
on("sidebarBackdrop", "click", closeSidebar);

on("newChatBtn", "click", () => {
  newChat();
  closeSidebar();
});

/* MORE MENU */

function toggleMoreMenu() {
  const menu = $("moreMenu");
  const button = $("moreBtn");

  if (!menu) return;

  menu.hidden = !menu.hidden;

  button?.setAttribute(
    "aria-expanded",
    String(!menu.hidden)
  );
}

function closeMoreMenu() {
  const menu = $("moreMenu");

  if (menu) menu.hidden = true;

  $("moreBtn")?.setAttribute("aria-expanded", "false");
}

on("moreBtn", "click", event => {
  event.stopPropagation();
  toggleMoreMenu();
});

document.addEventListener("click", event => {
  const container = document.querySelector(".more-container");

  if (container && !container.contains(event.target)) {
    closeMoreMenu();
  }
});

on("moreNewChatBtn", "click", () => {
  newChat();
  closeMoreMenu();
});

on("moreSettingsBtn", "click", () => {
  closeMoreMenu();
  openSettings();
});

on("moreHelpBtn", "click", () => {
  closeMoreMenu();
  showHelp();
});

/* HISTORY SEARCH */

on("historySearch", "input", event => {
  renderHistory(event.target.value);
});
        
/* =====================================
   PART 4/4 — SETTINGS + PRO + INIT
===================================== */

/* SETTINGS */

function openSettings() {
  const modal = $("settingsModal");
  if (!modal) return;

  modal.hidden = false;

  const savedModel = localStorage.getItem(MODEL_KEY);

  if ($("modelInput") && savedModel) {
    $("modelInput").value = savedModel;
  }
}

function closeSettings() {
  if ($("settingsModal")) {
    $("settingsModal").hidden = true;
  }
}

function saveSettings() {
  const model = $("modelInput")?.value.trim();

  if (model) {
    localStorage.setItem(MODEL_KEY, model);
  }

  closeSettings();
  alert("Settings saved successfully.");
}

on("settingsBtn", "click", openSettings);
on("closeSettingsBtn", "click", closeSettings);
on("saveSettingsBtn", "click", saveSettings);

/* PRO MODAL */

function openPro() {
  if ($("proModal")) $("proModal").hidden = false;
}

function closePro() {
  if ($("proModal")) $("proModal").hidden = true;
}

on("proBtn", "click", openPro);
on("proSidebarBtn", "click", () => {
  closeSidebar();
  openPro();
});

on("closeProBtn", "click", closePro);
on("proLearnBtn", "click", () => {
  alert("Noble AI Pro features are coming soon!");
});

/* HELP */

function showHelp() {
  alert(
    "Welcome to Noble AI!\n\n" +
    "• Type a message and press Send.\n" +
    "• Use + to attach supported files.\n" +
    "• Use the voice button for voice chat.\n" +
    "• Your conversations are saved in chat history.\n" +
    "• Open Settings to customize your model."
  );
}

on("helpBtn", "click", showHelp);

/* THEME + NEW CHAT */

on("themeToggleBtn", "click", toggleTheme);

/* SUGGESTIONS */

document.querySelectorAll(".suggestion-btn").forEach(button => {
  button.addEventListener("click", () => {
    const input = $("userInput");
    if (!input) return;

    input.value =
      button.dataset.prompt ||
      button.textContent.trim();

    input.focus();
    input.dispatchEvent(new Event("input"));
  });
});

/* MODAL BACKDROPS */

on("settingsModal", "click", event => {
  if (event.target === $("settingsModal")) {
    closeSettings();
  }
});

on("proModal", "click", event => {
  if (event.target === $("proModal")) {
    closePro();
  }
});

/* KEYBOARD SHORTCUTS */

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeSidebar();
    closeMoreMenu();
    closeSettings();
    closePro();

    if (voiceActive) stopVoiceMode();
  }
});

/* INITIALIZATION */

function initializeNoble() {
  loadTheme();
  loadChats();

  const savedModel = localStorage.getItem(MODEL_KEY);

  if ($("modelInput") && savedModel) {
    $("modelInput").value = savedModel;
  }

  if (chats.length > 0) {
    const latest = [...chats].sort(
      (a, b) => b.updatedAt - a.updatedAt
    )[0];

    loadChat(latest.id);
  } else {
    newChat();
  }

  if ($("welcome")) {
    $("welcome").hidden = activeChat.length > 0;
  }

  if ($("moreMenu")) {
    $("moreMenu").hidden = true;
  }

  if ($("stopBtn")) $("stopBtn").hidden = true;
  if ($("sendBtn")) $("sendBtn").hidden = false;

  renderFilePreview();
  renderHistory();

  setAvatarExpression("idle");

  console.log("Noble AI initialized successfully.");
}

/* START */

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeNoble);
} else {
  initializeNoble();
   }
   
