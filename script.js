
const $ = (id) => document.getElementById(id);

const BACKEND_URL = "https://noble-ai-13ol.onrender.com";

const sidebar = $("sidebar");
const messagesBox = $("messages");
const welcome = $("welcome");
const input = $("userInput");
const fileInput = $("fileInput");
const filePreview = $("filePreview");

let chats = [];
let activeChat = [];
let currentChat = null;
let selectedFiles = [];

let controller = null;
let isGenerating = false;

let voiceActive = false;
let isMuted = false;
let recognition = null;
let isListening = false;
let isSpeaking = false;

const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

/* ---------------------------
   SAFE HELPERS
--------------------------- */

function safeClick(id, callback) {
  const element = $(id);
  if (element) element.addEventListener("click", callback);
}

function setHidden(id, hidden) {
  const element = $(id);
  if (element) element.hidden = hidden;
}

function setText(id, text) {
  const element = $(id);
  if (element) element.textContent = text;
}

/* ---------------------------
   THEME SYSTEM
--------------------------- */

function applyTheme(theme) {
  const selectedTheme =
    theme === "light" ? "light" : "dark";

  document.body.dataset.theme = selectedTheme;

  document.documentElement.style.colorScheme =
    selectedTheme;

  localStorage.setItem("noble_theme", selectedTheme);

  const button = $("themeToggleBtn");

  if (button) {
    button.textContent =
      selectedTheme === "dark" ? "☀️" : "🌙";

    button.title =
      selectedTheme === "dark"
        ? "Switch to Light Mode"
        : "Switch to Dark Mode";
  }
}

function toggleTheme() {
  const current =
    document.body.dataset.theme || "dark";

  applyTheme(current === "dark" ? "light" : "dark");
}

/* ---------------------------
   AVATAR SYSTEM
--------------------------- */

function setAvatarExpression(expression) {
  const avatars = [
    $("nobleAvatar"),
    $("voiceAvatar")
  ].filter(Boolean);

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

  avatars.forEach((avatar) => {
    avatar.dataset.expression = expression;

    avatar.classList.remove(...allowed);
    avatar.classList.add(expression);
  });

  const presence = $("presenceStatus");

  if (presence) {
    const labels = {
      idle: "Ready to chat",
      speaking: "Speaking...",
      listening: "Listening...",
      happy: "Feeling great",
      thinking: "Thinking...",
      sad: "Something went wrong"
    };

    presence.textContent = labels[expression] || "Ready";
  }
}

function getExpression(text) {
  const lower = text.toLowerCase();

  if (
    /sorry|unfortunately|sad|problem|failed|error/.test(lower)
  ) {
    return "sad";
  }

  if (
    /awesome|great|congratulations|excellent|wonderful|happy/.test(lower)
  ) {
    return "happy";
  }

  if (
    /thinking|let me think|analyzing|considering/.test(lower)
  ) {
    return "thinking";
  }

  return "idle";
}

function setVoiceCaption(text) {
  setText("voiceCaption", text);
}

function setVoiceStatus(text) {
  setText("voiceStatus", text);
}

/* ---------------------------
   CHAT STORAGE
--------------------------- */

function saveChats() {
  try {
    localStorage.setItem(
      "noble_chats",
      JSON.stringify(chats)
    );
  } catch (error) {
    console.error("Chat save error:", error);
  }
}

function loadChats() {
  try {
    chats = JSON.parse(
      localStorage.getItem("noble_chats") || "[]"
    );

    if (!Array.isArray(chats)) chats = [];
  } catch {
    chats = [];
  }

  renderHistory();
}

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

  chats.forEach((chat) => {
    const row = document.createElement("div");
    row.className = "history-row";

    const item = document.createElement("button");
    item.className = "history-item";
    item.textContent = chat.title || "New Chat";

    if (currentChat === chat.id) {
      item.classList.add("active");
    }

    item.onclick = () => loadChat(chat.id);

    const remove = document.createElement("button");
    remove.className = "history-action";
    remove.textContent = "×";
    remove.title = "Delete chat";

    remove.onclick = (event) => {
      event.stopPropagation();

      chats = chats.filter((c) => c.id !== chat.id);

      if (currentChat === chat.id) {
        newChat();
      }

      saveChats();
      renderHistory();
    };

    row.append(item, remove);
    box.appendChild(row);
  });
}

