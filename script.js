// ========================================
// CYPHER - AI CHATBOT
// Powered by Google Gemini API
// ========================================

const MODEL = "gemini-3.5-flash-lite";
const STORAGE_KEY_API = "cypher_api_key_v1";

const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

function getApiKey() {
    try {
        return (localStorage.getItem(STORAGE_KEY_API) || "").trim();
    } catch (e) {
        return "";
    }
}

function setApiKey(key) {
    try {
        const cleaned = (key || "").trim();
        if (cleaned) {
            localStorage.setItem(STORAGE_KEY_API, cleaned);
        } else {
            localStorage.removeItem(STORAGE_KEY_API);
        }
    } catch (e) {
        // Ignore storage errors
    }
}

// HTML Elements
const chatBox = document.getElementById("chat-box");
const messagesContainer = document.getElementById("messages-container");
const welcomeScreen = document.getElementById("welcome-screen");
const userInput = document.getElementById("user-input");
const sendBtn = document.getElementById("send-btn");
const newChatBtn = document.getElementById("new-chat-btn");
const conversationList = document.getElementById("conversation-list");
const sidebar = document.getElementById("sidebar");
const sidebarToggle = document.getElementById("sidebar-toggle");
const sidebarCloseBtn = document.getElementById("sidebar-close-btn");
const sidebarBackdrop = document.getElementById("sidebar-backdrop");
const topbarTitle = document.getElementById("topbar-title");
const themeToggleBtn = document.getElementById("theme-toggle-btn");
const themeToggleIcon = document.getElementById("theme-toggle-icon");
const themeToggleLabel = document.getElementById("theme-toggle-label");
const promptGrid = document.getElementById("prompt-grid");
const apiKeyBtn = document.getElementById("api-key-btn");
const apiKeyBtnLabel = document.getElementById("api-key-btn-label");
const apiKeyStatusDot = document.getElementById("api-key-status-dot");
const profileSub = document.getElementById("profile-sub");
const apiKeyModal = document.getElementById("api-key-modal");
const apiKeyInput = document.getElementById("api-key-input");
const apiKeyCloseBtn = document.getElementById("api-key-close-btn");
const apiKeyToggleVis = document.getElementById("api-key-toggle-vis");
const apiKeySaveBtn = document.getElementById("api-key-save-btn");
const apiKeyClearBtn = document.getElementById("api-key-clear-btn");

// Conversation history (sent to Gemini API)
let chatHistory = [];

// Local UI state for saved conversations
const STORAGE_KEY_CONVS = "cypher_conversations_v1";
const STORAGE_KEY_THEME = "cypher_theme_v1";
let conversations = [];
let activeConversationId = null;

// ========================================
// THEME TOGGLE (CLAUDE LIGHT / DARK)
// ========================================

const SUN_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
const MOON_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;

function applyTheme(theme) {
    const resolved = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", resolved);
    if (resolved === "dark") {
        themeToggleIcon.innerHTML = SUN_ICON;
        themeToggleLabel.textContent = "Light mode";
    } else {
        themeToggleIcon.innerHTML = MOON_ICON;
        themeToggleLabel.textContent = "Dark mode";
    }
    try {
        localStorage.setItem(STORAGE_KEY_THEME, resolved);
    } catch (e) {
        // Ignore storage errors
    }
}

function initTheme() {
    let saved = null;
    try {
        saved = localStorage.getItem(STORAGE_KEY_THEME);
    } catch (e) {
        saved = null;
    }
    if (!saved) {
        saved = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light";
    }
    applyTheme(saved);
}

// ========================================
// SAFE MARKDOWN RENDERER (NO DEPENDENCIES)
// ========================================

