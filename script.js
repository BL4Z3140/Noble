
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
let speechQueue = false;

const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

/* ---------------------------
   CHAT STORAGE
--------------------------- */

function saveChats() {
  try {
    localStorage.setItem("noble_chats", JSON.stringify(chats));
  } catch (error) {
    console.error("Chat save error:", error);
  }
}

function loadChats() {
  try {
    chats = JSON.parse(localStorage.getItem("noble_chats") || "[]");
    if (!Array.isArray(chats)) chats = [];
  } catch {
    chats = [];
  }

  renderHistory();
}

function renderHistory() {
  const box = $("chatHistory");
  box.replaceChildren();

  if (!chats.length) {
    box.innerHTML = '<div class="history-empty">No conversations yet</div>';
    return;
  }

  chats.forEach((chat) => {
    const row = document.createElement("div");
    row.className = "history-row";

    const item = document.createElement("button");
    item.className = "history-item";
    item.textContent = chat.title || "New Chat";
    item.onclick = () => loadChat(chat.id);

    const remove = document.createElement("button");
    remove.className = "history-action";
    remove.textContent = "×";
    remove.title = "Delete chat";

    remove.onclick = () => {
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
    const existing = chats.find((c) => c.id === currentChat);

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
  input.value = "";

  messagesBox.replaceChildren(welcome);
  renderHistory();
}

/* ---------------------------
   MESSAGE DISPLAY
--------------------------- */

function addMessage(text, role, save = true) {
  if (welcome.parentNode) {
    welcome.remove();
  }

  const message = document.createElement("div");
  message.className = `message ${role}`;
  message.textContent = text;

  messagesBox.appendChild(message);
  messagesBox.scrollTop = messagesBox.scrollHeight;

  if (save) {
    const chat = ensureChat();

    activeChat.push({
      role: role === "ai" ? "assistant" : "user",
      content: text
    });

    if (role === "user" && chat.title === "New Chat") {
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
  fileInput.click();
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

fileInput.addEventListener("change", () => {
  addFiles(Array.from(fileInput.files || []));
  fileInput.value = "";
});

/* ---------------------------
   SEND MESSAGE
--------------------------- */

async function sendMessage(textOverride = null) {
  const text = (
    textOverride !== null
      ? textOverride
      : input.value
  ).trim();

  if ((!text && selectedFiles.length === 0) || isGenerating) {
    return;
  }

  const chat = ensureChat();

  const outgoingFiles = [...selectedFiles];
  selectedFiles = [];
  renderFilePreview();

  if (textOverride === null) {
    input.value = "";
  }

  addMessage(
    text || "Please analyze my attached file.",
    "user"
  );

  $("sendBtn").hidden = true;
  $("stopBtn").hidden = false;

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
      throw new Error(data.error || "Request failed.");
    }

    const reply =
      typeof data.reply === "string"
        ? data.reply
        : "I couldn't generate a response.";

    addMessage(reply, "ai");

    setAvatarExpression(getExpression(reply));

    if (voiceActive) {
      speakReply(reply);
    } else {
      setVoiceCaption("I'm listening. Talk to me.");
      setAvatarExpression("idle");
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

    $("sendBtn").hidden = false;
    $("stopBtn").hidden = true;

    if (voiceActive && !isSpeaking) {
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

  $("sendBtn").hidden = false;
  $("stopBtn").hidden = true;

  stopSpeaking();

  if (voiceActive) {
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

  $("voiceOverlay").classList.add("active");
  $("voiceOverlay").setAttribute("aria-hidden", "false");

  $("muteBtn").classList.remove("muted");
  $("muteBtn").querySelector("span").textContent = "🎙";
  $("muteBtn").querySelector("small").textContent = "Mute";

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

  $("voiceOverlay").classList.remove("active");
  $("voiceOverlay").setAttribute("aria-hidden", "true");

  setAvatarExpression("idle");
}

function toggleMute() {
  if (!voiceActive) return;

  isMuted = !isMuted;

  const button = $("muteBtn");

  button.classList.toggle("muted", isMuted);
  button.querySelector("span").textContent =
    isMuted ? "🔇" : "🎙";

  button.querySelector("small").textContent =
    isMuted ? "Unmute" : "Mute";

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

    if (voiceActive && !isMuted && !isSpeaking && !isGenerating) {
      restartRecognition();
    }
  };
}

function startRecognition() {
  if (!recognition || !voiceActive || isMuted || isListening) {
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
  if (!voiceActive || isMuted || isSpeaking || isGenerating) {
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
   VOICE OUTPUT
--------------------------- */

function speakReply(text) {
  if (!("speechSynthesis" in window) || !voiceActive || isMuted) {
    return;
  }

  stopRecognition();

  speechQueue = true;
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

  utterance.onend = () => {
    finishSpeaking();
  };

  utterance.onerror = (event) => {
    console.error("Speech error:", event.error);
    finishSpeaking();
  };

  speechSynthesis.speak(utterance);
}

function finishSpeaking() {
  isSpeaking = false;
  speechQueue = false;

  if (!voiceActive) return;

  setVoiceStatus(isMuted ? "Muted" : "Listening");
  setVoiceCaption("I'm listening. Talk to me.");
  setAvatarExpression(isMuted ? "idle" : "listening");

  restartRecognition();
}

function stopSpeaking() {
  if ("speechSynthesis" in window) {
    speechSynthesis.cancel();
  }

  isSpeaking = false;
  speechQueue = false;
}

/* ---------------------------
   AVATAR EXPRESSIONS
--------------------------- */

function setAvatarExpression(expression) {
  const avatar = $("nobleAvatar");

  avatar.classList.remove(
    "idle",
    "speaking",
    "listening",
    "happy",
    "thinking",
    "sad"
  );

  avatar.classList.add(expression);
}

function getExpression(text) {
  const lower = text.toLowerCase();

  if (
    lower.includes("sorry") ||
    lower.includes("unfortunately")
  ) {
    return "sad";
  }

  if (
    lower.includes("great") ||
    lower.includes("awesome") ||
    lower.includes("congratulations")
  ) {
    return "happy";
  }

  return "idle";
}

function setVoiceCaption(text) {
  $("voiceCaption").textContent = text;
}

function setVoiceStatus(text) {
  $("voiceStatus").textContent = text;
}

/* ---------------------------
   SIDEBAR
--------------------------- */

function openSidebar() {
  sidebar.classList.add("active");
}

function closeSidebar() {
  sidebar.classList.remove("active");
}

$("menuBtn").addEventListener("click", openSidebar);
$("closeSidebarBtn").addEventListener("click", closeSidebar);

$("newChatBtn").addEventListener("click", () => {
  newChat();
  closeSidebar();
});

/* ---------------------------
   SETTINGS
--------------------------- */

$("settingsBtn").addEventListener("click", () => {
  $("settingsModal").classList.add("show");
  closeSidebar();
});

$("closeSettingsBtn").addEventListener("click", () => {
  $("settingsModal").classList.remove("show");
});

$("saveSettingsBtn").addEventListener("click", () => {
  localStorage.setItem(
    "noble_model",
    $("modelInput").value.trim()
  );

  $("settingsModal").classList.remove("show");
});

/* ---------------------------
   SEARCH HISTORY
--------------------------- */

$("historySearch").addEventListener("input", (event) => {
  const query = event.target.value.toLowerCase();

  document.querySelectorAll(".history-row").forEach((row) => {
    const title = row.querySelector(".history-item")
      .textContent.toLowerCase();

    row.style.display = title.includes(query) ? "flex" : "none";
  });
});

/* ---------------------------
   SUGGESTIONS
--------------------------- */

document.querySelectorAll(".suggestion").forEach((button) => {
  button.addEventListener("click", () => {
    input.value = button.dataset.prompt || button.textContent;
    sendMessage();
  });
});

/* ---------------------------
   BUTTON CONNECTIONS
--------------------------- */

$("sendBtn").addEventListener("click", () => {
  sendMessage();
});

$("stopBtn").addEventListener("click", stopGeneration);

$("attachBtn").addEventListener("click", openFilePicker);
$("voiceAttachBtn").addEventListener("click", openFilePicker);

$("voiceMainBtn").addEventListener("click", startVoiceMode);
$("voiceCloseBtn").addEventListener("click", stopVoiceMode);
$("voiceEndBtn").addEventListener("click", stopVoiceMode);
$("muteBtn").addEventListener("click", toggleMute);

input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

$("moreBtn").addEventListener("click", () => {
  openSidebar();
});

$("helpBtn").addEventListener("click", () => {
  alert("Welcome to Noble AI!");
});

/* ---------------------------
   INITIALIZATION
--------------------------- */

function initialize() {
  loadChats();

  const savedModel = localStorage.getItem("noble_model");

  if (savedModel) {
    $("modelInput").value = savedModel;
  }

  if ("speechSynthesis" in window) {
    speechSynthesis.getVoices();
  }
}

initialize();
    
