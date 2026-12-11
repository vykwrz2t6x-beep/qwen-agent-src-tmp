/* Файлы сессии: загрузка, выбор, удаление, сохранение и открытие проекта .jur */

async function logoutUser() {
    alert('Макет без бэкенда: выход из аккаунта недоступен.');
}

async function handleUniversalFileOpen(event) {
    const file = event.target.files[0];
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.jur')) {
        await processImportJurFile(file);
    } else {
        await processUploadFile(file);
    }
    event.target.value = '';
}

async function processUploadFile(file) {
    const isFirstFile = (currentFilesMeta.length === 0);

    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch('/api/upload', { method: 'POST', body: formData });
    const data = await res.json();

    if (data.error) {
        alert('Ошибка при загрузке файла: ' + data.error);
        return;
    }

    currentFilesMeta = data.files;

    if (isFirstFile && data.active_file_id) {
        selectedFileIds.add(data.active_file_id);
    }

    renderFileList(data.files);
    if (data.selected_docs) {
        lastSelectedDocsData = data.selected_docs;
        renderCombinedDocuments(data.selected_docs);
    }
    updateAnalyzeButtonText();
    updateDocFilterDropdown();
}

function renderFileList(files) {
    const container = document.getElementById('file-list-items');
    if (!files || files.length === 0) {
        container.innerHTML = '<p style="color: var(--text-muted); font-size: 12px; padding: 6px;">Файлы еще не загружены</p>';
        return;
    }

    container.innerHTML = files.map((f) => {
        const isChecked = selectedFileIds.has(f.id);
        return `
            <div class="file-item ${isChecked ? 'active' : ''}">
                <div class="file-item-left">
                    <input type="checkbox" class="file-checkbox" ${isChecked ? 'checked' : ''}
                           onclick="toggleFileSelection(event, '${f.id}')" title="Включить в единый контекст">
                    <span class="file-item-name" title="${escapeAttr(f.filename)}">${f.is_pdf ? '📕' : '📄'} ${escapeAttr(f.filename)}</span>
                </div>
                <button class="delete-file-btn" onclick="deleteSessionFile(event, '${f.id}', ${f.has_analysis})" title="Удалить файл">🗑️</button>
            </div>
        `;
    }).join('');
}

async function toggleFileSelection(event, fileId) {
    event.stopPropagation();

    if (!confirmResetAnalysis()) {
        event.preventDefault();
        return;
    }

    if (selectedFileIds.has(fileId)) {
        selectedFileIds.delete(fileId);
    } else {
        selectedFileIds.add(fileId);
    }
    renderFileList(currentFilesMeta);
    updateAnalyzeButtonText();
    updateDocFilterDropdown();
    await fetchAndRenderSelectedDocs();
}

async function selectAllFiles() {
    if (currentFilesMeta.length === 0) {
        alert('Сначала загрузите хотя бы один файл.');
        return;
    }
    if (!confirmResetAnalysis()) return;

    currentFilesMeta.forEach((f) => selectedFileIds.add(f.id));
    renderFileList(currentFilesMeta);
    updateAnalyzeButtonText();
    updateDocFilterDropdown();
    await fetchAndRenderSelectedDocs();
}

function updateAnalyzeButtonText() {
    const btn = document.getElementById('analyze-btn');
    const count = selectedFileIds.size;
    btn.innerText = count > 1 ? `Анализ (${count} ф.)` : 'Анализ';
}

function updateDocFilterDropdown() {
    const docSelect = document.getElementById('filter-doc-select');
    const currentValue = docSelect.value || 'all';

    let options = '<option value="all">📁 Все документы</option>';
    currentFilesMeta.forEach((f) => {
        if (selectedFileIds.has(f.id)) {
            options += `<option value="${f.id}">📄 ${escapeAttr(f.filename)}</option>`;
        }
    });

    docSelect.innerHTML = options;
    docSelect.value = Array.from(docSelect.options).some((o) => o.value === currentValue) ? currentValue : 'all';
}

async function fetchAndRenderSelectedDocs() {
    const fileIds = Array.from(selectedFileIds);
    if (fileIds.length === 0) {
        document.getElementById('view-mode-tabs').style.display = 'none';
        document.getElementById('doc-viewer').innerHTML = `
            <p style="color: var(--text-muted); text-align: center; margin-top: 60px; font-size: 14px;">
                Выберите файлы галочками слева, чтобы отобразить их текст
            </p>`;
        return;
    }

    const res = await fetch('/api/get_docs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file_ids: fileIds }),
    });
    const data = await res.json();
    if (data.selected_docs) {
        lastSelectedDocsData = data.selected_docs;
        renderCombinedDocuments(data.selected_docs);
    }
}

