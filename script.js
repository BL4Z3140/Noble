
const $ = (id) => document.getElementById(id);

const BACKEND_URL = "https://noble-ai-13ol.onrender.com";

const sidebar = $("sidebar");
const messages = $("messages");
const welcome = $("welcome");
const input = $("userInput");
const modal = $("settingsModal");
const historyBox = $("chatHistory");
const historySearch = $("historySearch");

let chats = [];
let activeChat = [];
let currentChat = null;
let controller = null;

let selectedFiles = [];
let recognition = null;
let isListening = false;
let speechEnabled = true;
let currentUtterance = null;

// Load saved chats
try {
  const saved = JSON.parse(localStorage.getItem("noble_chats") || "[]");
  chats = Array.isArray(saved) ? saved : [];
} catch {
  chats = [];
}

function saveChats() {
  try {
    localStorage.setItem("noble_chats", JSON.stringify(chats));
  } catch (error) {
    console.error(error);
    alert("Chat storage is full or unavailable.");
  }
}

function showWelcome() {
  messages.replaceChildren(welcome);
}

function addMessage(text, type) {
  welcome.remove();

  const div = document.createElement("div");
  div.className = "message " + type;
  div.textContent = text;

  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;

  return div;
}

// Chat history
function renderHistory() {
  if (!historyBox) return;

  historyBox.replaceChildren();

  const query = historySearch
    ? historySearch.value.trim().toLowerCase()
    : "";

  const filtered = chats
    .map((chat, index) => ({ chat, index }))
    .filter(({ chat }) => {
      const title = (chat.title || "New Chat").toLowerCase();
      const content = (chat.messages || [])
        .map(message => message.content || "")
        .join(" ")
        .toLowerCase();

      return title.includes(query) || content.includes(query);
    });

  if (!filtered.length) {
    const empty = document.createElement("p");
    empty.className = "history-empty";
    empty.textContent = query
      ? "No matching conversations found."
      : "Your chats will appear here";

    historyBox.appendChild(empty);
    return;
  }

  filtered.forEach(({ chat, index }) => {
    const row = document.createElement("div");
    row.className = "history-row";

    const openBtn = document.createElement("button");
    openBtn.className = "history-item";
    openBtn.textContent = chat.title || "New Chat";

    openBtn.addEventListener("click", () => loadChat(index));

    const renameBtn = document.createElement("button");
    renameBtn.className = "history-action";
    renameBtn.textContent = "✎";

    renameBtn.addEventListener("click", () => {
      const name = prompt("Enter new chat name:", chat.title || "New Chat");

      if (name === null) return;

      const clean = name.trim();

      if (!clean) {
        alert("Chat name cannot be empty.");
        return;
      }

      chat.title = clean.slice(0, 60);
      saveChats();
      renderHistory();
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "history-action";
    deleteBtn.textContent = "×";

    deleteBtn.addEventListener("click", () => {
      if (!confirm(`Delete "${chat.title || "New Chat"}"?`)) return;

      const wasActive = currentChat === chat;

      chats.splice(index, 1);

      if (wasActive) {
        currentChat = null;
        activeChat = [];
        showWelcome();
      }

      saveChats();
      renderHistory();
    });

    row.append(openBtn, renameBtn, deleteBtn);
    historyBox.appendChild(row);
  });
}

if (historySearch) {
  historySearch.addEventListener("input", renderHistory);
}

function stopSpeech() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }

  currentUtterance = null;
}

function loadChat(index) {
  const chat = chats[index];
  if (!chat) return;

  if (controller) controller.abort();

  stopSpeech();
  stopListening();

  controller = null;
  currentChat = chat;
  activeChat = chat.messages || [];

  messages.replaceChildren();

  if (!activeChat.length) {
    showWelcome();
  } else {
    activeChat.forEach(message => {
      addMessage(
        message.content,
        message.role === "user" ? "user" : "ai"
      );
    });
  }

  if (sidebar) sidebar.classList.remove("active");
}

function newChat() {
  if (controller) controller.abort();

  stopSpeech();
  stopListening();

  controller = null;
  currentChat = null;
  activeChat = [];

  selectedFiles = [];
  renderFilePreview();

  showWelcome();

  if (input) input.value = "";

  if (sidebar) sidebar.classList.remove("active");
}

if ($("newChatBtn")) {
  $("newChatBtn").addEventListener("click", newChat);
}