function escapeHtml(text) {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function formatInlineMarkdown(text) {
    let out = text;
    // Inline code
    out = out.replace(/`([^`\n]+)`/g, "<code>$1</code>");
    // Bold
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    // Italic
    out = out.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
    return out;
}

function renderMarkdown(rawText) {
    const codeBlocks = [];
    // Extract fenced code blocks first
    let text = rawText.replace(/```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g, function (_, lang, code) {
        const index = codeBlocks.length;
        const safeLang = escapeHtml(lang || "code");
        const safeCode = escapeHtml(code.replace(/\n$/, ""));
        codeBlocks.push(
            `<div class="code-block-wrap">` +
                `<div class="code-block-header">` +
                    `<button type="button" class="copy-code-btn">Copy</button>` +
                    `<span class="code-block-lang">${safeLang}</span>` +
                `</div>` +
                `<pre><code>${safeCode}</code></pre>` +
            `</div>`
        );
        return `\u0000CODEBLOCK_${index}\u0000`;
    });

    // Extract Markdown images ![alt](url) into a copyable box
    text = text.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+|data:image\/[^\s)]+)\)/g, function (match, alt, url) {
        const index = codeBlocks.length;
        const safeAlt = escapeHtml(alt || "Image");
        const safeUrl = escapeHtml(url);
        const safeCopy = escapeHtml(url);
        codeBlocks.push(
            `<div class="code-block-wrap image-box" data-copy="${safeCopy}">` +
                `<div class="code-block-header">` +
                    `<button type="button" class="copy-code-btn">Copy</button>` +
                    `<span class="code-block-lang">image</span>` +
                `</div>` +
                `<div class="image-box-body">` +
                    `<img src="${safeUrl}" alt="${safeAlt}" loading="lazy">` +
                `</div>` +
            `</div>`
        );
        return `\u0000CODEBLOCK_${index}\u0000`;
    });

    const lines = escapeHtml(text).split("\n");
    let html = "";
    let inUl = false;
    let inOl = false;
    let inTable = false;

    const closeLists = () => {
        if (inUl) { html += "</ul>"; inUl = false; }
        if (inOl) { html += "</ol>"; inOl = false; }
    };
    const closeTable = () => {
        if (inTable) { html += "</tbody></table></div>"; inTable = false; }
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();

        // Placeholder for fenced code block
        const cbMatch = trimmed.match(/^\u0000CODEBLOCK_(\d+)\u0000$/);
        if (cbMatch) {
            closeLists();
            closeTable();
            html += codeBlocks[Number(cbMatch[1])];
            continue;
        }

        // Table detection
        if (trimmed.includes("|") && trimmed.startsWith("|")) {
            const cells = trimmed.split("|").slice(1, -1).map(c => c.trim());
            const isSeparator = cells.every(c => /^:?-{2,}:?$/.test(c));
            if (isSeparator) {
                continue;
            }
            closeLists();
            if (!inTable) {
                const nextLine = (lines[i + 1] || "").trim();
                const hasHeader = nextLine.startsWith("|") && nextLine.includes("---");
                html += `<div class="table-scroll"><table>`;
                if (hasHeader) {
                    html += `<thead><tr>${cells.map(c => `<th>${formatInlineMarkdown(c)}</th>`).join("")}</tr></thead><tbody>`;
                } else {
                    html += `<tbody><tr>${cells.map(c => `<td>${formatInlineMarkdown(c)}</td>`).join("")}</tr>`;
                }
                inTable = true;
            } else {
                html += `<tr>${cells.map(c => `<td>${formatInlineMarkdown(c)}</td>`).join("")}</tr>`;
            }
            continue;
        } else if (inTable) {
            closeTable();
        }

        // Empty line
        if (!trimmed) {
            closeLists();
            continue;
        }

        // Headings
        const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
        if (hMatch) {
            closeLists();
            const level = hMatch[1].length;
            html += `<h${level}>${formatInlineMarkdown(hMatch[2])}</h${level}>`;
            continue;
        }

        // Blockquote
        if (trimmed.startsWith("&gt; ")) {
            closeLists();
            html += `<blockquote>${formatInlineMarkdown(trimmed.slice(5))}</blockquote>`;
            continue;
        }

        // Unordered list
        const ulMatch = trimmed.match(/^[-*]\s+(.+)$/);
        if (ulMatch) {
            if (inOl) { html += "</ol>"; inOl = false; }
            if (!inUl) { html += "<ul>"; inUl = true; }
            html += `<li>${formatInlineMarkdown(ulMatch[1])}</li>`;
            continue;
        }

        // Ordered list
        const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
        if (olMatch) {
            if (inUl) { html += "</ul>"; inUl = false; }
            if (!inOl) { html += "<ol>"; inOl = true; }
            html += `<li>${formatInlineMarkdown(olMatch[1])}</li>`;
            continue;
        }

        // Paragraph
        closeLists();
        html += `<p>${formatInlineMarkdown(trimmed)}</p>`;
    }

    closeLists();
    closeTable();
    return html;
}

// ========================================
// DISPLAY MESSAGES
// ========================================

function hideWelcome() {
    if (welcomeScreen) {
        welcomeScreen.classList.add("hidden");
    }
}

function showWelcome() {
    if (welcomeScreen) {
        welcomeScreen.classList.remove("hidden");
    }
}