async function deleteSessionFile(event, fileId, hasAnalysis) {
    event.stopPropagation();

    if (hasAnalysis || hasActiveAnalysis) {
        const ok = confirm('⚠️ Этот файл был проанализирован ИИ. Удалить его? Результаты анализа и история чата будут сброшены.');
        if (!ok) return;
        resetAnalysisState();
    }

    selectedFileIds.delete(fileId);

    const res = await fetch('/api/delete_file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file_id: fileId }),
    });
    const data = await res.json();

    currentFilesMeta = data.files;
    renderFileList(data.files);
    updateAnalyzeButtonText();
    updateDocFilterDropdown();

    if (data.selected_docs && data.selected_docs.length > 0) {
        lastSelectedDocsData = data.selected_docs;
        renderCombinedDocuments(data.selected_docs);
    } else {
        document.getElementById('view-mode-tabs').style.display = 'none';
        document.getElementById('doc-viewer').innerHTML = `
            <p style="color: var(--text-muted); text-align: center; margin-top: 60px; font-size: 14px;">
                Загрузите документы (PDF, DOCX или TXT), чтобы отобразить их текст
            </p>`;
        document.getElementById('toggle-filter-btn').style.display = 'none';
        document.getElementById('findings-filter-bar').style.display = 'none';
        isFilterBarOpen = false;
        document.getElementById('findings-count-badge').innerText = '';
        document.getElementById('findings-list').innerHTML = '<p style="color: var(--text-muted); font-size: 13px; padding: 4px;">Загрузите файл для запуска поиска.</p>';
        document.getElementById('explanation-container').innerHTML = '<p style="color: var(--text-muted); font-size: 13px;">Выберите элемент из списка снизу для подробного разбора.</p>';
    }
}

function confirmResetAnalysis() {
    if (hasActiveAnalysis) {
        const ok = confirm('⚠️ Изменение списка файлов приведёт к сбросу результатов анализа и очистке чата. Продолжить?');
        if (!ok) return false;
        resetAnalysisState();
    }
    return true;
}

function resetAnalysisState() {
    hasActiveAnalysis = false;
    activeFindings = [];
    resetChatHistory();
    document.getElementById('toggle-filter-btn').style.display = 'none';
    document.getElementById('findings-filter-bar').style.display = 'none';
    isFilterBarOpen = false;
    document.getElementById('findings-count-badge').innerText = '';
    document.getElementById('findings-list').innerHTML = '<p style="color: var(--text-muted); font-size: 13px; padding: 4px;">Результаты сброшены. Нажмите «Анализ» для повторного поиска.</p>';
    document.getElementById('explanation-container').innerHTML = '<p style="color: var(--text-muted); font-size: 13px;">Выберите элемент из списка снизу для подробного разбора.</p>';
}

/* ---------- проект .jur ---------- */
async function exportProjectJur() {
    if (currentFilesMeta.length === 0 && chatHistory.length === 0) {
        alert('Нет данных для сохранения проекта.');
        return;
    }

    let defaultName = 'Проект_PTYPE.jur';
    if (currentFilesMeta.length > 0) {
        defaultName = currentFilesMeta[0].filename.replace(/\.[^/.]+$/, '') + '_PTYPE.jur';
    }

    const customName = prompt('Имя файла проекта PTYPE:', defaultName);
    if (!customName) return;

    const finalFilename = customName.trim().toLowerCase().endsWith('.jur')
        ? customName.trim()
        : customName.trim() + '.jur';

    const promptVal = document.getElementById('prompt-input').value;

    try {
        const res = await fetch('/api/export_project', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                filename: finalFilename,
                prompt: promptVal,
                selected_file_ids: Array.from(selectedFileIds),
                chat_history: chatHistory,
            }),
        });

        if (!res.ok) throw new Error('Ошибка экспорта проекта');
        const blob = await res.blob();

        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = finalFilename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
    } catch (err) {
        alert('Не удалось сохранить .jur: ' + err.message);
    }
}

async function processImportJurFile(file) {
    const formData = new FormData();
    formData.append('file', file);

    try {
        const res = await fetch('/api/import_project', { method: 'POST', body: formData });
        const data = await res.json();

        if (data.error) {
            alert('Ошибка загрузки проекта .jur: ' + data.error);
            return;
        }

        currentFilesMeta = data.files || [];
        selectedFileIds = new Set(data.selected_file_ids || []);
        chatHistory = data.chat_history || [];

        if (data.prompt) document.getElementById('prompt-input').value = data.prompt;

        renderFileList(currentFilesMeta);
        updateAnalyzeButtonText();
        updateDocFilterDropdown();

        const chatContainer = document.getElementById('chat-messages');
        chatContainer.innerHTML = '<div class="message assistant">Сессия из проекта PTYPE восстановлена.</div>';
        chatHistory.forEach((msg) => {
            if (msg.role === 'assistant') appendAssistantResponse(msg.content);
            else appendMessage(msg.role, msg.content);
        });

        if (data.selected_docs) {
            lastSelectedDocsData = data.selected_docs;
            renderCombinedDocuments(data.selected_docs);
        }

        if (data.findings && data.findings.length > 0) {
            hasActiveAnalysis = true;
            renderFindings(data.findings);
        } else {
            resetAnalysisState();
        }
    } catch (err) {
        alert('Ошибка при чтении .jur: ' + err.message);
    }
}
