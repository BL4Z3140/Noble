// =====================================
// NOBLE AI - UPGRADED JAVASCRIPT
// =====================================

const $ = (id) => document.getElementById(id);

const STORAGE = {
  chats: "noble_ai_chats_v1",
  active: "noble_ai_active_v1",
  key: "noble_ai_api_key_v1",
  model: "noble_ai_model_v1",
  prompt: "noble_ai_prompt_v1",
  temp: "noble_ai_temp_v1"
};

const DEFAULT_MODEL = "openrouter/free";

const DEFAULT_PROMPT =
  "You are Noble AI, a helpful, friendly and intelligent AI assistant. Reply clearly and naturally.";

let chats = [];

try {
  chats = JSON.parse(localStorage.getItem(STORAGE.chats) || "[]");
  if (!Array.isArray(chats)) chats = [];
} catch {
  chats = [];
}

let activeChat = localStorage.getItem(STORAGE.active);
let controller = null;
let isGenerating = false;

// =====================================
// STORAGE
// =====================================

function saveChats() {
  localStorage.setItem(STORAGE.chats, JSON.stringify(chats));
  localStorage.setItem(STORAGE.active, activeChat || "");
}

function getActiveChat() {
  return chats.find(chat => chat.id === activeChat);
}

function createChat() {
  const chat = {
    id: Date.now().toString() + Math.random().toString(16).slice(2),
    title: "New Chat",
    messages: []
  };

  chats.unshift(chat);
  activeChat = chat.id;

  saveChats();
  render();

  $("userInput").focus();
}

// =====================================
// RENDER MESSAGES
// =====================================

function render() {
  const messages = $("messages");
  const welcome = $("welcome");
  const chat = getActiveChat();

  messages.replaceChildren();

  if (!chat || chat.messages.length === 0) {
    if (welcome) messages.appendChild(welcome);
  } else {
    chat.messages.forEach(message => {
      const bubble = document.createElement("div");

      bubble.textContent = message.content;

      bubble.style.cssText = `
        max-width: 85%;
        width: fit-content;
        padding: 13px 16px;
        border-radius: 14px;
        line-height: 1.6;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        margin-bottom: 12px;
        animation: messageAppear 0.25s ease;
        ${message.role === "user"
          ? "background:#6541b5;color:white;margin-left:auto;"
          : "background:#20202d;color:#f4f4f8;margin-right:auto;"}
      `;

      messages.appendChild(bubble);
    });
  }

  renderChatList();

  messages.scrollTop = messages.scrollHeight;
}

// =====================================
// CHAT HISTORY
// =====================================

function renderChatList() {
  const list = $("chatList");
  list.replaceChildren();

  chats.forEach(chat => {
    const button = document.createElement("button");

    button.textContent = chat.title;
    button.title = chat.title;

    if (chat.id === activeChat) {
      button.style.background = "#29243a";
      button.style.color = "white";
    }

    button.addEventListener("click", () => {
      if (isGenerating) {
        controller?.abort();
      }

      activeChat = chat.id;
      saveChats();
      render();
      closeSidebar();
    });

    list.appendChild(button);
  });
}

// =====================================
// ADD MESSAGE
// =====================================

function addMessage(chatId, role, content) {
  const chat = chats.find(item => item.id === chatId);

  if (!chat) return;

  chat.messages.push({
    role,
    content
  });

  if (chat.messages.length === 1 && role === "user") {
    chat.title = content.slice(0, 30);
  }

  saveChats();

  if (chatId === activeChat) {
    render();
  }
}

// =====================================
// SEND MESSAGE
// =====================================

