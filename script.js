
// NOBLE AI - Main JavaScript

const $ = (id) => document.getElementById(id);

const STORAGE = {
  chats: "noble_ai_chats_v1",
  active: "noble_ai_active_v1",
  key: "noble_ai_api_key_v1",
  model: "noble_ai_model_v1",
  prompt: "noble_ai_prompt_v1",
  temp: "noble_ai_temp_v1"
};

let chats = JSON.parse(localStorage.getItem(STORAGE.chats) || "[]");
let activeChat = localStorage.getItem(STORAGE.active);
let controller = null;
let isGenerating = false;

const DEFAULT_MODEL = "openrouter/free";
const DEFAULT_PROMPT = "You are Noble AI, a helpful, friendly and intelligent AI assistant. Reply clearly and naturally.";

function saveChats() {
  localStorage.setItem(STORAGE.chats, JSON.stringify(chats));
  localStorage.setItem(STORAGE.active, activeChat || "");
}

function createChat() {
  const chat = {
    id: Date.now().toString(),
    title: "New Chat",
    messages: []
  };

  chats.unshift(chat);
  activeChat = chat.id;
  saveChats();
  render();
}

function getActiveChat() {
  return chats.find(chat => chat.id === activeChat);
}

function render() {
  const chat = getActiveChat();
  const messages = $("messages");
  const welcome = $("welcome");

  messages.innerHTML = "";

  if (!chat || chat.messages.length === 0) {
    if (welcome) {
      messages.appendChild(welcome);
    }
  } else {
    chat.messages.forEach(message => {
      const bubble = document.createElement("div");

      bubble.style.cssText = `
        max-width: 85%;
        width: fit-content;
        padding: 13px 16px;
        border-radius: 14px;
        line-height: 1.6;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        margin-bottom: 12px;
        ${message.role === "user"
          ? "background:#6541b5; color:white; margin-left:auto;"
          : "background:#20202d; color:#f4f4f8; margin-right:auto;"}
      `;

      bubble.textContent = message.content;
      messages.appendChild(bubble);
    });
  }

  renderChatList();
  messages.scrollTop = messages.scrollHeight;
}

function renderChatList() {
  const list = $("chatList");
  list.innerHTML = "";

  chats.forEach(chat => {
    const button = document.createElement("button");
    button.textContent = chat.title;
    button.style.background =
      chat.id === activeChat ? "#29243a" : "transparent";

    button.addEventListener("click", () => {
      activeChat = chat.id;
      saveChats();
      render();
    });

    list.appendChild(button);
  });
}

function addMessage(role, content) {
  const chat = getActiveChat();
  if (!chat) return;

  chat.messages.push({ role, content });

  if (chat.messages.length === 1 && role === "user") {
    chat.title = content.slice(0, 25) || "New Chat";
  }

  saveChats();
  render();
}

async function sendMessage(text) {
  const message = text.trim();

  if (!message || isGenerating) return;

  const apiKey = localStorage.getItem(STORAGE.key);

  if (!apiKey) {
    alert("Please add your OpenRouter API key in Settings first.");
    return;
  }

  if (!getActiveChat()) {
    createChat();
  }

  addMessage("user", message);
  $("userInput").value = "";

  const chat = getActiveChat();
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
          model,
          messages: [
            { role: "system", content: systemPrompt },
            ...chat.messages.map(item => ({
              role: item.role,
              content: item.content
            }))
          ],
          temperature: Math.max(0, Math.min(2, temperature))
        }),
        signal: controller.signal
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error?.message || `API error: ${response.status}`
      );
    }

    const reply = data.choices?.[0]?.message?.content;

    if (!reply) {
      throw new Error("The AI returned an empty response.");
    }

    addMessage("assistant", reply);

  } catch (error) {
    if (error.name === "AbortError") {
      addMessage("assistant", "Generation stopped.");
    } else {
      addMessage("assistant", "Error: " + error.message);
    }
  } finally {
    isGenerating = false;
    controller = null;
    $("sendBtn").disabled = false;
    $("stopBtn").hidden = true;
  }
}

// Send message

$("chatForm").addEventListener("submit", event => {
  event.preventDefault();
  sendMessage($("userInput").value);
});

// Enter to send, Shift + Enter for new line

$("userInput").addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    $("chatForm").requestSubmit();
  }
});

// New chat

$("newChatBtn").addEventListener("click", () => {
  if (isGenerating) {
    controller?.abort();
  }
  createChat();
});

// Stop generation

$("stopBtn").addEventListener("click", () => {
  if (controller) controller.abort();
});

// Settings

$("settingsBtn").addEventListener("click", () => {
  $("apiKey").value = localStorage.getItem(STORAGE.key) || "";
  $("modelSelect").value =
    localStorage.getItem(STORAGE.model) || DEFAULT_MODEL;
  $("systemPrompt").value =
    localStorage.getItem(STORAGE.prompt) || DEFAULT_PROMPT;
  $("temperature").value =
    localStorage.getItem(STORAGE.temp) || "0.7";

  $("settingsModal").hidden = false;
});

$("closeSettingsBtn").addEventListener("click", () => {
  $("settingsModal").hidden = true;
});

$("saveSettingsBtn").addEventListener("click", () => {
  localStorage.setItem(STORAGE.key, $("apiKey").value.trim());
  localStorage.setItem(STORAGE.model,
    $("modelSelect").value.trim() || DEFAULT_MODEL);
  localStorage.setItem(STORAGE.prompt,
    $("systemPrompt").value.trim() || DEFAULT_PROMPT);
  localStorage.setItem(STORAGE.temp,
    $("temperature").value || "0.7");

  $("settingsModal").hidden = true;
  alert("Settings saved successfully!");
});

// Mobile sidebar

$("menuBtn").addEventListener("click", () => {
  $("sidebar").classList.toggle("active");
});

// Suggestion buttons

document.querySelectorAll(".suggestion").forEach(button => {
  button.addEventListener("click", () => {
    $("userInput").value = button.textContent;
    $("userInput").focus();
  });
});

// Start Noble AI

if (chats.length === 0) {
  createChat();
} else {
  if (!chats.some(chat => chat.id === activeChat)) {
    activeChat = chats[0].id;
  }
  render();
}
