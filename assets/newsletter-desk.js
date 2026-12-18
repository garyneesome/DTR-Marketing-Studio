(function () {
    const editor = document.querySelector('[data-dm-compose]');
    const preview = document.querySelector('[data-dm-live]');
    if (!editor || !preview) return;
    const themes = {
        music: ['Music releases', 'Listen now', '#a5f682'],
        shop: ['Merchandise & offers', 'Explore the shop', '#ffcb79'],
        education: ['Mentoring & education', 'Explore the programme', '#b8acff'],
        radio: ['Radio & events', 'Show details', '#80e5ee']
    };
    const topic = preview.querySelector('[data-dm-topic]');
    const subject = preview.querySelector('[data-dm-subject]');
    const body = preview.querySelector('[data-dm-body]');
    const link = preview.querySelector('[data-dm-link]');
    function update() {
        const name = editor.elements.topic.value;
        const theme = Object.hasOwn(themes, name) ? themes[name] : themes.music;
        preview.style.setProperty('--dm-accent', theme[2]);
        topic.textContent = name ? theme[0] : 'No audience chosen';
        subject.textContent = editor.elements.subject.value.trim() || 'Your subject line';
        body.textContent = editor.elements.body.value.trim() || 'Your email will appear here as you write.';
        let valid = false;
        try { valid = new URL(editor.elements.url.value).protocol === 'https:'; } catch (_) {}
        link.hidden = !valid;
        link.textContent = theme[1];
    }
    editor.addEventListener('input', update);
    editor.addEventListener('change', update);
    update();
    preview.hidden = false;
})();