async function sendMessage(text) {
  const message = text.trim();

  if (!message || isGenerating) return;

  const apiKey = localStorage.getItem(STORAGE.key);

  if (!apiKey) {
    alert("Please add your OpenRouter API key in Settings first.");
    $("settingsBtn").click();
    return;
  }

  if (!getActiveChat()) {
    createChat();
  }

  const chatId = activeChat;

  addMessage(chatId, "user", message);

  $("userInput").value = "";

  const chat = chats.find(item => item.id === chatId);

  const systemPrompt =
    localStorage.getItem(STORAGE.prompt) || DEFAULT_PROMPT;

  const model =
    localStorage.getItem(STORAGE.model) || DEFAULT_MODEL;

  const temperature = Number(
    localStorage.getItem(STORAGE.temp) || "0.7"
  );

  isGenerating = true;

  $("sendBtn").disabled = true;
  $("stopBtn").hidden = false;

  controller = new AbortController();

  const loading = document.createElement("div");

  loading.textContent = "Noble AI is thinking...";

  loading.style.cssText = `
    color:#a78bfa;
    padding:12px;
    animation:fadeIn 0.3s ease;
  `;

  $("messages").appendChild(loading);

  try {
    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",

        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          model: model,

          messages: [
            {
              role: "system",
              content: systemPrompt
            },

            ...chat.messages.map(item => ({
              role: item.role,
              content: item.content
            }))
          ],

          temperature: Math.max(
            0,
            Math.min(2, temperature)
          )
        }),

        signal: controller.signal
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error?.message || `API Error: ${response.status}`
      );
    }

    const reply = data.choices?.[0]?.message?.content;

    if (!reply) {
      throw new Error("AI returned an empty response.");
    }

    addMessage(chatId, "assistant", reply);

  } catch (error) {

    if (error.name === "AbortError") {
      addMessage(chatId, "assistant", "Generation stopped.");
    } else {
      addMessage(
        chatId,
        "assistant",
        "Something went wrong: " + error.message
      );
    }

  } finally {

    loading.remove();

    isGenerating = false;
    controller = null;

    $("sendBtn").disabled = false;
    $("stopBtn").hidden = true;

  }
}

// =====================================
// CHAT FORM
// =====================================

$("chatForm").addEventListener("submit", event => {
  event.preventDefault();

  sendMessage($("userInput").value);
});

// Enter to send
// Shift + Enter for a new line

$("userInput").addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    $("chatForm").requestSubmit();
  }
});

// =====================================
// NEW CHAT
// =====================================

$("newChatBtn").addEventListener("click", () => {
  if (isGenerating) {
    controller?.abort();
  }

  createChat();
  closeSidebar();
});

// =====================================
// STOP GENERATION
// =====================================

$("stopBtn").addEventListener("click", () => {
  if (controller) {
    controller.abort();
  }
});

// =====================================
// SIDEBAR OPEN / CLOSE
// =====================================

function openSidebar() {
  $("sidebar").classList.add("active");
}

function closeSidebar() {
  $("sidebar").classList.remove("active");
}

$("menuBtn").addEventListener("click", () => {
  $("sidebar").classList.toggle("active");
});

$("closeSidebarBtn").addEventListener("click", () => {
  closeSidebar();
});

// =====================================
// SETTINGS
// =====================================

$("settingsBtn").addEventListener("click", () => {

  $("apiKey").value =
    localStorage.getItem(STORAGE.key) || "";

  $("modelSelect").value =
    localStorage.getItem(STORAGE.model) || DEFAULT_MODEL;

  $("systemPrompt").value =
    localStorage.getItem(STORAGE.prompt) || DEFAULT_PROMPT;

  $("temperature").value =
    localStorage.getItem(STORAGE.temp) || "0.7";

  $("settingsModal").hidden = false;

  closeSidebar();
});

$("closeSettingsBtn").addEventListener("click", () => {
  $("settingsModal").hidden = true;
});

$("saveSettingsBtn").addEventListener("click", () => {

  const apiKey = $("apiKey").value.trim();

  const model = $("modelSelect").value.trim();
  const prompt = $("systemPrompt").value.trim();

  const temperature = Number($("temperature").value);

  if (!Number.isFinite(temperature) ||
      temperature < 0 ||
      temperature > 2) {
    alert("Creativity must be between 0 and 2.");
    return;
  }

  localStorage.setItem(STORAGE.key, apiKey);

  localStorage.setItem(
    STORAGE.model,
    model || DEFAULT_MODEL
  );

  localStorage.setItem(
    STORAGE.prompt,
    prompt || DEFAULT_PROMPT
  );

  localStorage.setItem(
    STORAGE.temp,
    String(temperature)
  );

  $("settingsModal").hidden = true;

  alert("Noble AI settings saved successfully!");
});

// Close settings when clicking outside the box

$("settingsModal").addEventListener("click", event => {
  if (event.target === $("settingsModal")) {
    $("settingsModal").hidden = true;
  }
});

// =====================================
// SUGGESTIONS
// =====================================

document.querySelectorAll(".suggestion").forEach(button => {

  button.addEventListener("click", () => {

    $("userInput").value = button.textContent.trim();

    $("userInput").focus();

  });

});

// =====================================
// INITIALIZE NOBLE AI
// =====================================

if (chats.length === 0) {

  createChat();

} else {

  if (!chats.some(chat => chat.id === activeChat)) {
    activeChat = chats[0].id;
  }

  render();

}

console.log("Noble AI initialized successfully!");
        
