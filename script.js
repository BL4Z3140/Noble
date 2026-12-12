
"use strict";

/* =====================================
   NOBLE AI — COMPLETE SCRIPT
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
let isListening = false;
let isSpeaking = false;
let recognition = null;
let recognitionShouldRestart = false;

const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;


/* =====================================
   HELPERS
===================================== */

function on(id, event, callback) {
  const element = $(id);

  if (element) {
    element.addEventListener(event, callback);
  }
}

function setText(id, value) {
  const element = $(id);

  if (element) {
    element.textContent = value;
  }
}

function setHidden(id, hidden) {
  const element = $(id);

  if (!element) return;

  element.hidden = hidden;
  element.style.display = hidden ? "none" : "";
}

function safeJSON(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}


/* =====================================
   THEME
===================================== */

function applyTheme(theme) {
  const selected = theme === "light" ? "light" : "dark";

  document.body.dataset.theme = selected;
  document.documentElement.style.colorScheme = selected;

  try {
    localStorage.setItem("noble_theme", selected);
  } catch (error) {
    console.warn(error);
  }

  const button = $("themeToggleBtn");

  if (button) {
    button.textContent = selected === "dark" ? "☀" : "☾";

    button.title = selected === "dark"
      ? "Switch to Light Mode"
      : "Switch to Dark Mode";
  }
}

function toggleTheme() {
  const current = document.body.dataset.theme || "dark";

  applyTheme(current === "dark" ? "light" : "dark");
}


/* =====================================
   AVATAR
===================================== */

function setAvatarExpression(expression) {
  const allowed = [
    "idle",
    "speaking",
    "listening",
    "happy",
    "thinking",
    "sad"
  ];

  if (!allowed.includes(expression)) {
    expression = "idle";
  }

  ["nobleAvatar", "voiceAvatar"].forEach((id) => {
    const avatar = $(id);

    if (avatar) {
      avatar.dataset.expression = expression;
    }
  });

  const labels = {
    idle: "Ready to chat",
    speaking: "Speaking...",
    listening: "Listening...",
    happy: "Feeling great",
    thinking: "Thinking...",
    sad: "Something went wrong"
  };

  setText("presenceStatus", labels[expression]);
}

function getExpression(text) {
  const lower = text.toLowerCase();

  if (/sorry|unfortunately|problem|failed|error/.test(lower)) {
    return "sad";
  }

  if (/awesome|great|congratulations|excellent|wonderful/.test(lower)) {
    return "happy";
  }

  if (/thinking|analyzing|considering/.test(lower)) {
    return "thinking";
  }

  return "idle";
}


/* =====================================
   CHAT STORAGE
===================================== */

function saveChats() {
  try {
    localStorage.setItem("noble_chats", JSON.stringify(chats));
  } catch (error) {
    console.error("Chat storage error:", error);
  }
}

function loadChats() {
  const stored = safeJSON(
    localStorage.getItem("noble_chats") || "[]",
    []
  );

  chats = Array.isArray(stored)
    ? stored.filter(chat =>
        chat &&
        typeof chat.id === "string" &&
        Array.isArray(chat.messages)
      )
    : [];

  renderHistory();
}

function createChat() {
  const chat = {
    id: Date.now().toString() +
      Math.random().toString(36).slice(2, 8),

    title: "New Chat",
    messages: []
  };

  chats.unshift(chat);

  currentChat = chat.id;
  activeChat = chat.messages;

  saveChats();
  renderHistory();

  return chat;
}

function ensureChat() {
  const chat = chats.find(item => item.id === currentChat);

  if (chat) {
    activeChat = chat.messages;
    return chat;
  }

  return createChat();
}


/* =====================================
   CHAT HISTORY
===================================== */

function renderHistory() {
  const box = $("chatHistory");

  if (!box) return;

  box.replaceChildren();

  if (!chats.length) {
    const empty = document.createElement("div");

    empty.className = "history-empty";
    empty.textContent = "No conversations yet";

    box.appendChild(empty);
    return;
  }

  chats.forEach(chat => {
    const row = document.createElement("div");

    row.className = "history-row";

    if (chat.id === currentChat) {
      row.classList.add("active");
    }

    const item = document.createElement("button");

    item.type = "button";
    item.className = "history-item";
    item.textContent = chat.title || "New Chat";

    item.addEventListener("click", () => {
      loadChat(chat.id);
    });

    const remove = document.createElement("button");

    remove.type = "button";
    remove.className = "history-action";
    remove.textContent = "×";
    remove.title = "Delete chat";

    remove.addEventListener("click", event => {
      event.stopPropagation();
      deleteChat(chat.id);
    });

    row.append(item, remove);
    box.appendChild(row);
  });

  filterHistory();
}