function createCopyButton(getText) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "msg-action-btn";
    btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span>Copy</span>`;
    btn.addEventListener("click", () => {
        const text = getText();
        if (!text) return;
        navigator.clipboard?.writeText(text).then(() => {
            const label = btn.querySelector("span");
            if (label) {
                label.textContent = "Copied";
                setTimeout(() => { label.textContent = "Copy"; }, 1400);
            }
        }).catch(() => {});
    });
    return btn;
}

function addMessage(message, sender, options = {}) {
    hideWelcome();

    const row = document.createElement("div");
    row.classList.add("message-row", sender);

    let messageDiv;

    if (sender === "user") {
        messageDiv = document.createElement("div");
        messageDiv.classList.add("message", "user");
        messageDiv.textContent = message;
        row.appendChild(messageDiv);
    } else {
        const wrap = document.createElement("div");
        wrap.classList.add("bot-message-wrap");

        const avatar = document.createElement("div");
        avatar.classList.add("bot-avatar");
        avatar.textContent = "C";

        const col = document.createElement("div");
        col.classList.add("bot-content-col");

        messageDiv = document.createElement("div");
        messageDiv.classList.add("message", "bot");

        if (options.isLoading) {
            messageDiv.innerHTML = `<div class="thinking-indicator" aria-label="Cypher is thinking"><span class="thinking-dot"></span><span class="thinking-dot"></span><span class="thinking-dot"></span></div>`;
        } else {
            messageDiv.dataset.raw = message;
            messageDiv.innerHTML = renderMarkdown(message);
        }

        const actions = document.createElement("div");
        actions.classList.add("message-actions");
        actions.appendChild(createCopyButton(() => messageDiv.dataset.raw || messageDiv.textContent));

        col.appendChild(messageDiv);
        col.appendChild(actions);
        wrap.appendChild(avatar);
        wrap.appendChild(col);
        row.appendChild(wrap);
    }

    messagesContainer.appendChild(row);
    chatBox.scrollTop = chatBox.scrollHeight;

    return messageDiv;
}

// ========================================
// CONVERSATION STORAGE (SIDEBAR)
// ========================================

function loadConversations() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY_CONVS);
        conversations = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(conversations)) conversations = [];
    } catch (e) {
        conversations = [];
    }
}

function saveConversations() {
    try {
        localStorage.setItem(STORAGE_KEY_CONVS, JSON.stringify(conversations.slice(0, 30)));
    } catch (e) {
        // Ignore storage quota errors
    }
}

function ensureActiveConversation(firstUserMessage) {
    if (activeConversationId) {
        return conversations.find(c => c.id === activeConversationId);
    }
    const id = String(Date.now());
    const title = firstUserMessage.length > 36
        ? firstUserMessage.slice(0, 36).trim() + "…"
        : firstUserMessage;
    const conv = {
        id,
        title,
        messages: [],
        history: []
    };
    conversations.unshift(conv);
    activeConversationId = id;
    topbarTitle.textContent = title;
    renderConversationList();
    return conv;
}

function recordMessageInConversation(sender, text) {
    if (!activeConversationId) return;
    const conv = conversations.find(c => c.id === activeConversationId);
    if (!conv) return;
    conv.messages.push({ sender, text });
    conv.history = chatHistory.slice();
    saveConversations();
}

function renderConversationList() {
    conversationList.innerHTML = "";
    if (conversations.length === 0) {
        const empty = document.createElement("div");
        empty.className = "conversation-empty";
        empty.textContent = "Your conversations will appear here.";
        conversationList.appendChild(empty);
        return;
    }

    conversations.forEach(conv => {
        const row = document.createElement("div");
        row.className = "conversation-item-row" + (conv.id === activeConversationId ? " active" : "");

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "conversation-item";
        btn.textContent = conv.title;
        btn.title = conv.title;
        btn.addEventListener("click", () => {
            openConversation(conv.id);
            closeMobileSidebar();
        });

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "conversation-delete-btn";
        delBtn.title = "Delete chat";
        delBtn.setAttribute("aria-label", "Delete chat: " + conv.title);
        delBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`;
        delBtn.addEventListener("click", (event) => {
            event.stopPropagation();
            deleteConversation(conv.id);
        });

        row.appendChild(btn);
        row.appendChild(delBtn);
        conversationList.appendChild(row);
    });
}