// Sidebar
if ($("menuBtn")) {
  $("menuBtn").addEventListener("click", () => {
    sidebar.classList.add("active");
  });
}

if ($("closeSidebarBtn")) {
  $("closeSidebarBtn").addEventListener("click", () => {
    sidebar.classList.remove("active");
  });
}

// Settings
if ($("settingsBtn")) {
  $("settingsBtn").addEventListener("click", () => {
    if ($("apiKeyInput")) {
      $("apiKeyInput").value = "";
      $("apiKeyInput").placeholder = "Stored securely on backend";
      $("apiKeyInput").disabled = true;
    }

    if ($("modelInput")) {
      $("modelInput").value = "Nemotron 3.5 Super VL";
      $("modelInput").readOnly = true;
    }

    if (modal) modal.classList.add("show");
    if (sidebar) sidebar.classList.remove("active");
  });
}

if ($("closeSettingsBtn")) {
  $("closeSettingsBtn").addEventListener("click", () => {
    if (modal) modal.classList.remove("show");
  });
}

if (modal) {
  modal.addEventListener("click", event => {
    if (event.target === modal) {
      modal.classList.remove("show");
    }
  });
}

if ($("saveSettingsBtn")) {
  $("saveSettingsBtn").addEventListener("click", () => {
    if (modal) modal.classList.remove("show");
    alert("Your settings are managed by Noble AI!");
  });
}

localStorage.removeItem("noble_api_key");
localStorage.removeItem("noble_ai_api_key_v1");

// Suggestions
document.querySelectorAll(".suggestion").forEach(button => {
  button.addEventListener("click", () => {
    input.value = button.dataset.prompt || "";
    input.focus();
  });
});

// Help
if ($("helpBtn")) {
  $("helpBtn").addEventListener("click", () => {
    alert("Noble AI — Helping You, Roasting You. 🔥");
  });
}

if ($("upgradeBtn")) {
  $("upgradeBtn").addEventListener("click", () => {
    alert("Noble AI Pro features are coming soon!");
  });
}

if ($("moreBtn")) {
  $("moreBtn").addEventListener("click", () => {
    alert("More Noble AI features coming soon!");
  });
}

// FILE ATTACHMENTS
function setupAttachments() {
  const picker = $("fileInput");
  const attachBtn = $("attachBtn");

  if (!picker || !attachBtn) {
    console.warn("Attachment controls are not available yet.");
    return;
  }

  picker.addEventListener("change", () => {
    const files = Array.from(picker.files || []);

    for (const file of files) {
      const allowed = [
        "image/jpeg",
        "image/png",
        "image/webp",
        "application/pdf",
        "text/plain"
      ];

      if (!allowed.includes(file.type)) {
        alert(`${file.name}: Unsupported file type.`);
        continue;
      }

      if (file.size > 8 * 1024 * 1024) {
        alert(`${file.name}: File must be 8 MB or smaller.`);
        continue;
      }

      if (selectedFiles.length >= 5) {
        alert("Maximum 5 files per message.");
        break;
      }

      if (!selectedFiles.some(item =>
        item.name === file.name &&
        item.size === file.size
      )) {
        selectedFiles.push(file);
      }
    }

    picker.value = "";
    renderFilePreview();
  });

  attachBtn.addEventListener("click", () => picker.click());
}

function renderFilePreview() {
  let preview = $("filePreview");

  if (!preview) {
    preview = document.createElement("div");
    preview.id = "filePreview";

    const composer = document.querySelector(".composer");

    if (composer) {
      composer.prepend(preview);
    } else {
      return;
    }
  }

  preview.replaceChildren();

  selectedFiles.forEach((file, index) => {
    const item = document.createElement("div");
    item.className = "attachment-item";

    const name = document.createElement("span");
    name.textContent = file.name;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Remove " + file.name);

    remove.addEventListener("click", () => {
      selectedFiles.splice(index, 1);
      renderFilePreview();
    });

    item.append(name, remove);
    preview.appendChild(item);
  });
}