function filterHistory() {
  const query = ($("historySearch")?.value || "")
    .trim()
    .toLowerCase();

  document.querySelectorAll(".history-row").forEach(row => {
    const title =
      row.querySelector(".history-item")?.textContent || "";

    row.style.display =
      title.toLowerCase().includes(query) ? "flex" : "none";
  });
}

function deleteChat(id) {
  chats = chats.filter(chat => chat.id !== id);

  if (currentChat === id) {
    currentChat = null;
    activeChat = [];

    clearMessages();

    selectedFiles = [];
    renderFilePreview();

    if ($("userInput")) {
      $("userInput").value = "";
    }
  }

  saveChats();
  renderHistory();

  if (!currentChat && chats.length) {
    loadChat(chats[0].id);
  } else if (!currentChat) {
    showWelcome();
  }
}

function loadChat(id) {
  stopGeneration();
  stopSpeaking();

  const chat = chats.find(item => item.id === id);

  if (!chat) return;

  currentChat = id;
  activeChat = chat.messages;

  clearMessages();

  activeChat.forEach(message => {
    if (!message || typeof message.content !== "string") {
      return;
    }

    const role =
      message.role === "assistant" || message.role === "ai"
        ? "ai"
        : "user";

    addMessage(message.content, role, false);
  });

  if (!activeChat.length) {
    showWelcome();
  }

  renderHistory();
  closeSidebar();

  setAvatarExpression("idle");
}

function newChat() {
  stopGeneration();
  stopSpeaking();
  stopVoiceMode();

  currentChat = null;
  activeChat = [];
  selectedFiles = [];

  if ($("userInput")) {
    $("userInput").value = "";
  }

  renderFilePreview();
  showWelcome();
  renderHistory();

  setAvatarExpression("idle");
}


/* =====================================
   MESSAGE DISPLAY
===================================== */

function clearMessages() {
  const box = $("messages");

  if (box) {
    box.replaceChildren();
  }
}

function showWelcome() {
  const box = $("messages");
  const welcome = $("welcome");

  if (!box || !welcome) return;

  box.replaceChildren(welcome);
}

function addMessage(text, role, save = true) {
  const box = $("messages");

  if (!box) return null;

  const welcome = $("welcome");

  if (welcome?.parentNode) {
    welcome.remove();
  }

  const normalizedRole =
    role === "ai" || role === "assistant"
      ? "assistant"
      : "user";

  const message = document.createElement("div");

  message.className = `message ${normalizedRole}`;

  const avatar = document.createElement("div");

  avatar.className = "message-avatar";
  avatar.textContent =
    normalizedRole === "assistant" ? "✦" : "👤";

  const content = document.createElement("div");

  content.className = "message-content";
  content.textContent = String(text);

  message.append(avatar, content);

  box.appendChild(message);
  box.scrollTop = box.scrollHeight;

  if (save) {
    const chat = ensureChat();

    activeChat.push({
      role: normalizedRole,
      content: String(text)
    });

    if (
      normalizedRole === "user" &&
      chat.title === "New Chat"
    ) {
      chat.title = String(text).slice(0, 35);
    }

    chat.messages = activeChat;

    saveChats();
    renderHistory();
  }

  return message;
}


/* =====================================
   FILE ATTACHMENTS
===================================== */

function openFilePicker() {
  $("fileInput")?.click();
}

function addFiles(fileList) {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "text/plain"
  ];

  for (const file of fileList) {
    if (!allowedTypes.includes(file.type)) {
      alert("Unsupported file type: " + file.name);
      continue;
    }

    if (file.size > 8 * 1024 * 1024) {
      alert(file.name + " is larger than 8 MB.");
      continue;
    }

    if (selectedFiles.length >= 5) {
      alert("Maximum 5 files allowed.");
      break;
    }

    const duplicate = selectedFiles.some(existing =>
      existing.name === file.name &&
      existing.size === file.size &&
      existing.lastModified === file.lastModified
    );

    if (!duplicate) {
      selectedFiles.push(file);
    }
  }

  renderFilePreview();
}