function deleteConversation(id) {
    conversations = conversations.filter(c => c.id !== id);
    saveConversations();
    if (activeConversationId === id) {
        startNewChat();
    } else {
        renderConversationList();
    }
}

function openConversation(id) {
    const conv = conversations.find(c => c.id === id);
    if (!conv) return;
    activeConversationId = conv.id;
    chatHistory = Array.isArray(conv.history) ? conv.history.slice() : [];
    messagesContainer.innerHTML = "";
    if (conv.messages.length === 0) {
        showWelcome();
    } else {
        hideWelcome();
        conv.messages.forEach(m => addMessage(m.text, m.sender));
    }
    topbarTitle.textContent = conv.title;
    renderConversationList();
    chatBox.scrollTop = chatBox.scrollHeight;
}

function startNewChat() {
    activeConversationId = null;
    chatHistory = [];
    messagesContainer.innerHTML = "";
    topbarTitle.textContent = "Cypher";
    showWelcome();
    renderConversationList();
    closeMobileSidebar();
    userInput.focus();
}

// ========================================
// SIDEBAR RESPONSIVE TOGGLE
// ========================================

function closeMobileSidebar() {
    sidebar.classList.remove("mobile-open");
    sidebarBackdrop.classList.remove("visible");
}

function toggleSidebar() {
    if (window.innerWidth <= 900) {
        const isOpen = sidebar.classList.toggle("mobile-open");
        sidebarBackdrop.classList.toggle("visible", isOpen);
    } else {
        sidebar.classList.toggle("collapsed");
    }
}

// ========================================
// HANDLE GENERAL GREETINGS
// ========================================

function handleGreeting(message) {

    const text = message.toLowerCase().trim();

    const greetings = {
        "hi": "Hey! How can I help you?",
        "hello": "Hello! Nice to meet you. What's on your mind?",
        "hey": "Hey there! What can I do for you?",
        "good morning": "Good morning! Hope you have a great day!",
        "good afternoon": "Good afternoon! How can I help you?",
        "good evening": "Good evening! What would you like to know?",
        "how are you": "I'm doing great! Ready to answer your questions.",
        "who are you": "I'm Cypher, your AI assistant powered by Google Gemini.",
        "what is your name": "I'm Cypher! Your personal AI assistant.",
        "thank you": "You're welcome! Happy to help.",
        "thanks": "You're welcome! Feel free to ask me anything.",
        "bye": "Goodbye! Have a great day!",
        "goodbye": "See you again! Take care."
    };

    return greetings[text] || null;
}

// ========================================
// CONNECT TO GEMINI API
// ========================================

async function getGeminiResponse(message) {
    const apiKey = getApiKey();
    if (!apiKey) {
        openApiKeyModal();
        throw new Error("Please set your Gemini API key using the API Key button in the bottom-left sidebar.");
    }

    // Add user message to conversation
    chatHistory.push({
        role: "user",
        parts: [
            { text: message }
        ]
    });

    try {

        const response = await fetch(API_URL, {

            method: "POST",

            headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey
            },

            body: JSON.stringify({

                systemInstruction: {
                    parts: [
                        {
                            text: `You are Cypher, a friendly, intelligent
                            and helpful AI chatbot.

                            Your responsibilities:
                            1. Answer general knowledge questions.
                            2. Explain technical concepts clearly.
                            3. Help users with programming and coding.
                            4. Maintain conversation context.
                            5. Give accurate and useful answers.
                            6. Be friendly and conversational.

                            Adapt your response length to the user's question.
                            Your name is Cypher.`
                        }
                    ]
                },

                contents: chatHistory,

                generationConfig: {
                    temperature: 0.7,
                    maxOutputTokens: 1000
                }

            })

        });

        // Read API response
        const data = await response.json();

        // Check for API errors
        if (!response.ok) {

            throw new Error(
                data.error?.message || "Gemini API request failed."
            );

        }

        // Extract generated answer
        const answer = data.candidates?.[0]?.content?.parts
            ?.map(part => part.text || "")
            .join("")
            .trim();

        if (!answer) {
            throw new Error("No response received from Gemini.");
        }

        // Store AI response in conversation history
        chatHistory.push({
            role: "model",
            parts: [
                { text: answer }
            ]
        });

        return answer;

    }

    catch (error) {

        // Remove unanswered user message
        chatHistory.pop();

        console.error("Gemini API Error:", error);

        throw error;

    }

}

// ========================================
// SEND MESSAGE
// ========================================

