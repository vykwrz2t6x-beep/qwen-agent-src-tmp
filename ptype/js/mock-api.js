/* Мок-бэкенд: перехватывает /api/* и отдаёт демо-данные.
   Чтобы подключить реальный сервер — просто уберите этот файл из index.html. */
(function () {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const json = (data, status = 200) =>
        new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
    const blobResp = (text, type = 'application/json', name = '') => {
        const headers = { 'Content-Type': type };
        if (name) headers['Content-Disposition'] = `attachment; filename="${encodeURIComponent(name)}"`;
        return new Response(new Blob([text], { type }), { status: 200, headers });
    };

    const origFetch = window.fetch.bind(window);

    window.MockState = {
        files: [],          // {id, filename, is_pdf, has_analysis, lines}
        selectedIds: new Set(),
        findings: [],
        counter: 0,
    };

    function mkId() {
        MockState.counter += 1;
        return 'f' + MockState.counter;
    }

    function selectedDocs() {
        return MockState.files
            .filter((f) => MockState.selectedIds.has(f.id))
            .map((f) => ({
                id: f.id,
                filename: f.filename,
                is_pdf: f.is_pdf,
                lines: f.lines,
            }));
    }

    function filesMeta() {
        return MockState.files.map((f) => ({
            id: f.id,
            filename: f.filename,
            is_pdf: f.is_pdf,
            has_analysis: !!f.has_analysis,
        }));
    }

    window.fetch = async function (url, opts = {}) {
        const u = String(url || '');
        if (!u.startsWith('/api/') && u !== '/logout') return origFetch(url, opts);
        const method = (opts.method || 'GET').toUpperCase();

        /* ---------- загрузка файла ---------- */
        if (u === '/api/upload' && method === 'POST') {
            await sleep(700);
            const file = opts.body.get ? opts.body.get('file') : null;
            const name = file ? file.name : 'документ.txt';
            const isPdf = /\.pdf$/i.test(name);
            const lines = JSON.parse(JSON.stringify(isPdf ? DEMO_LINES.dogovor : DEMO_LINES.polozhenie));
            const id = mkId();
            MockState.files.push({ id, filename: name, is_pdf: isPdf, has_analysis: false, lines });
            const wasEmpty = MockState.files.length === 1;
            if (wasEmpty) MockState.selectedIds.add(id);
            return json({
                files: filesMeta(),
                active_file_id: id,
                selected_docs: selectedDocs(),
            });
        }

        /* ---------- документы для просмотра ---------- */
        if (u === '/api/get_docs' && method === 'POST') {
            await sleep(150);
            return json({ selected_docs: selectedDocs() });
        }

        /* ---------- удаление файла ---------- */
        if (u === '/api/delete_file' && method === 'POST') {
            await sleep(200);
            const body = JSON.parse(opts.body || '{}');
            MockState.files = MockState.files.filter((f) => f.id !== body.file_id);
            MockState.selectedIds.delete(body.file_id);
            MockState.findings = MockState.findings.filter((f) => f.file_id !== body.file_id);
            return json({ files: filesMeta(), selected_docs: selectedDocs() });
        }

        /* ---------- анализ ---------- */
        if (u === '/api/analyze' && method === 'POST') {
            await sleep(1700);
            const body = JSON.parse(opts.body || '{}');
            const ids = body.file_ids || [];
            MockState.files.forEach((f) => { if (ids.includes(f.id)) f.has_analysis = true; });
            MockState.findings = buildFindings(ids);
            return json({
                files: filesMeta(),
                findings: MockState.findings,
                selected_docs: selectedDocs(),
            });
        }

        /* ---------- чат ---------- */
        if (u === '/api/chat' && method === 'POST') {
            await sleep(900);
            const body = JSON.parse(opts.body || '{}');
            const q = (body.message || '').toLowerCase();
            let reply = DEMO_REPLIES[0];
            if (q.includes('пен') || q.includes('неустойк')) reply = DEMO_REPLIES[1];
            else if (q.includes('отчёт') || q.includes('отчет') || q.includes('документ')) reply = DEMO_REPLIES[2];
            else if (q.includes('риск') || q.includes('проблем')) reply = DEMO_REPLIES[3];
            return json({ reply });
        }

        /* ---------- выгрузка проекта .jur ---------- */
        if (u === '/api/export_project' && method === 'POST') {
            await sleep(400);
            const body = JSON.parse(opts.body || '{}');
            const project = {
                format: 'ptype-project',
                version: 1,
                saved_at: new Date().toISOString(),
                prompt: body.prompt || '',
                selected_file_ids: body.selected_file_ids || [],
                chat_history: body.chat_history || [],
                findings: MockState.findings,
                files: MockState.files.map((f) => ({
                    id: f.id, filename: f.filename, is_pdf: f.is_pdf,
                    has_analysis: !!f.has_analysis, lines: f.lines,
                })),
            };
            return blobResp(JSON.stringify(project, null, 2), 'application/json', body.filename || 'project.jur');
        }

        /* ---------- импорт проекта .jur ---------- */
        if (u === '/api/import_project' && method === 'POST') {
            await sleep(500);
            try {
                const file = opts.body.get('file');
                const text = await file.text();
                const p = JSON.parse(text);
                MockState.files = (p.files || []).map((f) => ({
                    id: f.id, filename: f.filename, is_pdf: !!f.is_pdf,
                    has_analysis: !!f.has_analysis, lines: f.lines || [],
                }));
                MockState.findings = p.findings || [];
                return json({
                    files: filesMeta(),
                    selected_file_ids: p.selected_file_ids || [],
                    chat_history: p.chat_history || [],
                    prompt: p.prompt || '',
                    selected_docs: (p.selected_file_ids || [])
                        .map((id) => MockState.files.find((f) => f.id === id))
                        .filter(Boolean)
                        .map((f) => ({ id: f.id, filename: f.filename, is_pdf: f.is_pdf, lines: f.lines })),
                    findings: MockState.findings,
                });
            } catch (e) {
                return json({ error: 'Не удалось прочитать .jur: ' + e.message });
            }
        }

        /* ---------- «скачивание» документа из чата ---------- */
        if (u === '/api/export_docx' && method === 'POST') {
            await sleep(300);
            const body = JSON.parse(opts.body || '{}');
            return blobResp(body.content || '', 'text/plain;charset=utf-8', body.filename || 'document.txt');
        }

        /* ---------- вкладка «Оригиналы PDF» ---------- */
        if (u.startsWith('/api/file_raw/')) {
            return new Response(
                `<html><body style="font-family:system-ui;padding:40px;color:#2d6a4f;background:#f3f6f3">
                   <h3>PDF-просмотр</h3>
                   <p style="color:#5e655f">В макете без бэкенда оригинал PDF не отдаётся.<br>
                   На рабочем сервере здесь будет сам документ (iframe).</p>
                 </body></html>`,
                { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
            );
        }

        if (u === '/logout') {
            await sleep(200);
            alert('Макет: выход из аккаунта недоступен (нет бэкенда).');
            return json({ ok: true });
        }

        return json({ error: 'not found in mock: ' + u }, 404);
    };

    /* ---------- генератор находок ---------- */
    function buildFindings(ids) {
        const out = [];
        ids.forEach((id) => {
            const f = MockState.files.find((x) => x.id === id);
            if (!f) return;
            DEMO_FINDINGS.forEach((tpl) => {
                if (tpl.forPdf !== !!f.is_pdf) return;
                out.push({
                    ...tpl,
                    file_id: f.id,
                    filename: f.filename,
                    line_id: Math.min(tpl.line_id, (f.lines || []).length),
                });
            });
        });
        return out;
    }
})();