function renderFilePreview() {
  const preview = $("filePreview");

  if (!preview) return;

  preview.replaceChildren();

  selectedFiles.forEach((file, index) => {
    const item = document.createElement("div");

    item.className = "attachment-item";

    const name = document.createElement("span");

    name.textContent = file.name;
    name.title = file.name;

    const remove = document.createElement("button");

    remove.type = "button";
    remove.textContent = "×";
    remove.title = "Remove attachment";

    remove.addEventListener("click", () => {
      selectedFiles.splice(index, 1);
      renderFilePreview();
    });

    item.append(name, remove);
    preview.appendChild(item);
  });
}

on("fileInput", "change", () => {
  addFiles(Array.from($("fileInput").files || []));
  $("fileInput").value = "";
});

on("attachBtn", "click", openFilePicker);


/* =====================================
   SEND MESSAGE
===================================== */

async function sendMessage(textOverride = null) {
  if (isGenerating) return;

  const input = $("userInput");

  const text = String(
    textOverride !== null
      ? textOverride
      : input?.value || ""
  ).trim();

  if (!text && selectedFiles.length === 0) {
    return;
  }

  ensureChat();

  const outgoingFiles = [...selectedFiles];

  selectedFiles = [];
  renderFilePreview();

  if (textOverride === null && input) {
    input.value = "";
  }

  addMessage(
    text || "Please analyze my attached file.",
    "user"
  );

  setHidden("sendBtn", true);
  setHidden("stopBtn", false);

  isGenerating = true;
  controller = new AbortController();

  setAvatarExpression("thinking");

  try {
    const formData = new FormData();

    formData.append(
      "messages",
      JSON.stringify(activeChat.slice(-30))
    );

    outgoingFiles.forEach(file => {
      formData.append("files", file, file.name);
    });

    const response = await fetch(`${BACKEND_URL}/chat`, {
      method: "POST",
      body: formData,
      signal: controller.signal
    });

    const responseText = await response.text();

    let data;

    try {
      data = responseText ? JSON.parse(responseText) : {};
    } catch {
      throw new Error("Server returned an invalid response.");
    }

    if (!response.ok) {
      throw new Error(
        data.error || `Server error (${response.status})`
      );
    }

    const reply =
      typeof data.reply === "string" && data.reply.trim()
        ? data.reply
        : "I couldn't generate a response.";

    addMessage(reply, "ai");

    setAvatarExpression(getExpression(reply));

    if (voiceActive && !isMuted) {
      speakReply(reply);
    }

  } catch (error) {
    if (error.name !== "AbortError") {
      console.error("Noble AI error:", error);

      addMessage(
        "Error: " + (error.message || "Something went wrong."),
        "ai"
      );

      setAvatarExpression("sad");
    }

  } finally {
    isGenerating = false;
    controller = null;

    setHidden("sendBtn", false);
    setHidden("stopBtn", true);

    if (voiceActive && !isMuted && !isSpeaking) {
      setAvatarExpression("listening");
      setVoiceCaption("I'm listening. Talk to me.");
      restartRecognition();
    }
  }
}

on("sendBtn", "click", () => sendMessage());

on("userInput", "keydown", event => {
  if (
    event.key === "Enter" &&
    !event.shiftKey &&
    !event.isComposing
  ) {
    event.preventDefault();
    sendMessage();
  }
});


/* =====================================
   STOP GENERATION
===================================== */

function stopGeneration() {
  if (controller) {
    controller.abort();
    controller = null;
  }

  isGenerating = false;

  setHidden("sendBtn", false);
  setHidden("stopBtn", true);

  if (voiceActive && !isMuted) {
    setVoiceCaption("I'm listening.");
    setAvatarExpression("listening");
    restartRecognition();
  }
}

on("stopBtn", "click", stopGeneration);


/* =====================================
   VOICE MODE
===================================== */

function setVoiceCaption(text) {
  setText("voiceCaption", text);
}

function setVoiceStatus(text) {
  setText("voiceStatus", text);
}

function startVoiceMode() {
  if (!SpeechRecognition) {
    alert("Voice recognition is not supported. Try Chrome.");
    return;
  }

  if (voiceActive) return;

  voiceActive = true;
  isMuted = false;

  const overlay = $("voiceOverlay");

  overlay?.classList.add("active");
  overlay?.setAttribute("aria-hidden", "false");

  updateMuteButton();

  setVoiceCaption("I'm listening. Talk to me.");
  setVoiceStatus("Listening");

  setAvatarExpression("listening");

  createRecognition();
  startRecognition();
}

function stopVoiceMode() {
  voiceActive = false;
  isMuted = false;

  recognitionShouldRestart = false;

  stopRecognition();
  stopSpeaking();

  const overlay = $("voiceOverlay");

  overlay?.classList.remove("active");
  overlay?.setAttribute("aria-hidden", "true");

  setAvatarExpression("idle");
}