function autoResizeInput() {
    userInput.style.height = "auto";
    userInput.style.height = Math.min(userInput.scrollHeight, 200) + "px";
}

async function sendMessage() {

    const message = userInput.value.trim();

    // Prevent empty messages and duplicate requests
    if (!message || sendBtn.disabled) {
        return;
    }

    ensureActiveConversation(message);

    // Display user message
    addMessage(message, "user");
    recordMessageInConversation("user", message);

    // Clear input and reset height
    userInput.value = "";
    autoResizeInput();

    // Disable button while processing
    sendBtn.disabled = true;

    // Check greetings first
    const greeting = handleGreeting(message);

    if (greeting) {

        addMessage(greeting, "bot");
        recordMessageInConversation("bot", greeting);

        sendBtn.disabled = false;
        userInput.focus();

        return;

    }

    // Display loading indicator
    const loadingMessage = addMessage(
        "Cypher is thinking...",
        "bot",
        { isLoading: true }
    );

    try {

        // Get response from Gemini
        const reply = await getGeminiResponse(message);

        // Display formatted response
        loadingMessage.dataset.raw = reply;
        loadingMessage.innerHTML = renderMarkdown(reply);
        recordMessageInConversation("bot", reply);
        chatBox.scrollTop = chatBox.scrollHeight;

    }

    catch (error) {

        const errMsg = "Sorry! Something went wrong: " + error.message;
        loadingMessage.classList.add("error-text");
        loadingMessage.dataset.raw = errMsg;
        loadingMessage.textContent = errMsg;
        recordMessageInConversation("bot", errMsg);

    }

    finally {

        sendBtn.disabled = false;
        userInput.focus();

    }

}

// ========================================
// ANIMATED NVIDIA-INSPIRED NANO DUCK
// ========================================

function initNanoDuck() {
    const stage = document.getElementById("duck-stage");
    const duck = document.getElementById("nano-duck");
    if (!stage || !duck) return;

    const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
    let currentX = 24;
    let duckWidth = 46;
    let timerId = null;

    function getMaxX() {
        return Math.max(0, stage.clientWidth - duckWidth - 8);
    }

    function setPosition(x, durationMs) {
        const clamped = Math.max(4, Math.min(getMaxX(), x));
        duck.style.transition = `transform ${durationMs}ms cubic-bezier(0.37, 0, 0.63, 1)`;
        duck.style.transform = `translate3d(${clamped}px, 0, 0)`;
        currentX = clamped;
    }

    function scheduleNextMove() {
        if (prefersReducedMotion && prefersReducedMotion.matches) {
            duck.classList.remove("walking", "head-tilt");
            duck.classList.add("idle");
            return;
        }

        const roll = Math.random();

        if (roll < 0.55) {
            // Walk gently to a new spot
            const maxX = getMaxX();
            const distance = 60 + Math.random() * 140;
            let targetX = currentX + (Math.random() < 0.5 ? distance : -distance);
            if (targetX < 8) targetX = Math.min(maxX, currentX + distance);
            if (targetX > maxX - 8) targetX = Math.max(4, currentX - distance);

            const movingLeft = targetX < currentX;
            duck.classList.toggle("facing-left", movingLeft);
            duck.classList.remove("idle", "head-tilt");
            duck.classList.add("walking");

            const duration = 1800 + Math.abs(targetX - currentX) * 14;
            setPosition(targetX, duration);

            timerId = setTimeout(() => {
                duck.classList.remove("walking");
                duck.classList.add("idle");
                timerId = setTimeout(scheduleNextMove, 900 + Math.random() * 1800);
            }, duration);
        } else if (roll < 0.8) {
            // Cute head tilt while resting
            duck.classList.remove("walking");
            duck.classList.add("idle", "head-tilt");
            timerId = setTimeout(() => {
                duck.classList.remove("head-tilt");
                timerId = setTimeout(scheduleNextMove, 1200 + Math.random() * 1600);
            }, 1200);
        } else {
            // Quiet idle pause
            duck.classList.remove("walking", "head-tilt");
            duck.classList.add("idle");
            timerId = setTimeout(scheduleNextMove, 1500 + Math.random() * 2000);
        }
    }

    setPosition(currentX, 0);
    duck.classList.add("idle");

    if (!(prefersReducedMotion && prefersReducedMotion.matches)) {
        timerId = setTimeout(scheduleNextMove, 1200);
    }

    window.addEventListener("resize", () => {
        if (currentX > getMaxX()) {
            setPosition(getMaxX(), 200);
        }
    });

    if (prefersReducedMotion && prefersReducedMotion.addEventListener) {
        prefersReducedMotion.addEventListener("change", (e) => {
            clearTimeout(timerId);
            if (e.matches) {
                duck.classList.remove("walking", "head-tilt");
                duck.classList.add("idle");
            } else {
                scheduleNextMove();
            }
        });
    }
}

