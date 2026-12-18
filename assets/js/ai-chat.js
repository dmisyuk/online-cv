const CHAT_URL = "https://resume-chat-bot-2h6s.onrender.com/chat";
const MAX_HISTORY = 8;
const WAKE_DELAY_MS = 3000;

const input = document.getElementById("chat-input");
const button = document.getElementById("chat-send");
const messages = document.getElementById("chat-messages");
const toggleButton = document.getElementById("chat-toggle");
const chatPanel = document.getElementById("chat-panel");
const closeButton = document.getElementById("close-chat");
const starters = document.getElementById("chat-starters");

const history = [];
let sending = false;

function setOpen(open) {
  chatPanel.classList.toggle("open", open);
  chatPanel.setAttribute("aria-hidden", open ? "false" : "true");
  toggleButton.setAttribute("aria-expanded", open ? "true" : "false");
  toggleButton.setAttribute("aria-label", open ? "Close chat about David" : "Open chat about David");
  if (open) {
    input.focus();
  }
}

toggleButton.addEventListener("click", () => {
  setOpen(!chatPanel.classList.contains("open"));
});

closeButton.addEventListener("click", () => {
  setOpen(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && chatPanel.classList.contains("open")) {
    setOpen(false);
  }
});

function setBusy(busy) {
  sending = busy;
  button.disabled = busy;
  chatPanel.setAttribute("aria-busy", busy ? "true" : "false");
  starters.querySelectorAll(".starter-chip").forEach((chip) => {
    chip.disabled = busy;
  });
}

function scrollMessages() {
  messages.scrollTop = messages.scrollHeight;
}

function appendUserMessage(text) {
  const wrap = document.createElement("div");
  wrap.className = "chat-message user";
  const content = document.createElement("div");
  content.className = "message-content";
  content.textContent = text;
  wrap.appendChild(content);
  messages.appendChild(wrap);
  scrollMessages();
}

function createTypingIndicator() {
  const row = document.createElement("div");
  row.className = "typing-row";

  const indicator = document.createElement("div");
  indicator.className = "typing-indicator";
  indicator.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 3; i += 1) {
    indicator.appendChild(document.createElement("span"));
  }

  const status = document.createElement("span");
  status.className = "sr-only";
  status.textContent = "Assistant is typing";

  row.appendChild(indicator);
  row.appendChild(status);
  return row;
}

function createPendingMessage() {
  const wrap = document.createElement("div");
  wrap.className = "chat-message ai pending";
  const content = document.createElement("div");
  content.className = "message-content";
  content.appendChild(createTypingIndicator());
  wrap.appendChild(content);
  messages.appendChild(wrap);
  scrollMessages();
  return content;
}

function safeUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "http:" || parsed.protocol === "https:" || parsed.protocol === "mailto:") {
      return parsed.href;
    }
  } catch (error) {
    return null;
  }
  return null;
}

function appendInline(parent, text) {
  const pattern = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let match = pattern.exec(text);

  while (match) {
    if (match.index > last) {
      parent.appendChild(document.createTextNode(text.slice(last, match.index)));
    }

    if (match[1]) {
      const strong = document.createElement("strong");
      strong.textContent = match[1];
      parent.appendChild(strong);
    } else {
      const href = safeUrl(match[3]);
      if (href) {
        const link = document.createElement("a");
        link.href = href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = match[2];
        parent.appendChild(link);
      } else {
        parent.appendChild(document.createTextNode(match[2]));
      }
    }

    last = match.index + match[0].length;
    match = pattern.exec(text);
  }

  if (last < text.length) {
    parent.appendChild(document.createTextNode(text.slice(last)));
  }
}

function renderMarkdown(text) {
  const fragment = document.createDocumentFragment();
  const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
  let list = null;
  let listType = null;

  function closeList() {
    if (list) {
      fragment.appendChild(list);
      list = null;
      listType = null;
    }
  }

  lines.forEach((line) => {
    const unordered = line.match(/^\s*[-*]\s+(.*)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.*)$/);

    if (unordered || ordered) {
      const type = unordered ? "ul" : "ol";
      const itemText = (unordered || ordered)[1];
      if (!list || listType !== type) {
        closeList();
        list = document.createElement(type);
        listType = type;
      }
      const item = document.createElement("li");
      appendInline(item, itemText);
      list.appendChild(item);
      return;
    }

    closeList();

    if (line.trim() === "") {
      const spacer = document.createElement("div");
      spacer.className = "md-spacer";
      fragment.appendChild(spacer);
      return;
    }

    const paragraph = document.createElement("p");
    appendInline(paragraph, line);
    fragment.appendChild(paragraph);
  });

  closeList();
  return fragment;
}