function updateMuteButton() {
  const button = $("muteBtn");

  const icon = button?.querySelector("span");
  const label = button?.querySelector("small");

  if (icon) {
    icon.textContent = isMuted ? "🔇" : "🎙";
  }

  if (label) {
    label.textContent = isMuted ? "Unmute" : "Mute";
  }

  button?.classList.toggle("muted", isMuted);
}

function toggleMute() {
  if (!voiceActive) return;

  isMuted = !isMuted;

  updateMuteButton();

  if (isMuted) {
    recognitionShouldRestart = false;

    stopRecognition();
    stopSpeaking();

    setVoiceStatus("Muted");
    setVoiceCaption("Microphone muted.");

    setAvatarExpression("idle");

  } else {
    setVoiceStatus("Listening");
    setVoiceCaption("I'm listening. Talk to me.");

    setAvatarExpression("listening");

    createRecognition();
    startRecognition();
  }
}

on("voiceMainBtn", "click", startVoiceMode);
on("voiceEndBtn", "click", stopVoiceMode);
on("voiceCloseBtn", "click", stopVoiceMode);
on("muteBtn", "click", toggleMute);

on("voiceAttachBtn", "click", () => {
  openFilePicker();
});


/* =====================================
   SPEECH RECOGNITION
===================================== */

function createRecognition() {
  if (!SpeechRecognition) return;

  stopRecognition();

  recognition = new SpeechRecognition();

  recognition.lang = "en-IN";
  recognition.continuous = true;
  recognition.interimResults = false;

  recognition.onstart = () => {
    isListening = true;

    if (voiceActive && !isMuted && !isSpeaking) {
      setVoiceStatus("Listening");
      setAvatarExpression("listening");
    }
  };

  recognition.onresult = event => {
    let finalText = "";

    for (
      let i = event.resultIndex;
      i < event.results.length;
      i++
    ) {
      const result = event.results[i];

      if (result.isFinal) {
        finalText += result[0].transcript + " ";
      }
    }

    finalText = finalText.trim();

    if (
      finalText &&
      voiceActive &&
      !isMuted &&
      !isGenerating
    ) {
      recognitionShouldRestart = true;

      stopRecognition();
      sendMessage(finalText);
    }
  };

  recognition.onerror = event => {
    console.warn("Voice recognition:", event.error);

    if (event.error === "not-allowed") {
      recognitionShouldRestart = false;

      setVoiceCaption("Please allow microphone permission.");
      setVoiceStatus("Permission needed");
    }
  };

  recognition.onend = () => {
    isListening = false;

    if (
      voiceActive &&
      !isMuted &&
      !isSpeaking &&
      !isGenerating &&
      recognitionShouldRestart
    ) {
      startRecognition();
    }
  };
}

function startRecognition() {
  if (
    !recognition ||
    !voiceActive ||
    isMuted ||
    isListening
  ) {
    return;
  }

  recognitionShouldRestart = true;

  try {
    recognition.start();
  } catch (error) {
    console.warn("Recognition start:", error.message);
  }
}

function stopRecognition() {
  recognitionShouldRestart = false;

  if (!recognition) {
    isListening = false;
    return;
  }

  try {
    recognition.stop();
  } catch (error) {
    console.warn("Recognition stop:", error.message);
  }

  isListening = false;
}

function restartRecognition() {
  if (!voiceActive || isMuted || isSpeaking || isGenerating) {
    return;
  }

  createRecognition();
  startRecognition();
}


/* =====================================
   SPEECH OUTPUT
===================================== */

function speakReply(text) {
  if (
    !("speechSynthesis" in window) ||
    !voiceActive ||
    isMuted
  ) {
    return;
  }

  stopRecognition();
  speechSynthesis.cancel();

  isSpeaking = true;

  setVoiceStatus("Speaking");
  setVoiceCaption("Noble AI is speaking...");

  setAvatarExpression("speaking");

  const utterance = new SpeechSynthesisUtterance(text);

  utterance.lang = "en-IN";
  utterance.rate = 1;
  utterance.pitch = 1.05;
  utterance.volume = 1;

  const voices = speechSynthesis.getVoices();

  const selectedVoice = voices.find(voice =>
    voice.lang.toLowerCase() === "en-in"
  );

  if (selectedVoice) {
    utterance.voice = selectedVoice;
  }

  utterance.onstart = () => {
    isSpeaking = true;
    setAvatarExpression("speaking");
  };

  utterance.onend = finishSpeaking;
  utterance.onerror = finishSpeaking;

  speechSynthesis.speak(utterance);
}