// ========================================
// EVENT LISTENERS
// ========================================

// Send button
sendBtn.addEventListener("click", sendMessage);

// Enter sends, Shift+Enter adds newline
userInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
    }
});

// Auto-resize textarea
userInput.addEventListener("input", autoResizeInput);

// Sidebar controls
newChatBtn.addEventListener("click", startNewChat);
sidebarToggle.addEventListener("click", toggleSidebar);
sidebarCloseBtn.addEventListener("click", toggleSidebar);
sidebarBackdrop.addEventListener("click", closeMobileSidebar);

// Theme toggle
themeToggleBtn.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
});

// Suggested prompt cards
if (promptGrid) {
    promptGrid.addEventListener("click", (event) => {
        const card = event.target.closest(".prompt-card");
        if (!card) return;
        const prompt = card.getAttribute("data-prompt");
        if (!prompt) return;
        userInput.value = prompt;
        autoResizeInput();
        sendMessage();
    });
}

// Delegated copy button handler for code, diagram, and image boxes
messagesContainer.addEventListener("click", (event) => {
    const btn = event.target.closest(".copy-code-btn");
    if (!btn) return;
    const wrap = btn.closest(".code-block-wrap");
    if (!wrap) return;
    const pre = wrap.querySelector("pre code");
    const textToCopy = pre ? pre.textContent : (wrap.getAttribute("data-copy") || "");
    if (!textToCopy) return;
    navigator.clipboard?.writeText(textToCopy).then(() => {
        btn.textContent = "Copied";
        setTimeout(() => { btn.textContent = "Copy"; }, 1400);
    }).catch(() => {});
});

// ========================================
// API KEY MODAL & STATUS
// ========================================

function updateApiKeyStatus() {
    const hasKey = Boolean(getApiKey());
    if (apiKeyStatusDot) {
        apiKeyStatusDot.classList.toggle("configured", hasKey);
    }
    if (apiKeyBtnLabel) {
        apiKeyBtnLabel.textContent = hasKey ? "API Key · Set" : "API Key";
    }
    if (profileSub) {
        profileSub.textContent = hasKey ? "Gemini · Ready" : "Gemini · Key needed";
    }
}

function openApiKeyModal() {
    if (!apiKeyModal) return;
    if (apiKeyInput) {
        apiKeyInput.value = getApiKey();
        apiKeyInput.type = "password";
    }
    apiKeyModal.hidden = false;
    setTimeout(() => apiKeyInput?.focus(), 0);
}

function closeApiKeyModal() {
    if (!apiKeyModal) return;
    apiKeyModal.hidden = true;
}

if (apiKeyBtn) {
    apiKeyBtn.addEventListener("click", openApiKeyModal);
}
if (apiKeyCloseBtn) {
    apiKeyCloseBtn.addEventListener("click", closeApiKeyModal);
}
if (apiKeyModal) {
    apiKeyModal.addEventListener("click", (event) => {
        if (event.target === apiKeyModal) {
            closeApiKeyModal();
        }
    });
}
if (apiKeyToggleVis && apiKeyInput) {
    apiKeyToggleVis.addEventListener("click", () => {
        apiKeyInput.type = apiKeyInput.type === "password" ? "text" : "password";
    });
}
if (apiKeySaveBtn && apiKeyInput) {
    apiKeySaveBtn.addEventListener("click", () => {
        setApiKey(apiKeyInput.value);
        updateApiKeyStatus();
        closeApiKeyModal();
    });
}
if (apiKeyInput) {
    apiKeyInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            setApiKey(apiKeyInput.value);
            updateApiKeyStatus();
            closeApiKeyModal();
        }
    });
}
if (apiKeyClearBtn && apiKeyInput) {
    apiKeyClearBtn.addEventListener("click", () => {
        apiKeyInput.value = "";
        setApiKey("");
        updateApiKeyStatus();
        apiKeyInput.focus();
    });
}
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && apiKeyModal && !apiKeyModal.hidden) {
        closeApiKeyModal();
    }
});

// Initialize app
initTheme();
updateApiKeyStatus();
loadConversations();
renderConversationList();
initNanoDuck();