function createChat() {
  const id = Date.now().toString();

  const chat = {
    id,
    title: "New Chat",
    messages: []
  };

  chats.unshift(chat);
  currentChat = id;
  activeChat = chat.messages;

  saveChats();
  renderHistory();

  return chat;
}

function ensureChat() {
  if (currentChat) {
    const existing = chats.find(
      (c) => c.id === currentChat
    );

    if (existing) {
      activeChat = existing.messages;
      return existing;
    }
  }

  return createChat();
}

function loadChat(id) {
  stopGeneration();
  stopSpeaking();

  const chat = chats.find((c) => c.id === id);
  if (!chat) return;

  currentChat = id;
  activeChat = chat.messages || [];

  messagesBox.replaceChildren();

  activeChat.forEach((message) => {
    addMessage(message.content, message.role, false);
  });

  renderHistory();
  closeSidebar();
}

function newChat() {
  stopGeneration();
  stopSpeaking();
  stopVoiceMode();

  currentChat = null;
  activeChat = [];
  selectedFiles = [];

  renderFilePreview();

  if (input) input.value = "";

  if (messagesBox && welcome) {
    messagesBox.replaceChildren(welcome);
  }

  renderHistory();
  setAvatarExpression("idle");
}

/* ---------------------------
   MESSAGE DISPLAY
--------------------------- */

function addMessage(text, role, save = true) {
  if (!messagesBox) return null;

  if (welcome && welcome.parentNode) {
    welcome.remove();
  }

  const message = document.createElement("div");

  message.className =
    `message ${role === "ai" ? "assistant" : role}`;

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = role === "ai" ? "✦" : "👤";

  const content = document.createElement("div");
  content.className = "message-content";
  content.textContent = text;

  message.append(avatar, content);
  messagesBox.appendChild(message);

  messagesBox.scrollTop = messagesBox.scrollHeight;

  if (save) {
    const chat = ensureChat();

    activeChat.push({
      role: role === "ai" ? "assistant" : "user",
      content: text
    });

    if (
      role === "user" &&
      chat.title === "New Chat"
    ) {
      chat.title = text.slice(0, 35) || "New Chat";
    }

    chat.messages = activeChat;

    saveChats();
    renderHistory();
  }

  return message;
}

/* ---------------------------
   FILE ATTACHMENTS
--------------------------- */

function openFilePicker() {
  if (fileInput) fileInput.click();
}

function addFiles(files) {
  const allowed = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "text/plain"
  ];

  for (const file of files) {
    if (!allowed.includes(file.type)) {
      alert(`Unsupported file: ${file.name}`);
      continue;
    }

    if (file.size > 8 * 1024 * 1024) {
      alert(`${file.name} is larger than 8 MB.`);
      continue;
    }

    if (selectedFiles.length >= 5) {
      alert("Maximum 5 files allowed.");
      break;
    }

    selectedFiles.push(file);
  }

  renderFilePreview();
}

function renderFilePreview() {
  if (!filePreview) return;

  filePreview.replaceChildren();

  selectedFiles.forEach((file, index) => {
    const item = document.createElement("div");
    item.className = "attachment-item";

    const name = document.createElement("span");
    name.textContent = file.name;

    const remove = document.createElement("button");
    remove.textContent = "×";
    remove.title = "Remove attachment";

    remove.onclick = () => {
      selectedFiles.splice(index, 1);
      renderFilePreview();
    };

    item.append(name, remove);
    filePreview.appendChild(item);
  });
}

if (fileInput) {
  fileInput.addEventListener("change", () => {
    addFiles(Array.from(fileInput.files || []));
    fileInput.value = "";
  });
}

/* ---------------------------
   SEND MESSAGE
--------------------------- */