function showReply(container, text) {
  container.replaceChildren(renderMarkdown(text));
  scrollMessages();
}

function showFallback(container, text) {
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  container.replaceChildren(paragraph);
  scrollMessages();
}

function parseStreamPayload(payload, currentText) {
  const trimmed = payload.trim();
  if (!trimmed || trimmed === "[DONE]") {
    return null;
  }

  try {
    const json = JSON.parse(trimmed);
    if (typeof json.reply === "string") {
      if (!currentText || json.reply.startsWith(currentText)) {
        return { mode: "replace", text: json.reply };
      }
      return { mode: "append", text: json.reply };
    }

    const choice = json.choices && json.choices[0];
    const token = json.token || json.delta || json.content || json.text ||
      (choice && choice.delta && choice.delta.content) ||
      (choice && choice.text) ||
      "";

    if (typeof token === "string" && token) {
      return { mode: "append", text: token };
    }
    return null;
  } catch (error) {
    return { mode: "append", text: trimmed };
  }
}

function consumeStreamEvent(rawEvent, state, onText) {
  const data = rawEvent
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).replace(/^ /, ""))
    .join("\n");

  if (!data) {
    return;
  }

  const parsed = parseStreamPayload(data, state.text);
  if (!parsed) {
    return;
  }

  state.text = parsed.mode === "replace" ? parsed.text : state.text + parsed.text;
  if (state.text) {
    onText(state.text);
  }
}

async function readEventStream(response, onText) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const state = { text: "" };

  while (true) {
    const { value, done } = await reader.read();
    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
    let splitAt = buffer.indexOf("\n\n");
    while (splitAt !== -1) {
      consumeStreamEvent(buffer.slice(0, splitAt), state, onText);
      buffer = buffer.slice(splitAt + 2);
      splitAt = buffer.indexOf("\n\n");
    }
  }

  buffer += decoder.decode();
  if (buffer.trim()) {
    if (buffer.includes("data:")) {
      consumeStreamEvent(buffer, state, onText);
    } else {
      const parsed = parseStreamPayload(buffer, state.text);
      if (parsed) {
        state.text = parsed.mode === "replace" ? parsed.text : state.text + parsed.text;
        if (state.text) {
          onText(state.text);
        }
      }
    }
  }

  return state.text;
}

async function requestReply(message, priorHistory, onText) {
  const response = await fetch(CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "text/event-stream, application/json"
    },
    body: JSON.stringify({
      message: message,
      history: priorHistory
    })
  });

  if (!response.ok) {
    throw new Error("Request failed");
  }

  const contentType = response.headers.get("content-type") || "";
  if (contentType.indexOf("text/event-stream") !== -1 && response.body) {
    return readEventStream(response, onText);
  }

  const data = await response.json();
  if (!data || typeof data.reply !== "string") {
    throw new Error("Missing reply");
  }
  return data.reply;
}

async function sendMessage(preset) {
  const message = (typeof preset === "string" ? preset : input.value).trim();
  if (!message || sending) {
    return;
  }

  setBusy(true);
  appendUserMessage(message);
  input.value = "";
  if (starters) {
    starters.hidden = true;
  }

  const priorHistory = history.slice(-MAX_HISTORY);
  history.push({ role: "user", content: message });

  const pending = createPendingMessage();
  let woke = false;
  const wakeTimer = window.setTimeout(() => {
    woke = true;
    const note = document.createElement("p");
    note.className = "wake-note";
    note.textContent = "Waking up assistant…";
    pending.appendChild(note);
    scrollMessages();
  }, WAKE_DELAY_MS);

  try {
    const reply = await requestReply(message, priorHistory, (partial) => {
      window.clearTimeout(wakeTimer);
      showReply(pending, partial);
    });

    window.clearTimeout(wakeTimer);
    const text = (reply || "").trim();
    if (!text) {
      throw new Error("Empty reply");
    }

    showReply(pending, text);
    pending.parentElement.classList.remove("pending");
    history.push({ role: "assistant", content: text });
    if (history.length > MAX_HISTORY) {
      history.splice(0, history.length - MAX_HISTORY);
    }
  } catch (error) {
    window.clearTimeout(wakeTimer);
    console.error(error);
    const friendly = woke
      ? "The assistant is still waking up. Please try again in a moment."
      : "The assistant is unavailable right now. Please try again in a moment.";
    showFallback(pending, friendly);
    if (pending.parentElement) {
      pending.parentElement.classList.remove("pending");
    }
  } finally {
    setBusy(false);
    input.focus();
  }
}

button.addEventListener("click", () => {
  sendMessage();
});

input.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    sendMessage();
  }
});

starters.querySelectorAll(".starter-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    sendMessage(chip.getAttribute("data-prompt") || chip.textContent);
  });
});