// VOICE INPUT
function setupVoice() {
  const micBtn = $("micBtn");

  if (!micBtn) {
    console.warn("Microphone button is not available yet.");
    return;
  }

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    micBtn.disabled = true;
    micBtn.title = "Speech recognition is not supported in this browser.";
    return;
  }

  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.lang = "en-IN";

  recognition.onstart = () => {
    isListening = true;
    micBtn.classList.add("recording");
    micBtn.textContent = "⏹";
    micBtn.title = "Stop listening";
  };

  recognition.onresult = event => {
    let finalText = "";
    let interimText = "";

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;

      if (event.results[i].isFinal) {
        finalText += transcript;
      } else {
        interimText += transcript;
      }
    }

    if (finalText && input) {
      input.value = (input.value + " " + finalText).trim();
    }

    micBtn.title = interimText || "Listening...";
  };

  recognition.onerror = event => {
    console.error("Voice recognition:", event.error);

    if (event.error === "not-allowed") {
      alert("Microphone permission denied. Please allow microphone access.");
    }
  };

  recognition.onend = () => {
    isListening = false;
    micBtn.classList.remove("recording");
    micBtn.textContent = "🎙";
    micBtn.title = "Start voice input";
  };

  micBtn.addEventListener("click", () => {
    if (isListening) {
      stopListening();
      return;
    }

    try {
      recognition.start();
    } catch (error) {
      console.error(error);
    }
  });
}

function stopListening() {
  if (recognition && isListening) {
    recognition.stop();
  }
}

// VOICE OUTPUT
function speakReply(text) {
  if (!speechEnabled || !("speechSynthesis" in window)) return;

  stopSpeech();

  const utterance = new SpeechSynthesisUtterance(text);

  utterance.lang = /[\u0900-\u097F]/.test(text)
    ? "hi-IN"
    : "en-IN";

  utterance.rate = 1;
  utterance.pitch = 1;

  currentUtterance = utterance;
  window.speechSynthesis.speak(utterance);
}

function setupVoiceOutput() {
  const voiceBtn = $("voiceToggleBtn");

  if (!voiceBtn) return;

  voiceBtn.addEventListener("click", () => {
    speechEnabled = !speechEnabled;

    if (!speechEnabled) stopSpeech();

    voiceBtn.textContent = speechEnabled ? "🔊" : "🔇";
    voiceBtn.title = speechEnabled
      ? "Voice replies enabled"
      : "Voice replies disabled";
  });
}

// SEND MESSAGE
async function sendMessage() {
  const text = input.value.trim();

  if ((!text && selectedFiles.length === 0) || controller) return;

  stopListening();
  stopSpeech();

  const filesToSend = [...selectedFiles];

  input.value = "";
  selectedFiles = [];
  renderFilePreview();

  const displayText = text ||
    filesToSend.map(file => file.name).join(", ");

  addMessage(
    displayText +
    (filesToSend.length
      ? "\n📎 " + filesToSend.map(file => file.name).join(", ")
      : ""),
    "user"
  );

  activeChat.push({
    role: "user",
    content: displayText
  });

  if (!currentChat) {
    currentChat = {
      title: (text || "File attachment").slice(0, 35),
      messages: activeChat
    };

    chats.push(currentChat);
  }

  saveChats();
  renderHistory();

  const loading = addMessage("Noble AI is thinking...", "ai");

  const requestController = new AbortController();
  controller = requestController;

  const sendBtn = $("sendBtn");

  if (sendBtn) sendBtn.disabled = true;

  try {
    const formData = new FormData();

    formData.append("messages", JSON.stringify(activeChat));

    filesToSend.forEach(file => {
      formData.append("files", file);
    });

    const response = await fetch(`${BACKEND_URL}/chat`, {
      method: "POST",
      body: formData,
      signal: requestController.signal
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "AI request failed.");
    }

    const reply = data.reply || "No response received.";

    loading.textContent = reply;

    activeChat.push({
      role: "assistant",
      content: reply
    });

    saveChats();
    renderHistory();

    speakReply(reply);

  } catch (error) {
    loading.textContent =
      error.name === "AbortError"
        ? "Generation stopped."
        : "Error: " + error.message;

  } finally {
    if (controller === requestController) {
      controller = null;
      if (sendBtn) sendBtn.disabled = false;
    }
  }
}

if ($("sendBtn")) {
  $("sendBtn").addEventListener("click", sendMessage);
}

if (input) {
  input.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });
}

if ($("stopBtn")) {
  $("stopBtn").addEventListener("click", () => {
    if (controller) controller.abort();
    stopSpeech();
    stopListening();
  });
}

// Initial setup
setupAttachments();
setupVoice();
setupVoiceOutput();

renderFilePreview();
renderHistory();
    