async function sendMessage(textOverride = null) {
  const text = (
    textOverride !== null
      ? textOverride
      : input.value
  ).trim();

  if (
    (!text && selectedFiles.length === 0) ||
    isGenerating
  ) {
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
  setVoiceCaption("Noble is thinking...");

  try {
    const formData = new FormData();

    formData.append(
      "messages",
      JSON.stringify(activeChat.slice(-30))
    );

    outgoingFiles.forEach((file) => {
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
        data.error || "Request failed."
      );
    }

    const reply =
      typeof data.reply === "string"
        ? data.reply
        : "I couldn't generate a response.";

    addMessage(reply, "ai");

    const expression = getExpression(reply);

    setAvatarExpression(expression);

    if (voiceActive && !isMuted) {
      speakReply(reply);
    } else {
      setVoiceCaption("I'm listening. Talk to me.");
    }

  } catch (error) {
    if (error.name !== "AbortError") {
      addMessage(
        `Error: ${error.message || "Something went wrong."}`,
        "ai"
      );

      setVoiceCaption("Something went wrong.");
      setAvatarExpression("sad");
    }

  } finally {
    isGenerating = false;
    controller = null;

    setHidden("sendBtn", false);
    setHidden("stopBtn", true);

    if (voiceActive && !isMuted && !isSpeaking) {
      setAvatarExpression("listening");
      restartRecognition();
    }
  }
}

/* ---------------------------
   STOP GENERATION
--------------------------- */

function stopGeneration() {
  if (controller) {
    controller.abort();
    controller = null;
  }

  isGenerating = false;

  setHidden("sendBtn", false);
  setHidden("stopBtn", true);

  stopSpeaking();

  if (voiceActive && !isMuted) {
    setVoiceCaption("I'm listening.");
    setAvatarExpression("listening");
    restartRecognition();
  }
}

/* ---------------------------
   VOICE MODE
--------------------------- */

function startVoiceMode() {
  if (!SpeechRecognition) {
    alert(
      "Voice recognition is not supported in this browser. Try Chrome."
    );
    return;
  }

  voiceActive = true;
  isMuted = false;

  $("voiceOverlay")?.classList.add("active");
  $("voiceOverlay")?.setAttribute("aria-hidden", "false");

  $("muteBtn")?.classList.remove("muted");

  const muteIcon = $("muteBtn")?.querySelector("span");
  const muteLabel = $("muteBtn")?.querySelector("small");

  if (muteIcon) muteIcon.textContent = "🎙";
  if (muteLabel) muteLabel.textContent = "Mute";

  setVoiceCaption("I'm listening. Talk to me.");
  setVoiceStatus("Listening");
  setAvatarExpression("listening");

  createRecognition();
  startRecognition();
}

function stopVoiceMode() {
  voiceActive = false;
  isMuted = false;

  stopRecognition();
  stopSpeaking();

  $("voiceOverlay")?.classList.remove("active");
  $("voiceOverlay")?.setAttribute("aria-hidden", "true");

  setAvatarExpression("idle");
}

function toggleMute() {
  if (!voiceActive) return;

  isMuted = !isMuted;

  const button = $("muteBtn");

  button?.classList.toggle("muted", isMuted);

  const icon = button?.querySelector("span");
  const label = button?.querySelector("small");

  if (icon) icon.textContent = isMuted ? "🔇" : "🎙";
  if (label) label.textContent = isMuted ? "Unmute" : "Mute";

  if (isMuted) {
    stopRecognition();
    stopSpeaking();

    setVoiceStatus("Muted");
    setVoiceCaption("Microphone muted.");
    setAvatarExpression("idle");
  } else {
    setVoiceStatus("Listening");
    setVoiceCaption("I'm listening. Talk to me.");
    setAvatarExpression("listening");

    startRecognition();
  }
}

/* ---------------------------
   SPEECH RECOGNITION
--------------------------- */

function createRecognition() {
  recognition = new SpeechRecognition();

  recognition.lang = "en-IN";
  recognition.continuous = true;
  recognition.interimResults = true;

  recognition.onstart = () => {
    isListening = true;

    if (voiceActive && !isMuted && !isSpeaking) {
      setVoiceStatus("Listening");
      setAvatarExpression("listening");
    }
  };

  recognition.onresult = (event) => {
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

    if (finalText && voiceActive && !isMuted) {
      stopRecognition();
      sendMessage(finalText);
    }
  };

  recognition.onerror = (event) => {
    console.error("Recognition error:", event.error);

    if (event.error === "not-allowed") {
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
      !isGenerating
    ) {
      restartRecognition();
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

  try {
    recognition.start();
  } catch (error) {
    console.warn("Recognition start:", error.message);
  }
}

function stopRecognition() {
  if (!recognition) return;

  try {
    recognition.stop();
  } catch (error) {
    console.warn(error);
  }

  isListening = false;
}

function restartRecognition() {
  if (
    !voiceActive ||
    isMuted ||
    isSpeaking ||
    isGenerating
  ) {
    return;
  }

  if (!recognition) {
    createRecognition();
  }

  if (!isListening) {
    startRecognition();
  }
}

/* ---------------------------
   SPEECH OUTPUT
--------------------------- */

function speakReply(text) {
  if (
    !("speechSynthesis" in window) ||
    !voiceActive ||
    isMuted
  ) {
    return;
  }

  stopRecognition();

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

  const selectedVoice = voices.find(
    (voice) =>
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

  setVoiceStatus(isMuted ? "Muted" : "Listening");
  setVoiceCaption("I'm listening. Talk to me.");

  setAvatarExpression(
    isMuted ? "idle" : "listening"
  );

  restartRecognition();
}

function stopSpeaking() {
  if ("speechSynthesis" in window) {
    speechSynthesis.cancel();
  }

  isSpeaking = false;
}

/* ---------------------------
   SIDEBAR
--------------------------- */

function openSidebar() {
  sidebar?.classList.add("open", "active");
}

function closeSidebar() {
  sidebar?.classList.remove("open", "active");
}

safeClick("menuBtn", openSidebar);
safeClick("closeSidebarBtn", closeSidebar);

safeClick("newChatBtn", () => {
  newChat();
  closeSidebar();
});

/* ---------------------------
   SETTINGS
--------------------------- */

safeClick("settingsBtn", () => {
  $("settingsModal")?.classList.add("show", "active");
  closeSidebar();
});

safeClick("closeSettingsBtn", () => {
  $("settingsModal")?.classList.remove("show", "active");
});

safeClick("saveSettingsBtn", () => {
  const model = $("modelInput")?.value.trim();

  if (model) {
    localStorage.setItem("noble_model", model);
  }

  $("settingsModal")?.classList.remove("show", "active");
});

/* ---------------------------
   PRO MODAL
--------------------------- */

function openProModal() {
  $("proModal")?.classList.add("active", "show");
}

function closeProModal() {
  $("proModal")?.classList.remove("active", "show");
}

safeClick("proBtn", openProModal);
safeClick("proSidebarBtn", () => {
  closeSidebar();
  openProModal();
});

safeClick("closeProBtn", closeProModal);

safeClick("proLearnBtn", () => {
  alert("Noble AI Pro information coming soon!");
});

/* ---------------------------
   THEME BUTTON
--------------------------- */

safeClick("themeToggleBtn", toggleTheme);

/* ---------------------------
   HISTORY SEARCH
--------------------------- */

safeClick("historySearch", () => {});

if ($("historySearch")) {
  $("historySearch").addEventListener("input", (event) => {
    const query = event.target.value.toLowerCase();

    document.querySelectorAll(".history-row").forEach((row) => {
      const title =
        row.querySelector(".history-item")?.textContent.toLowerCase() || "";

      row.style.display =
        title.includes(query) ? "flex" : "none";
    });
  });
}

/* ---------------------------
   SUGGESTIONS
--------------------------- */

document.querySelectorAll(".suggestion").forEach((button) => {
  button.addEventListener("click", () => {
    if (!input) return;

    input.value =
      button.dataset.prompt || button.textContent;

    sendMessage();
  });
});

/* ---------------------------
   BUTTON CONNECTIONS
--------------------------- */

safeClick("sendBtn", () => sendMessage());
safeClick("stopBtn", stopGeneration);

safeClick("attachBtn", openFilePicker);
safeClick("voiceAttachBtn", openFilePicker);

safeClick("voiceMainBtn", startVoiceMode);
safeClick("voiceCloseBtn", stopVoiceMode);
safeClick("voiceEndBtn", stopVoiceMode);
safeClick("muteBtn", toggleMute);

safeClick("moreBtn", openSidebar);

safeClick("helpBtn", () => {
  alert("Welcome to Noble AI!");
});

if (input) {
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });
}

/* ---------------------------
   INITIALIZATION
--------------------------- */

function initialize() {
  applyTheme(
    localStorage.getItem("noble_theme") || "dark"
  );

  loadChats();

  const savedModel = localStorage.getItem("noble_model");

  if (savedModel && $("modelInput")) {
    $("modelInput").value = savedModel;
  }

  if ("speechSynthesis" in window) {
    speechSynthesis.getVoices();
  }

  setAvatarExpression("idle");
}

initialize();
      
