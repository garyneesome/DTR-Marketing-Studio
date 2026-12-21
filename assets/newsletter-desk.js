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
    const tags = editor.querySelector('[data-dm-link-tags]');
    if (tags) {
        const destination = editor.elements.url;
        const label = tags.querySelector('[data-dm-link-label]');
        const apply = tags.querySelector('[data-dm-link-apply]');
        const undo = tags.querySelector('[data-dm-link-undo]');
        const notice = tags.querySelector('[data-dm-link-notice]');
        let change = null;
        tags.hidden = false;
        function addTags() {
            const originalURL = destination.value.trim();
            let parsed;
            try { parsed = new URL(originalURL); } catch (_) {}
            if (!parsed || !/^https:\/\//i.test(originalURL) || parsed.protocol !== 'https:' || parsed.username || parsed.password || /[\s\\]/.test(originalURL)) {
                notice.textContent = 'Enter a public HTTPS destination first.';
                destination.focus();
                return;
            }
            const names = Array.from(parsed.searchParams.keys(), name => name.toLowerCase());
            if (names.some(name => name.startsWith('utm_'))) {
                notice.textContent = 'This link already has campaign tags. They haven’t been changed.';
                return;
            }
            if (names.some(name => /^(?:x-amz-|x-goog-|token$|access_token$|signature$|sig$|preview$|preview_nonce$|_wpnonce$|key$|nonce$|auth$|expires$|policy$)/.test(name))) {
                notice.textContent = 'Use the public page address, not a private, signed or preview link.';
                return;
            }
            const rawLabel = label.value.trim();
            const slug = rawLabel.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
                .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
            if (!slug || /[@/:?&=#]/.test(rawLabel)) {
                notice.textContent = 'Enter a short campaign label, not an email address or a link.';
                label.focus();
                return;
            }
            // Leave the supplied path, query bytes, and fragment as entered.
            const hash = originalURL.indexOf('#');
            const base = hash < 0 ? originalURL : originalURL.slice(0, hash);
            const fragment = hash < 0 ? '' : originalURL.slice(hash);
            const suffix = 'utm_source=dtr-studio&utm_medium=email&utm_campaign=' + slug;
            const tagged = base + (base.includes('?') ? (/[?&]$/.test(base) ? '' : '&') : '?') + suffix + fragment;
            change = { originalURL, tagged };
            destination.value = tagged;
            update();
            undo.hidden = false;
            notice.textContent = 'Tags added. They’re saved when you save this draft.';
        }
        apply.addEventListener('click', addTags);
        label.addEventListener('keydown', event => {
            if (event.key === 'Enter' && !event.isComposing) {
                event.preventDefault();
                addTags();
            }
        });
        destination.addEventListener('input', () => {
            change = null;
            undo.hidden = true;
            notice.textContent = '';
        });
        undo.addEventListener('click', () => {
            if (!change || destination.value !== change.tagged) return;
            destination.value = change.originalURL;
            change = null;
            update();
            apply.focus({ preventScroll: true });
            undo.hidden = true;
            notice.textContent = 'Original link restored.';
        });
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
