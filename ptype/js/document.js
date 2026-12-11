/* Просмотр документа: текст с номерами строк, подсветка, вкладка PDF */

function setViewMode(mode) {
    currentViewMode = mode;
    document.getElementById('tab-text-view').classList.toggle('active', mode === 'text');
    document.getElementById('tab-pdf-view').classList.toggle('active', mode === 'pdf');

    const viewer = document.getElementById('doc-viewer');
    if (mode === 'pdf') {
        const selectedPdfFiles = currentFilesMeta.filter((f) => selectedFileIds.has(f.id) && f.is_pdf);
        const pdfsToRender = selectedPdfFiles.length > 0
            ? selectedPdfFiles
            : currentFilesMeta.filter((f) => f.is_pdf);

        if (pdfsToRender.length > 0) {
            viewer.innerHTML = pdfsToRender.map((pdf, idx) => `
                <div class="pdf-viewer-block">
                    <div class="doc-section-header">
                        📄 PDF ДОКУМЕНТ ${pdfsToRender.length > 1 ? (idx + 1) + ': ' : ''}${escapeAttr(pdf.filename)}
                    </div>
                    <iframe src="/api/file_raw/${pdf.id}" class="pdf-iframe"></iframe>
                </div>
            `).join('');
        } else {
            viewer.innerHTML = '<p style="color: var(--text-muted); text-align: center; margin-top: 60px;">Среди выбранных файлов нет PDF</p>';
        }
    } else {
        renderCombinedDocuments(lastSelectedDocsData);
    }
}

function renderCombinedDocuments(selectedDocs) {
    lastSelectedDocsData = selectedDocs || [];
    const container = document.getElementById('doc-viewer');
    const tabs = document.getElementById('view-mode-tabs');

    const hasPdf = (selectedDocs || []).some((d) => d.is_pdf);
    tabs.style.display = hasPdf ? 'flex' : 'none';

    if (currentViewMode === 'pdf' && hasPdf) {
        setViewMode('pdf');
        return;
    }

    if (!selectedDocs || selectedDocs.length === 0) {
        container.innerHTML = '<p style="color: var(--text-muted); text-align: center; margin-top: 60px;">Файлы не выбраны</p>';
        return;
    }

    let html = '';
    selectedDocs.forEach((doc, idx) => {
        html += '<div class="doc-block">';
        if (selectedDocs.length > 1) {
            html += `<div class="doc-section-header">📄 ДОКУМЕНТ ${idx + 1}: ${escapeAttr(doc.filename)}</div>`;
        }
        if (doc.lines && doc.lines.length > 0) {
            html += doc.lines.map((l) => `
                <div class="doc-line" id="line-${doc.id}-${l.id}">
                    <span class="line-num">${l.id}</span>
                    <span class="line-text">${escapeHtml(l.text)}</span>
                </div>`).join('');
        } else {
            html += '<p style="color: var(--text-muted); padding: 10px;">[Документ пуст]</p>';
        }
        html += '</div>';
    });

    container.innerHTML = html;
    container.scrollTop = 0;
}
