/* Чат с ассистентом: история, markdown, индикатор, выгрузка документа из ответа */

function autoGrowChat(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 180) + 'px';
}

function resetChatHistory() {
    chatHistory = [];
    document.getElementById('chat-messages').innerHTML =
        '<div class="message assistant">Здравствуйте! Загрузите документы или задайте вопрос.</div>';
}

function showThinkingIndicator() {
    const container = document.getElementById('chat-messages');
    const div = document.createElement('div');
    div.className = 'thinking-dots';
    div.id = 'chat-thinking';
    div.innerHTML = '<span class="dot"></span><span class="dot"></span><span class="dot"></span>';
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function removeThinkingIndicator() {
    const el = document.getElementById('chat-thinking');
    if (el) el.remove();
}

async function sendChatMessage() {
    const input = document.getElementById('chat-input');
    const text = input.value.trim();
    if (!text) return;

    appendMessage('user', text);
    input.value = '';
    input.style.height = '48px';
    showThinkingIndicator();

    try {
        const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: text, history: chatHistory }),
        });
        const data = await res.json();
        removeThinkingIndicator();

        if (data.error) {
            appendMessage('assistant', `⚠️ Ошибка: ${data.error}`);
            return;
        }
        if (data.reply) {
            appendAssistantResponse(data.reply);
            chatHistory.push({ role: 'user', content: text });
            chatHistory.push({ role: 'assistant', content: data.reply });
        }
    } catch (e) {
        removeThinkingIndicator();
        appendMessage('assistant', `⚠️ Не удалось связаться с сервером: ${e.message}`);
    }
}

function handleChatKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendChatMessage();
    }
}

function formatMarkdown(text) {
    if (!text) return '';
    const lines = text.split('\n');
    let html = '';
    let inList = false;

    for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('### ')) {
            if (inList) { html += '</ul>'; inList = false; }
            html += `<h4 style="margin: 10px 0 4px 0; font-size: 14px; font-weight: 700; color: var(--primary);">${parseInline(trimmed.slice(4))}</h4>`;
        } else if (trimmed.startsWith('## ')) {
            if (inList) { html += '</ul>'; inList = false; }
            html += `<h3 style="margin: 12px 0 6px 0; font-size: 15px; font-weight: 700; color: var(--primary); border-bottom: 1px solid var(--border-color); padding-bottom: 3px;">${parseInline(trimmed.slice(3))}</h3>`;
        } else if (trimmed.startsWith('# ')) {
            if (inList) { html += '</ul>'; inList = false; }
            html += `<h2 style="margin: 14px 0 8px 0; font-size: 16.5px; font-weight: 700;">${parseInline(trimmed.slice(2))}</h2>`;
        } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
            if (!inList) { html += '<ul style="margin: 4px 0 8px 18px; padding-left: 0;">'; inList = true; }
            html += `<li style="margin-bottom: 3px;">${parseInline(trimmed.slice(2))}</li>`;
        } else if (trimmed === '') {
            if (inList) { html += '</ul>'; inList = false; }
            html += '<div style="height: 6px;"></div>';
        } else {
            if (inList) { html += '</ul>'; inList = false; }
            html += `<p style="margin-bottom: 4px;">${parseInline(line)}</p>`;
        }
    }
    if (inList) html += '</ul>';
    return html;
}

function parseInline(str) {
    return str
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/`([^`]+)`/g, '<code style="background: var(--surface-hover); padding: 2px 5px; border-radius: 4px; font-family: monospace; font-size: 12px;">$1</code>');
}

function appendMessage(role, text) {
    const container = document.getElementById('chat-messages');
    const div = document.createElement('div');
    div.className = `message ${role}`;
    if (role === 'assistant') div.innerHTML = formatMarkdown(text);
    else div.innerText = text;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function appendAssistantResponse(text) {
    const container = document.getElementById('chat-messages');
    const msgDiv = document.createElement('div');
    msgDiv.className = 'message assistant';

    const docRegex = /```(?:document|file|docx|txt):?([^\r\n]*)\r?\n([\s\S]*?)```/gi;
    const matches = [];
    let match;
    while ((match = docRegex.exec(text)) !== null) {
        matches.push({ fullMatch: match[0], fileName: match[1].trim() || 'документ.txt', content: match[2].trim() });
    }

    if (matches.length > 0) {
        let clean = text;
        matches.forEach((m) => { clean = clean.replace(m.fullMatch, ''); });
        msgDiv.innerHTML = formatMarkdown(clean.trim());

        matches.forEach((m) => {
            const card = document.createElement('div');
            card.className = 'doc-download-card';
            card.innerHTML = `
                <div class="doc-title">📄 ${escapeAttr(m.fileName)}</div>
                <button class="btn-primary" style="padding: 6px 14px; font-size: 12px;">📥 Скачать</button>`;
            card.querySelector('button').onclick = () => downloadGeneratedDoc(m.fileName, m.content);
            msgDiv.appendChild(card);
        });
    } else {
        msgDiv.innerHTML = formatMarkdown(text);
    }

    container.appendChild(msgDiv);
    container.scrollTop = container.scrollHeight;
}

async function downloadGeneratedDoc(filename, content) {
    try {
        const res = await fetch('/api/export_docx', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ filename, content }),
        });
        if (!res.ok) throw new Error('Ошибка при генерации файла');
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
    } catch (err) {
        alert('Не удалось скачать файл: ' + err.message);
    }
}
