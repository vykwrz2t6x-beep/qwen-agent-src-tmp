/* Панели: изменение ширины/высоты мышью + drag&drop файлов */

function initResizers() {
    const leftPanel = document.querySelector('.left-panel');
    const rightPanel = document.querySelector('.right-panel');
    const findingsPanel = document.querySelector('.findings-panel');

    const resizerLeft = document.getElementById('resizer-left');
    const resizerRight = document.getElementById('resizer-right');
    const resizerCenter = document.getElementById('resizer-center');

    resizerLeft.addEventListener('mousedown', (e) => {
        e.preventDefault();
        resizerLeft.classList.add('active');
        const startX = e.clientX;
        const startWidth = leftPanel.offsetWidth;

        function onMouseMove(ev) {
            const w = startWidth + (ev.clientX - startX);
            if (w > 180 && w < 500) leftPanel.style.width = w + 'px';
        }
        function onMouseUp() {
            resizerLeft.classList.remove('active');
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
        }
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    });

    resizerRight.addEventListener('mousedown', (e) => {
        e.preventDefault();
        resizerRight.classList.add('active');
        const startX = e.clientX;
        const startWidth = rightPanel.offsetWidth;

        function onMouseMove(ev) {
            const w = startWidth - (ev.clientX - startX);
            if (w > 220 && w < 600) rightPanel.style.width = w + 'px';
        }
        function onMouseUp() {
            resizerRight.classList.remove('active');
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
        }
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    });

    resizerCenter.addEventListener('mousedown', (e) => {
        e.preventDefault();
        resizerCenter.classList.add('active');
        const startY = e.clientY;
        const startHeight = findingsPanel.offsetHeight;

        function onMouseMove(ev) {
            const h = startHeight - (ev.clientY - startY);
            if (h > 80 && h < 450) findingsPanel.style.height = h + 'px';
        }
        function onMouseUp() {
            resizerCenter.classList.remove('active');
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
        }
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    });
}

function initDropZone() {
    let dragCounter = 0;
    const overlay = document.getElementById('drop-overlay');

    window.addEventListener('dragenter', (e) => {
        e.preventDefault();
        dragCounter++;
        overlay.classList.add('active');
    });
    window.addEventListener('dragleave', (e) => {
        e.preventDefault();
        dragCounter--;
        if (dragCounter === 0) overlay.classList.remove('active');
    });
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', async (e) => {
        e.preventDefault();
        dragCounter = 0;
        overlay.classList.remove('active');
        const file = e.dataTransfer.files && e.dataTransfer.files[0];
        if (!file) return;
        if (file.name.toLowerCase().endsWith('.jur')) await processImportJurFile(file);
        else await processUploadFile(file);
    });
}