function finishSpeaking() {
  isSpeaking = false;

  if (!voiceActive) return;

  if (isMuted) {
    setVoiceStatus("Muted");
    setAvatarExpression("idle");
    return;
  }

  setVoiceStatus("Listening");
  setVoiceCaption("I'm listening. Talk to me.");

  setAvatarExpression("listening");

  restartRecognition();
}

function stopSpeaking() {
  if ("speechSynthesis" in window) {
    speechSynthesis.cancel();
  }

  isSpeaking = false;
}


/* =====================================
   SIDEBAR
===================================== */

const sidebar = $("sidebar");

function openSidebar() {
  sidebar?.classList.add("open");

  $("sidebarBackdrop")?.classList.add("active");
}

function closeSidebar() {
  sidebar?.classList.remove("open");

  $("sidebarBackdrop")?.classList.remove("active");
}

on("menuBtn", "click", openSidebar);
on("moreBtn", "click", openSidebar);

on("closeSidebarBtn", "click", closeSidebar);
on("sidebarBackdrop", "click", closeSidebar);

on("newChatBtn", "click", () => {
  newChat();
  closeSidebar();
});


/* =====================================
   SETTINGS MODAL
===================================== */

function openModal(id) {
  const modal = $(id);
  if (!modal) return;

  modal.classList.add("active");
  modal.setAttribute("aria-hidden", "false");
}

function closeModal(id) {
  const modal = $(id);
  if (!modal) return;

  modal.classList.remove("active");
  modal.setAttribute("aria-hidden", "true");
}

on("settingsBtn", "click", () => {
  closeSidebar();
  openModal("settingsModal");
});

on("closeSettingsBtn", "click", () => {
  closeModal("settingsModal");
});

on("saveSettingsBtn", "click", () => {
  const model = $("modelInput")?.value.trim();

  try {
    if (model) {
      localStorage.setItem("noble_model", model);
    } else {
      localStorage.removeItem("noble_model");
    }
  } catch (error) {
    console.warn("Settings storage error:", error);
  }

  closeModal("settingsModal");
  alert("Settings saved successfully!");
});


/* =====================================
   PRO MODAL
===================================== */

on("proBtn", "click", () => {
  openModal("proModal");
});

on("proSidebarBtn", "click", () => {
  closeSidebar();
  openModal("proModal");
});

on("closeProBtn", "click", () => {
  closeModal("proModal");
});

on("proLearnBtn", "click", () => {
  closeModal("proModal");
  alert("Noble AI Pro information coming soon!");
});


/* =====================================
   OTHER BUTTONS
===================================== */

on("themeToggleBtn", "click", toggleTheme);

on("historySearch", "input", filterHistory);

on("helpBtn", "click", () => {
  alert(
    "Welcome to Noble AI!\n\n" +
    "Type a message and press Send to start chatting."
  );
});


/* =====================================
   SUGGESTION BUTTONS
===================================== */

document.querySelectorAll(".suggestion").forEach(button => {
  button.addEventListener("click", () => {
    const text =
      button.dataset.prompt ||
      button.textContent.trim();

    if (text) {
      sendMessage(text);
    }
  });
});


/* =====================================
   MODAL BACKDROPS
===================================== */

["settingsModal", "proModal"].forEach(id => {
  const modal = $(id);

  if (!modal) return;

  modal.addEventListener("click", event => {
    if (event.target === modal) {
      closeModal(id);
    }
  });
});


/* =====================================
   KEYBOARD SHORTCUTS
===================================== */

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeSidebar();
    closeModal("settingsModal");
    closeModal("proModal");

    if (voiceActive) {
      stopVoiceMode();
    }
  }
});


/* =====================================
   INITIALIZATION
===================================== */

function initializeNoble() {
  let savedTheme = "dark";

  try {
    savedTheme = localStorage.getItem("noble_theme") || "dark";
  } catch (error) {
    console.warn("Theme storage unavailable:", error);
  }

  applyTheme(savedTheme);

  loadChats();

  if (chats.length > 0) {
    loadChat(chats[0].id);
  } else {
    showWelcome();
  }

  setHidden("stopBtn", true);
  setHidden("sendBtn", false);

  setAvatarExpression("idle");

  renderFilePreview();

  console.log("Noble AI initialized successfully.");
}

initializeNoble();
