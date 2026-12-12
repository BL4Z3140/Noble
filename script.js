
"use strict";

/* =====================================
   NOBLE AI — COMPLETE SCRIPT
===================================== */

const $ = (id) => document.getElementById(id);

const BACKEND_URL = "https://noble-ai-13ol.onrender.com";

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
  enterToSend: $("enterToSend")
};

/* =====================================
   APPLICATION STATE
===================================== */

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

/* =====================================
   STORAGE
===================================== */

function loadStorage() {
  try {
    chats = JSON.parse(
      localStorage.getItem("noble_chats") || "[]"
    );

    settings = {
      ...settings,
      ...JSON.parse(
        localStorage.getItem("noble_settings") || "{}"
      )
    };
  } catch (error) {
    console.error("Storage loading failed:", error);
    chats = [];
  }

  if (!Array.isArray(chats)) {
    chats = [];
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
  localStorage.setItem(
    "noble_settings",
    JSON.stringify(settings)
  );
}

/* =====================================
   UTILITIES
===================================== */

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
      zIndex: "100",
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

function scrollToBottom() {
  elements.messages.scrollTop =
    elements.messages.scrollHeight;
}

/* =====================================
   SAFE MESSAGE FORMATTING
===================================== */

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
    /^- (.*)$/gm,
    "<li>$1</li>"
  );

  html = html.replace(
    /(<li>.*<\/li>)/gs,
    "<ul>$1</ul>"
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

/* =====================================
   CHAT CREATION
===================================== */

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

/* =====================================
   CHAT HISTORY
===================================== */

function renderHistory() {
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

/* =====================================
   MESSAGE DISPLAY
===================================== */

function renderMessages() {
  elements.messages.innerHTML = "";

  const chat = getCurrentChat();

  if (!chat || chat.messages.length === 0) {
    elements.messages.appendChild(
      elements.welcome
    );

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

  chat.messages.push({
    role,
    content
  });

  updateChatTitle(chat);

  saveChats();
  renderHistory();

  return addMessageToScreen(role, content);
}

/* =====================================
   TYPING INDICATOR
===================================== */

function showTyping() {
  const typing = document.createElement("div");

  typing.className = "message assistant";
  typing.id = "typingIndicator";

  typing.innerHTML = `
    <div class="message-avatar">N</div>
    <div class="message-content">
      <div class="typing-indicator">
        <span></span>
        <span></span>
        <span></span>
      </div>
    </div>
  `;

  elements.messages.appendChild(typing);

  scrollToBottom();
}

function removeTyping() {
  $("typingIndicator")?.remove();
}

/* =====================================
   SEND MESSAGE
===================================== */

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

  addMessage("user", text || "Please analyze the attached file.");

  elements.userInput.value = "";
  elements.userInput.style.height = "auto";

  clearSelectedFiles();

  isGenerating = true;
  controller = new AbortController();

  elements.sendBtn.hidden = true;
  elements.stopBtn.hidden = false;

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

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "The server returned an error."
      );
    }

    if (!data.reply) {
      throw new Error("The AI returned an empty reply.");
    }

    removeTyping();

    addMessage(
      "assistant",
      String(data.reply)
    );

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
    }

  } finally {
    isGenerating = false;
    controller = null;

    elements.sendBtn.hidden = false;
    elements.stopBtn.hidden = true;

    elements.userInput.focus();
  }
}

/* =====================================
   STOP GENERATION
===================================== */

function stopGeneration() {
  if (controller) {
    controller.abort();
  }
}

/* =====================================
   FILE ATTACHMENTS
===================================== */

