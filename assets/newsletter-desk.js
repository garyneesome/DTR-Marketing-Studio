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
    const picture = preview.querySelector('[data-dm-preview-image]');
    const sourcePicture = editor.querySelector('[data-dm-image-source] img');
    const upload = editor.elements.email_image_upload;
    let uploadedFile = null;
    let uploadedURL = '';
    const link = preview.querySelector('[data-dm-link]');
    const linkState = editor.querySelector('[data-dm-link-state]');
    const imageState = editor.querySelector('.dm-image-editor summary small');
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
        if (linkState) linkState.textContent = editor.elements.url.value.trim() ? 'Added' : 'Optional';
        link.textContent = theme[1];
        if (picture && upload) {
            const file = upload.files[0] || null;
            if (file !== uploadedFile) {
                if (uploadedURL) URL.revokeObjectURL(uploadedURL);
                uploadedFile = file;
                uploadedURL = file && /^(image\/jpeg|image\/png)$/.test(file.type) && file.size <= 2000000
                    ? URL.createObjectURL(file) : '';
            }
            const src = uploadedURL || (!file && editor.elements.email_image_keep?.checked ? sourcePicture?.src : '');
            if (src) picture.src = src;
            else picture.removeAttribute('src');
            picture.hidden = !src;
            if (imageState) imageState.textContent = src ? 'Included' :
                (file || (!sourcePicture && imageState.dataset.missing === 'yes') ? 'Check image' : 'Optional');
            picture.alt = editor.elements.email_image_alt.value;
            const above = editor.elements.email_image_position.value !== 'below';
            if (above && picture.nextElementSibling !== body) body.before(picture);
            if (!above && body.nextElementSibling !== picture) body.after(picture);
        }
    }
    // Opening the starter never changes the form. Ask only before an action
    // that would navigate away from unsaved edits.
    const formState = () => JSON.stringify(Array.from(new FormData(editor), ([key, value]) =>
        [key, typeof value === 'string' ? value : [value.name, value.size, value.lastModified * !!value.name]]));
    const original = formState();
    function preserveEdits(event) {
        if (formState() !== original &&
            !window.confirm('Leave these unsaved edits? Your saved email will stay as it is. To keep your changes, choose Cancel, then Save for later.')) {
            event.preventDefault();
        }
    }
    document.querySelectorAll('[data-dm-starter]').forEach(starter => {
        starter.addEventListener('submit', preserveEdits);
    });
    document.addEventListener('click', event => {
        if (event.target.closest('.dm-nav a, .dm-steps a, [data-dm-leave], [data-dm-starter] a[href]') &&
            event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
            preserveEdits(event);
        }
    });
    if (imageState?.textContent === 'Check image') imageState.dataset.missing = 'yes';
    editor.addEventListener('invalid', event => {
        for (let container = event.target.closest('details'); container; container = container.parentElement?.closest('details')) {
            container.open = true;
        }
    }, true);
    editor.addEventListener('input', update);
    editor.addEventListener('change', update);
    update();
    preview.open = window.matchMedia('(min-width: 840px)').matches;
    preview.hidden = false;
})();
