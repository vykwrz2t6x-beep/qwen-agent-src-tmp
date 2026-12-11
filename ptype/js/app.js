/* Общее состояние и запуск приложения */

let chatHistory = [];
let selectedFileIds = new Set();
let currentFilesMeta = [];
let activeFindings = [];
let hasActiveAnalysis = false;
let lastSelectedDocsData = [];
let currentViewMode = 'text';
let isFilterBarOpen = false;

function escapeHtml(text) {
    return String(text == null ? '' : text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function escapeAttr(text) {
    return escapeHtml(text).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

document.addEventListener('DOMContentLoaded', () => {
    initResizers();
    initDropZone();

    // в макете сразу показываем демо-файл, чтобы интерфейс был не пустой
    (async () => {
        const demo = new File(['Положение о закупке (демо)'], 'Положение_о_закупках_извлечение.txt', { type: 'text/plain' });
        const fd = new FormData();
        fd.append('file', demo);
        const res = await fetch('/api/upload', { method: 'POST', body: fd });
        const data = await res.json();
        currentFilesMeta = data.files;
        if (data.active_file_id) selectedFileIds.add(data.active_file_id);
        renderFileList(data.files);
        updateAnalyzeButtonText();
        updateDocFilterDropdown();
        lastSelectedDocsData = data.selected_docs;
        renderCombinedDocuments(data.selected_docs);
    })();
});