function renderFilePreview() {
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
  elements.fileInput.value = "";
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

/* =====================================
   SIDEBAR
===================================== */

function openSidebar() {
  elements.sidebar.classList.add("open");
  elements.sidebarBackdrop.classList.add("active");
}

function closeSidebar() {
  elements.sidebar.classList.remove("open");
  elements.sidebarBackdrop.classList.remove("active");
}

/* =====================================
   THEME
===================================== */

function applyTheme() {
  document.body.classList.toggle(
    "light",
    settings.theme === "light"
  );

  elements.themeSelect.value = settings.theme;
}

function toggleTheme() {
  settings.theme =
    settings.theme === "dark" ? "light" : "dark";

  applyTheme();
  saveSettings();
}

/* =====================================
   SETTINGS
===================================== */

function openSettings() {
  elements.settingsModal.classList.add("active");

  elements.themeSelect.value = settings.theme;
  elements.enterToSend.checked = settings.enterToSend;
}

function closeSettings() {
  elements.settingsModal.classList.remove("active");
}

function saveSettingsChanges() {
  settings.theme = elements.themeSelect.value;
  settings.enterToSend = elements.enterToSend.checked;

  applyTheme();
  saveSettings();
  closeSettings();

  showToast("Settings saved.");
}

/* =====================================
   VOICE INPUT
===================================== */

function setupVoice() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    elements.voiceBtn.addEventListener("click", () => {
      showToast("Voice recognition is not supported in this browser.");
    });

    return;
  }

  recognition = new SpeechRecognition();

  recognition.lang = "hi-IN";
  recognition.interimResults = true;
  recognition.continuous = false;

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
    showToast(`Voice error: ${event.error}`);
    elements.voiceBtn.classList.remove("recording");
  };

  recognition.onend = () => {
    elements.voiceBtn.classList.remove("recording");
  };

  elements.voiceBtn.addEventListener("click", () => {
    if (elements.voiceBtn.classList.contains("recording")) {
      recognition.stop();
      return;
    }

    try {
      recognition.start();
      elements.voiceBtn.classList.add("recording");
    } catch (error) {
      showToast("Voice input could not start.");
    }
  });
}

/* =====================================
   EVENT LISTENERS
===================================== */

function initializeEvents() {

  elements.sendBtn.addEventListener(
    "click",
    sendMessage
  );

  elements.stopBtn.addEventListener(
    "click",
    stopGeneration
  );

  elements.newChatBtn.addEventListener(
    "click",
    newChat
  );

  elements.menuBtn.addEventListener(
    "click",
    openSidebar
  );

  elements.closeSidebarBtn.addEventListener(
    "click",
    closeSidebar
  );

  elements.sidebarBackdrop.addEventListener(
    "click",
    closeSidebar
  );

  elements.attachBtn.addEventListener(
    "click",
    () => elements.fileInput.click()
  );

  elements.fileInput.addEventListener(
    "change",
    event => {
      handleFiles(Array.from(event.target.files || []));
      elements.fileInput.value = "";
    }
  );

  elements.userInput.addEventListener(
    "input",
    () => {
      elements.userInput.style.height = "auto";

      elements.userInput.style.height =
        Math.min(
          elements.userInput.scrollHeight,
          170
        ) + "px";
    }
  );

  elements.userInput.addEventListener(
    "keydown",
    event => {
      if (
        event.key === "Enter" &&
        !event.shiftKey &&
        settings.enterToSend
      ) {
        event.preventDefault();
        sendMessage();
      }
    }
  );

  elements.settingsBtn.addEventListener(
    "click",
    openSettings
  );

  elements.closeSettingsBtn.addEventListener(
    "click",
    closeSettings
  );

  elements.saveSettingsBtn.addEventListener(
    "click",
    saveSettingsChanges
  );

  elements.settingsModal.addEventListener(
    "click",
    event => {
      if (event.target === elements.settingsModal) {
        closeSettings();
      }
    }
  );

  elements.themeBtn.addEventListener(
    "click",
    toggleTheme
  );

  elements.topThemeBtn.addEventListener(
    "click",
    toggleTheme
  );

  document.querySelectorAll(".suggestion-btn").forEach(
    button => {
      button.addEventListener("click", () => {
        elements.userInput.value =
          button.dataset.prompt || "";

        elements.userInput.focus();

        elements.userInput.dispatchEvent(
          new Event("input")
        );
      });
    }
  );

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeSidebar();
      closeSettings();
    }
  });
}

/* =====================================
   INITIALIZE APPLICATION
===================================== */

function initializeNoble() {
  loadStorage();

  applyTheme();

  initializeEvents();

  setupVoice();

  if (chats.length > 0) {
    currentChatId = chats[0].id;
  } else {
    createChat();
  }

  renderHistory();
  renderMessages();
}

initializeNoble();
     
