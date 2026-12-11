/* Находки: запуск анализа, список, фильтры, карточка обоснования */

async function runAnalysis() {
    const prompt = document.getElementById('prompt-input').value;
    const findingsList = document.getElementById('findings-list');
    const expContainer = document.getElementById('explanation-container');

    const fileIds = Array.from(selectedFileIds);
    if (fileIds.length === 0) {
        alert('Выберите хотя бы один файл галочкой в «Файлах сессии».');
        return;
    }

    findingsList.innerHTML = `
        <div class="analysis-loader">
            <div class="spinner"></div>
            <span>Анализируем ${fileIds.length > 1 ? fileIds.length + ' файла(ов) в едином контексте' : 'документ'}...</span>
        </div>`;
    expContainer.innerHTML = `
        <div class="analysis-loader">
            <div class="spinner"></div>
            <span>PTYPE выполняет разбор...</span>
        </div>`;

    try {
        const res = await fetch('/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt, file_ids: fileIds }),
        });
        const data = await res.json();

        if (data.error) {
            findingsList.innerHTML = `<span style="color: var(--risk-high-text); padding: 8px;">Ошибка: ${data.error}</span>`;
            expContainer.innerHTML = '<p style="color: var(--text-muted); font-size: 13px;">Выберите элемент из списка снизу для подробного разбора.</p>';
            return;
        }

        hasActiveAnalysis = true;
        if (data.files) renderFileList(data.files);
        if (data.selected_docs) renderCombinedDocuments(data.selected_docs);

        expContainer.innerHTML = '<p style="color: var(--text-muted); font-size: 13px;">Выберите элемент из списка снизу для подробного разбора.</p>';
        renderFindings(data.findings);
    } catch (err) {
        findingsList.innerHTML = `<span style="color: var(--risk-high-text); padding: 8px;">Ошибка сети: ${err.message}</span>`;
        expContainer.innerHTML = '<p style="color: var(--text-muted); font-size: 13px;">Выберите элемент из списка снизу для подробного разбора.</p>';
    }
}

function renderFindings(findings) {
    activeFindings = findings || [];
    const filterBtn = document.getElementById('toggle-filter-btn');

    if (activeFindings.length > 0) {
        filterBtn.style.display = 'inline-flex';
        updateDocFilterDropdown();
    } else {
        filterBtn.style.display = 'none';
        document.getElementById('findings-filter-bar').style.display = 'none';
        isFilterBarOpen = false;
    }
    applyFindingsFilter();
}

function toggleFindingsFilterBar() {
    const bar = document.getElementById('findings-filter-bar');
    const btn = document.getElementById('toggle-filter-btn');
    isFilterBarOpen = !isFilterBarOpen;
    bar.style.display = isFilterBarOpen ? 'flex' : 'none';
    btn.classList.toggle('active', isFilterBarOpen);
}

function tagOf(f) {
    return f.tag || (f.severity === 'high' ? 'HARD' : f.severity === 'medium' ? 'MEDIUM' : 'INFO');
}

function applyFindingsFilter() {
    const list = document.getElementById('findings-list');
    const badge = document.getElementById('findings-count-badge');

    if (!activeFindings || activeFindings.length === 0) {
        badge.innerText = '';
        list.innerHTML = '<p style="color: var(--text-muted); font-size: 13px;">Ничего не найдено.</p>';
        return;
    }

    const docFilter = document.getElementById('filter-doc-select').value;
    const tagFilter = document.getElementById('filter-tag-select').value;
    const textQuery = document.getElementById('filter-text-input').value.toLowerCase().trim();

    const filtered = activeFindings.filter((f) => {
        if (docFilter !== 'all' && f.file_id !== docFilter) return false;
        if (tagFilter !== 'all' && tagOf(f) !== tagFilter) return false;
        if (textQuery) {
            const hay = ((f.title || '') + ' ' + (f.explanation || '') + ' ' + (f.filename || '')).toLowerCase();
            if (!hay.includes(textQuery)) return false;
        }
        return true;
    });

    badge.innerText = `(${filtered.length} из ${activeFindings.length})`;
    document.getElementById('toggle-filter-btn').classList.toggle(
        'active', isFilterBarOpen || docFilter !== 'all' || tagFilter !== 'all' || textQuery !== ''
    );

    if (filtered.length === 0) {
        list.innerHTML = '<p style="color: var(--text-muted); font-size: 13px; padding: 4px;">Ничего не найдено по выбранным фильтрам.</p>';
        return;
    }

    list.innerHTML = filtered.map((f) => {
        const idx = activeFindings.indexOf(f);
        const prefix = f.filename ? `[${escapeAttr(f.filename)}] ` : '';
        const tag = tagOf(f);
        return `
            <div class="finding-item" onclick="onFindingClickByIndex(${idx})">
                <div><strong>Стр. ${f.page}, стрк. ${f.line_id}:</strong> ${escapeHtml(f.title)}</div>
                <span class="badge badge-${tag}">${tag}</span>
            </div>`;
    }).join('');
}

function onFindingClickByIndex(index) {
    const f = activeFindings[index];
    if (!f) return;

    if (currentViewMode === 'pdf') setViewMode('text');

    document.getElementById('explanation-container').innerHTML = `
        <div class="explanation-card">
            <strong style="color: var(--primary);">${f.filename ? escapeHtml(f.filename) + ' — ' : ''}строка ${f.line_id} (стр. ${f.page})</strong><br><br>
            ${escapeHtml(f.explanation).replace(/\n/g, '<br>')}
        </div>`;

    document.querySelectorAll('.doc-line').forEach((el) => el.classList.remove('highlight'));

    let target = document.getElementById(`line-${f.file_id}-${f.line_id}`);
    if (!target) target = document.querySelector(`.doc-line[id$="-${f.line_id}"]`);

    if (target) {
        target.classList.add('highlight');
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}
