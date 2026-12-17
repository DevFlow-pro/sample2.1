// ============ ОТЗЫВЫ ============
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwRwsqsluwAaZfEji7cVYTGhp-50zK-dH_ywpBAhZS2WALYtKumNcllDD924HRfqzfB/exec";

// Ключи localStorage
const DEVICE_ID_STORAGE_KEY = 'site_reviews_device_id_v1';
const DEVICE_RATE_STORAGE_KEY = 'site_reviews_device_rate_v1';
const OWNER_TOKENS_STORAGE_KEY = 'site_reviews_owner_tokens_v1';
const ADMIN_TOKEN_STORAGE_KEY = 'site_reviews_admin_token_v1';
const AUTHOR_NAME_STORAGE_KEY = 'my_review_author';

// Лимиты и антиспам (привязаны к deviceId)
const NEW_REVIEW_COOLDOWN_MS = 60 * 1000; // 1 минута (60 сек.) между новыми отзывами
const SPAM_BATCH_SIZE = 10;               // Каждые 10 отзывов подряд -> прогрессивный бан
const BASE_BAN_MINUTES = 5;               // 5 -> 10 -> 20 -> 40 мин.
const SERIES_RESET_MS = 30 * 60 * 1000;   // Сброс серии после 30 минут покоя

// Полный список запрещённых слов (RU / EN / KK + однозначные оскорбления)
// Короткие слова (<= 3 символов) проверяются только по точному совпадению слова,
// длинные корни (>= 4 символов) — по вхождению в слово и в «склеенный» текст.
const badWords = [
    // Казахские явные маты
    'қотақ', 'котак', 'қотақбас', 'котакбас', 'қотақбасы', 'котакбасы',
    'құйғақ', 'куйгак', 'жезөкше', 'жезокше',
    'сасық', 'сасык', 'сисек', 'сігейін', 'сигейин', 'сігу', 'сигу',
    'қобын', 'кобын', 'амшық', 'амшык',

    // Русские явные корни и формы
    'хуй', 'хуя', 'хую', 'хуем', 'хуе', 'хуев', 'хуях', 'хуями',
    'хуйн', 'хуйня', 'хуйню', 'хуйней', 'хуйне',
    'охуе', 'ахуе', 'захуе', 'похуе', 'ныхуя', 'нихуя', 'нахуя', 'нахуй', 'похуй',
    'хуесос', 'хуепл', 'хуеверт', 'хуило', 'хуйло', 'уебан', 'уебок',
    'хует', 'хуёв',

    'пизд', 'писд', 'пезд',
    'пизда', 'пизды', 'пизде', 'пизду', 'пиздой',
    'пиздец', 'пиздеж', 'пиздеть', 'пиздит', 'пиздил', 'пиздят',
    'спиздил', 'отпизди', 'пиздюк', 'пездюк', 'пиздабол',

    'ебать', 'ебал', 'ебаный', 'ебана', 'ебану', 'ебнуть', 'ебнулся', 'еблан', 'ебло', 'ебало',
    'выеб', 'заеб', 'поеб', 'наеб', 'уеб', 'перееб', 'проеб', 'доеб', 'съеб', 'разъеб',

    'блять', 'блядь', 'бляд', 'блядина', 'бляду', 'блядо', 'блядск', 'бляди',

    'сука', 'суки', 'суку', 'суке', 'сукой', 'сучка', 'сучкам', 'сучками', 'сучара',

    'мраз', 'мразот', 'мрази', 'мразь',

    'шлюх', 'шлюха', 'шлюхи', 'шлюху', 'шлюшку', 'проститут',

    'гондон', 'гандон', 'гондоны', 'гандоны',

    'мудак', 'мудила', 'мудило', 'муди', 'мудачь',

    'дерьм', 'дерьмо', 'дерьме', 'дерьмом',
    'говн', 'говно', 'говна', 'говну', 'говне', 'говном', 'говен', 'гавно', 'гавна',

    'сран', 'срать', 'срань', 'срал', 'серут', 'посрал', 'обоср', 'засран',

    'чмыр', 'чмошник', 'чмошн',

    'пидор', 'пидар', 'педик', 'пидорас', 'пидарас', 'педераст',

    'залуп', 'залупа',
    'мудо', 'елда', 'елдын',
    'дроч', 'дрочить', 'дрочил', 'задрот',

    // Английские маты
    'fuck', 'fuk', 'fcking', 'fucker', 'motherfucker', 'fucked', 'fucking',
    'shit', 'sht', 'shitty', 'bullshit',
    'bitch', 'btch', 'bitches',
    'asshole', 'dumbass', 'jackass',
    'dick', 'dickhead', 'cock', 'cocksucker',
    'whore', 'slut', 'cunt', 'pussy',
    'nigga', 'nigger',
    'faggot', 'retard',

    // Оскорбления / ксенофобия / упоминания родных в оскорбительном ключе
    'чурка', 'чурки', 'чурок',
    'ниггер', 'нигер',
    'узкоглаз', 'черножоп', 'косоглаз',
    'пидорс',
    'фашист', 'нацист', 'нацик',
    'педофил',
    'мамку', 'мамаш', 'твою мать', 'ебал мать', 'мать ебал'
];

function normalizeText(text) {
    if (!text) return '';
    return String(text).toLowerCase()
        .replace(/a/g, 'а').replace(/b/g, 'в').replace(/c/g, 'с').replace(/d/g, 'д')
        .replace(/e/g, 'е').replace(/f/g, 'ф').replace(/g/g, 'г').replace(/h/g, 'н')
        .replace(/i/g, 'и').replace(/j/g, 'й').replace(/k/g, 'к').replace(/l/g, 'л')
        .replace(/m/g, 'м').replace(/n/g, 'п').replace(/o/g, 'о').replace(/p/g, 'р')
        .replace(/q/g, 'к').replace(/r/g, 'р').replace(/s/g, 'с').replace(/t/g, 'т')
        .replace(/u/g, 'у').replace(/v/g, 'в').replace(/w/g, 'в').replace(/x/g, 'х')
        .replace(/y/g, 'у').replace(/z/g, 'з')
        .replace(/\$/g, 'с')
        .replace(/[¥₸Ұ]/g, 'у')
        .replace(/[€£]/g, 'е')
        .replace(/@/g, 'а')
        .replace(/#/g, 'ш')
        .replace(/[!|]/g, 'и')
        .replace(/0/g, 'о').replace(/1/g, 'и').replace(/3/g, 'з').replace(/4/g, 'ч')
        .replace(/5/g, 'с').replace(/6/g, 'б').replace(/7/g, 'т').replace(/8/g, 'в').replace(/9/g, 'я')
        .replace(/ё/g, 'е');
}

function stripNonLetters(text) {
    if (!text) return '';
    return String(text).replace(/[^a-zа-яёқғңөұүһіә]/g, '');
}

function containsBadWords(text) {
    if (!text) return false;

    const normalized = normalizeText(text);

    const words = normalized.match(/[a-zа-яёқғңөұүһіә]+/g);
    if (words) {
        for (const rawWord of words) {
            const w = stripNonLetters(rawWord);
            if (!w) continue;
            for (const bw of badWords) {
                const normBw = normalizeText(bw);
                if (normBw.length <= 3) {
                    if (w === normBw) return true;
                } else {
                    if (w.includes(normBw)) return true;
                }
            }
        }
    }

    const glued = normalized.replace(/[^a-zа-яёқғңөұүһіә]/g, '');
    if (glued) {
        for (const bw of badWords) {
            const normBw = normalizeText(bw);
            if (normBw.length >= 4 && glued.includes(normBw)) return true;
        }
    }

    return false;
}

// ============ РАБОТА С УСТРОЙСТВОМ И ТОКЕНАМИ ============

function getOrCreateDeviceId() {
    let deviceId = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (!deviceId || !/^dev_[a-zA-Z0-9_-]{8,}$/.test(deviceId)) {
        let randomPart = '';
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
            randomPart = window.crypto.randomUUID().replace(/-/g, '');
        } else {
            randomPart = Date.now().toString(36) + Math.random().toString(36).slice(2, 14);
        }
        deviceId = `dev_${randomPart}`;
        localStorage.setItem(DEVICE_ID_STORAGE_KEY, deviceId);
    }
    return deviceId;
}

function getDeviceRateState() {
    const defaultState = {
        lastSubmitMs: 0,
        streakCount: 0,
        banLevel: 0,
        banUntilMs: 0
    };
    try {
        const raw = localStorage.getItem(DEVICE_RATE_STORAGE_KEY);
        if (!raw) return defaultState;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
            return Object.assign(defaultState, parsed);
        }
    } catch (_) {}
    return defaultState;
}

function saveDeviceRateState(state) {
    try {
        localStorage.setItem(DEVICE_RATE_STORAGE_KEY, JSON.stringify({
            lastSubmitMs: Number(state.lastSubmitMs) || 0,
            streakCount: Number(state.streakCount) || 0,
            banLevel: Number(state.banLevel) || 0,
            banUntilMs: Number(state.banUntilMs) || 0
        }));
    } catch (_) {}
}

function formatRemainingTime(ms) {
    const totalSec = Math.max(1, Math.ceil(ms / 1000));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    if (min > 0 && sec > 0) return `${min} мин. ${sec} сек.`;
    if (min > 0) return `${min} мин.`;
    return `${sec} сек.`;
}

function checkClientDeviceRateLimit() {
    const now = Date.now();
    const state = getDeviceRateState();

    if (state.banUntilMs && now < state.banUntilMs) {
        return {
            ok: false,
            message: `Слишком много отзывов подряд с этого устройства. Попробуйте снова через ${formatRemainingTime(state.banUntilMs - now)}.`
        };
    }

    if (state.lastSubmitMs && (now - state.lastSubmitMs) < NEW_REVIEW_COOLDOWN_MS) {
        const cooldownUntilMs = state.lastSubmitMs + NEW_REVIEW_COOLDOWN_MS;
        return {
            ok: false,
            message: `Подождите ${formatRemainingTime(cooldownUntilMs - now)} перед отправкой следующего отзыва.`
        };
    }

    const lastActivityRef = Math.max(state.lastSubmitMs || 0, state.banUntilMs || 0);
    if (lastActivityRef > 0 && (now - lastActivityRef) > SERIES_RESET_MS) {
        saveDeviceRateState({
            lastSubmitMs: state.lastSubmitMs,
            streakCount: 0,
            banLevel: 0,
            banUntilMs: 0
        });
    }

    return { ok: true };
}

function getOwnerTokensMap() {
    try {
        const raw = localStorage.getItem(OWNER_TOKENS_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (_) {
        return {};
    }
}

function saveOwnerToken(rowId, ownerToken) {
    if (!rowId || !ownerToken) return;
    const map = getOwnerTokensMap();
    map[String(rowId)] = String(ownerToken);
    try {
        localStorage.setItem(OWNER_TOKENS_STORAGE_KEY, JSON.stringify(map));
    } catch (_) {}
}

function removeOwnerToken(rowId) {
    if (!rowId) return;
    const map = getOwnerTokensMap();
    delete map[String(rowId)];
    try {
        localStorage.setItem(OWNER_TOKENS_STORAGE_KEY, JSON.stringify(map));
    } catch (_) {}
}

function getOwnerTokenForReview(rowId) {
    const map = getOwnerTokensMap();
    return map[String(rowId)] || '';
}

function getAdminToken() {
    return (localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) || '').trim();
}

function setAdminToken(token) {
    if (token) {
        localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, String(token).trim());
    } else {
        localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
}

// ============ ИНИЦИАЛИЗАЦИЯ НА ОДНОСТРАНИЧНИКЕ ============

document.addEventListener('DOMContentLoaded', function() {
    const reviewsListEl = document.getElementById('reviewsList');
    const reviewForm = document.getElementById('reviewForm');

    if (!reviewsListEl && !reviewForm) return;

    const deviceId = getOrCreateDeviceId();

    const stars = document.querySelectorAll('#starContainer span');
    const ratingInput = document.getElementById('reviewRating');
    const authorField = document.getElementById('reviewAuthor');
    const textField = document.getElementById('reviewText');
    const profanityErrorBox = document.getElementById('profanityError');
    const submitBtn = document.getElementById('submitBtn');

    const savedAuthor = localStorage.getItem(AUTHOR_NAME_STORAGE_KEY);
    if (savedAuthor && authorField) {
        authorField.value = savedAuthor;
    }

    function updateStars(val, container = stars) {
        const numVal = Number(val) || 5;
        container.forEach(s => {
            if (Number(s.getAttribute('data-value')) <= numVal) {
                s.classList.add('active');
            } else {
                s.classList.remove('active');
            }
        });
    }

    if (stars.length > 0) {
        updateStars(ratingInput ? ratingInput.value : 5, stars);
        stars.forEach(star => {
            star.addEventListener('click', () => {
                const val = star.getAttribute('data-value');
                if (ratingInput) ratingInput.value = val;
                updateStars(val, stars);
            });
        });
    }

    const modalStars = document.querySelectorAll('#modalStarContainer span');
    const editRatingInput = document.getElementById('editReviewRating');
    if (modalStars.length > 0) {
        modalStars.forEach(star => {
            star.addEventListener('click', () => {
                const val = star.getAttribute('data-value');
                if (editRatingInput) editRatingInput.value = val;
                updateStars(val, modalStars);
            });
        });
    }

    function ensureHoneypotField() {
        if (!reviewForm) return null;
        let hp = reviewForm.querySelector('input[name="website"]');
        if (!hp) {
            hp = document.createElement('input');
            hp.type = 'text';
            hp.name = 'website';
            hp.id = 'reviewWebsiteHp';
            hp.tabIndex = -1;
            hp.autocomplete = 'off';
            hp.setAttribute('aria-hidden', 'true');
            hp.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;';
            reviewForm.appendChild(hp);
        }
        return hp;
    }
    const honeypotInput = ensureHoneypotField();

    function updateAdminBannerUI() {
        const isAdmin = Boolean(getAdminToken());
        const reviewsSection = document.querySelector('#reviews .reviews-section') || document.querySelector('.reviews-section');
        if (!reviewsSection) return;

        let banner = document.getElementById('adminModeBanner');
        if (!isAdmin) {
            if (banner) banner.remove();
            return;
        }

        if (!banner) {
            banner = document.createElement('div');
            banner.id = 'adminModeBanner';
            banner.className = 'admin-mode-banner';
            banner.innerHTML = `
                <div class="admin-mode-banner-info">
                    <span class="admin-mode-badge">🛡️ Режим администратора активен</span>
                    <span class="admin-mode-hint">Вы можете отвечать на отзывы и удалять любые записи.</span>
                </div>
                <button type="button" id="adminLogoutBtn" class="admin-logout-btn">Выйти</button>
            `;
            const headerRow = reviewsSection.querySelector('.reviews-header-row');
            if (headerRow) {
                headerRow.insertAdjacentElement('afterend', banner);
            } else {
                reviewsSection.insertAdjacentElement('afterbegin', banner);
            }

            const logoutBtn = banner.querySelector('#adminLogoutBtn');
            if (logoutBtn) {
                logoutBtn.addEventListener('click', async () => {
                    setAdminToken('');
                    updateAdminBannerUI();
                    showReviewStatus('Вы вышли из режима администратора.', 'success');
                    await renderReviews();
                });
            }
        }
    }

    async function verifyAdminSessionOnLoad() {
        const token = getAdminToken();
        if (!token) {
            updateAdminBannerUI();
            return false;
        }

        updateAdminBannerUI();

        try {
            const response = await fetch(WEB_APP_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({
                    action: 'checkAdminSession',
                    adminToken: token
                })
            });
            const result = await response.json();
            if (result && result.status === 'admin_valid') {
                updateAdminBannerUI();
                return true;
            } else {
                setAdminToken('');
                updateAdminBannerUI();
                showReviewStatus('Сессия администратора истекла. Выполните вход повторно.', 'error');
                return false;
            }
        } catch (err) {
            console.warn('Не удалось проверить сессию администратора:', err);
            return Boolean(getAdminToken());
        }
    }

    function showReviewStatus(message, type = 'success') {
        const targetList = document.getElementById('reviewsList');
        if (!targetList) return;

        let statusBox = document.getElementById('reviewsStatusMessage');
        if (!statusBox) {
            statusBox = document.createElement('div');
            statusBox.id = 'reviewsStatusMessage';
            statusBox.className = 'reviews-status-message';
            targetList.insertAdjacentElement('beforebegin', statusBox);
        }

        statusBox.className = `reviews-status-message ${type}`;
        statusBox.innerHTML = '';

        const msgSpan = document.createElement('span');
        msgSpan.textContent = message;

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'close-status-btn';
        closeBtn.textContent = '×';
        closeBtn.addEventListener('click', () => statusBox.remove());

        statusBox.appendChild(msgSpan);
        statusBox.appendChild(closeBtn);
    }

    async function fetchReviews() {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 12000);
        try {
            const response = await fetch(`${WEB_APP_URL}?action=get`, { signal: controller.signal });
            clearTimeout(timeoutId);
            const data = await response.json();
            return Array.isArray(data) ? data : [];
        } catch (error) {
            clearTimeout(timeoutId);
            console.error('Ошибка загрузки отзывов:', error);
            const list = document.getElementById('reviewsList');
            if (list) {
                list.innerHTML = '<div class="no-reviews-msg">Не удалось загрузить отзывы. Обновите страницу.</div>';
            }
            return [];
        }
    }

    function formatReviewDate(isoString) {
        if (!isoString) return '';
        const d = new Date(isoString);
        if (Number.isNaN(d.getTime())) return '';
        return d.toLocaleDateString('ru-RU', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    }

    let loadedReviewsMap = new Map();

    async function renderReviews() {
        const list = document.getElementById('reviewsList');
        const summaryStars = document.getElementById('summaryStars');
        const summaryCount = document.getElementById('summaryCount');
        if (!list) return;

        const reviews = await fetchReviews();
        const isAdmin = Boolean(getAdminToken());
        const ownerTokensMap = getOwnerTokensMap();

        loadedReviewsMap = new Map();
        reviews.forEach(rev => {
            if (rev && rev.rowId) {
                loadedReviewsMap.set(String(rev.rowId), rev);
            }
        });

        list.innerHTML = '';

        if (reviews.length === 0) {
            list.innerHTML = '<div class="no-reviews-msg">Отзывов пока нет. Будьте первыми!</div>';
            if (summaryStars) summaryStars.textContent = '★★★★★';
            if (summaryCount) summaryCount.textContent = '(0 отзывов)';
            return;
        }

        let totalScore = 0;
        reviews.forEach(rev => totalScore += Number(rev.rating || 5));
        const avgRating = (totalScore / reviews.length).toFixed(1);
        const fullStarsCount = Math.round(totalScore / reviews.length);
        if (summaryStars) summaryStars.textContent = '★'.repeat(fullStarsCount) + '☆'.repeat(5 - fullStarsCount);
        if (summaryCount) summaryCount.textContent = `(${reviews.length} ${getDeclension(reviews.length)}) — ${avgRating} / 5`;

        reviews.forEach((rev) => {
            const rowId = String(rev.rowId || '');
            const card = document.createElement('div');
            card.className = 'review-card';
            card.dataset.rowId = rowId;

            const safeRating = Math.min(5, Math.max(1, Number(rev.rating) || 5));
            const starsHtml = '★'.repeat(safeRating) + '☆'.repeat(5 - safeRating);
            const dateStr = formatReviewDate(rev.createdAt);
            const isOwner = Boolean(rowId && ownerTokensMap[rowId]);

            let actionsHtml = '';
            if (isAdmin) {
                const replyLabel = rev.adminReply ? 'Изменить ответ' : 'Ответить';
                actionsHtml += `
                    <button type="button" class="action-btn reply-admin-btn" data-action="reply" data-row-id="${escapeAttr(rowId)}">${replyLabel}</button>
                    <button type="button" class="action-btn delete-btn" data-action="delete" data-row-id="${escapeAttr(rowId)}">Удалить</button>
                `;
            } else if (isOwner) {
                actionsHtml += `
                    <button type="button" class="action-btn edit-btn" data-action="edit" data-row-id="${escapeAttr(rowId)}">Редактировать</button>
                    <button type="button" class="action-btn delete-btn" data-action="delete" data-row-id="${escapeAttr(rowId)}">Удалить</button>
                `;
            }

            if (actionsHtml) {
                actionsHtml = `<div class="review-actions">${actionsHtml}</div>`;
            }

            let adminReplyHtml = '';
            if (rev.adminReply) {
                adminReplyHtml = `
                    <div class="playmarket-reply-box">
                        <div class="playmarket-reply-header">
                            <span class="playmarket-reply-author">Администратор</span>
                        </div>
                        <div class="playmarket-reply-text">${escapeHtml(rev.adminReply)}</div>
                    </div>
                `;
            }

            const ownerBadgeHtml = isOwner ? '<span class="review-owner-badge">Ваш отзыв</span>' : '';
            const dateHtml = dateStr ? `<span class="review-card-date">${escapeHtml(dateStr)}</span>` : '';

            card.innerHTML = `
                <div class="review-card-header">
                    <span class="review-author-name">${escapeHtml(rev.author)}${ownerBadgeHtml}</span>
                    <div class="review-header-meta">
                        ${dateHtml}
                        <span class="review-card-stars">${starsHtml}</span>
                    </div>
                </div>
                <div class="review-card-text">${escapeHtml(rev.text)}</div>
                ${adminReplyHtml}
                ${actionsHtml}
            `;

            list.appendChild(card);
        });
    }

    if (reviewsListEl) {
        reviewsListEl.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-action][data-row-id]');
            if (!btn) return;

            const action = btn.getAttribute('data-action');
            const rowId = btn.getAttribute('data-row-id');
            const rev = loadedReviewsMap.get(rowId);

            if (action === 'reply') {
                openAdminReplyModal(rowId, rev ? rev.adminReply : '');
            } else if (action === 'edit') {
                if (!rev) return;
                openEditModal(rowId, rev.author || '', rev.text || '', rev.rating || 5);
            } else if (action === 'delete') {
                removeReview(rowId);
            }
        });
    }

    function getDeclension(number) {
        const n = Math.abs(number) % 100;
        const n1 = n % 10;
        if (n > 10 && n < 20) return 'отзывов';
        if (n1 > 1 && n1 < 5) return 'отзыва';
        if (n1 === 1) return 'отзыв';
        return 'отзывов';
    }

   function escapeHtml(text) {
    if (!text) return '';
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(text).replace(/[&<>"']/g, function(m) { return map[m]; });
}

    function escapeAttr(text) {
    if (!text) return '';
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

    if (reviewForm) {
        reviewForm.addEventListener('submit', async function(e) {
            e.preventDefault();

            const authorVal = authorField ? authorField.value.trim() : '';
            const textVal = textField ? textField.value.trim() : '';
            const rating = ratingInput ? (parseInt(ratingInput.value, 10) || 5) : 5;
            const websiteHp = honeypotInput ? honeypotInput.value.trim() : '';

            if (!authorVal || !textVal) return;

            if (websiteHp !== '') {
                reviewForm.reset();
                return;
            }

            if (containsBadWords(authorVal) || containsBadWords(textVal)) {
                if (profanityErrorBox) profanityErrorBox.style.display = 'block';
                return;
            } else if (profanityErrorBox) {
                profanityErrorBox.style.display = 'none';
            }

            const rateCheck = checkClientDeviceRateLimit();
            if (!rateCheck.ok) {
                showReviewStatus(rateCheck.message, 'error');
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Отправка...';
            }

            try {
                const response = await fetch(WEB_APP_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify({
                        action: 'save',
                        author: authorVal,
                        text: textVal,
                        rating: rating,
                        deviceId: deviceId,
                        website: websiteHp
                    })
                });

                const result = await response.json();

                if (result.status === 'admin_success' && result.adminToken) {
                    setAdminToken(result.adminToken);
                    updateAdminBannerUI();
                    showReviewStatus(result.message || 'Режим администратора успешно активирован!', 'success');

                    reviewForm.reset();
                    if (ratingInput) ratingInput.value = 5;
                    updateStars(5, stars);
                    await renderReviews();
                    return;
                }

                if (result.status === 'success') {
                    if (result.rowId && result.ownerToken) {
                        saveOwnerToken(result.rowId, result.ownerToken);
                    }

                    if (result.rateState && typeof result.rateState === 'object') {
                        saveDeviceRateState(result.rateState);
                    } else {
                        const prev = getDeviceRateState();
                        const now = Date.now();
                        const nextStreak = (prev.streakCount || 0) + 1;
                        let nextBanLevel = prev.banLevel || 0;
                        let nextBanUntil = 0;
                        if (nextStreak % SPAM_BATCH_SIZE === 0) {
                            nextBanLevel += 1;
                            const banMin = BASE_BAN_MINUTES * Math.pow(2, nextBanLevel - 1);
                            nextBanUntil = now + banMin * 60 * 1000;
                        }
                        saveDeviceRateState({
                            lastSubmitMs: now,
                            streakCount: nextStreak,
                            banLevel: nextBanLevel,
                            banUntilMs: nextBanUntil
                        });
                    }

                    localStorage.setItem(AUTHOR_NAME_STORAGE_KEY, authorVal);

                    const currentRate = getDeviceRateState();
                    if (currentRate.banUntilMs && currentRate.banUntilMs > Date.now()) {
                        const banDurationText = formatRemainingTime(currentRate.banUntilMs - Date.now());
                        showReviewStatus(
                            `✅ Отзыв опубликован! Вы отправили ${SPAM_BATCH_SIZE} отзывов подряд — следующий отзыв с этого устройства будет доступен через ${banDurationText}.`,
                            'success'
                        );
                    } else {
                        showReviewStatus('✅ Отзыв успешно опубликован!', 'success');
                    }

                    reviewForm.reset();
                    if (authorField) authorField.value = authorVal;
                    if (ratingInput) ratingInput.value = 5;
                    updateStars(5, stars);

                    await renderReviews();
                } else {
                    const prev = getDeviceRateState();
                    const syncedState = { ...prev };
                    let hasRateSync = false;

                    if (typeof result.banUntilMs === 'number' && result.banUntilMs > 0) {
                        syncedState.banUntilMs = result.banUntilMs;
                        hasRateSync = true;
                    }
                    if (typeof result.cooldownUntilMs === 'number' && result.cooldownUntilMs > 0) {
                        syncedState.lastSubmitMs = result.cooldownUntilMs - NEW_REVIEW_COOLDOWN_MS;
                        hasRateSync = true;
                    }
                    if (typeof result.banLevel === 'number') {
                        syncedState.banLevel = result.banLevel;
                        hasRateSync = true;
                    }
                    if (typeof result.streakCount === 'number') {
                        syncedState.streakCount = result.streakCount;
                        hasRateSync = true;
                    }
                    if (hasRateSync) {
                        saveDeviceRateState(syncedState);
                    }

                    showReviewStatus(result.message || 'Не удалось отправить отзыв.', 'error');
                }
            } catch (error) {
                console.error('Ошибка отправки:', error);
                showReviewStatus('Ошибка соединения при отправке. Обновите страницу и проверьте список отзывов.', 'error');
                await renderReviews();
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Оставить отзыв';
                }
            }
        });
    }

    window.removeReview = async function(rowId) {
        if (!rowId) return;
        if (!confirm('Вы уверены, что хотите удалить этот отзыв?')) return;

        const adminToken = getAdminToken();
        const ownerToken = getOwnerTokenForReview(rowId);

        try {
            const response = await fetch(WEB_APP_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({
                    action: 'delete',
                    rowId: rowId,
                    adminToken: adminToken,
                    ownerToken: ownerToken
                })
            });
            const result = await response.json();
            if (result.status === 'success') {
                removeOwnerToken(rowId);
                showReviewStatus('Отзыв успешно удалён.', 'success');
                await renderReviews();
            } else {
                if (result.message && result.message.toLowerCase().includes('сессия')) {
                    setAdminToken('');
                    updateAdminBannerUI();
                }
                showReviewStatus(result.message || 'Ошибка удаления отзыва.', 'error');
            }
        } catch (e) {
            showReviewStatus('Ошибка соединения при удалении. Обновите страницу и попробуйте снова.', 'error');
        }
    };

    window.openAdminReplyModal = function(rowId, existingReply = '') {
        const modal = document.getElementById('adminModal');
        if (!modal) return;

        const titleEl = document.getElementById('modalTitle');
        const modeEl = document.getElementById('modalMode');
        const authorWrap = document.getElementById('editAuthorWrapper');
        const ratingWrap = document.getElementById('editRatingWrapper');
        const rowIdEl = document.getElementById('replyRowId');
        const textEl = document.getElementById('adminModalText');
        const errEl = document.getElementById('modalProfanityError');

        if (titleEl) titleEl.textContent = 'Ответ администратора';
        if (modeEl) modeEl.value = 'reply';
        if (authorWrap) authorWrap.style.display = 'none';
        if (ratingWrap) ratingWrap.style.display = 'none';
        if (rowIdEl) rowIdEl.value = rowId;
        if (textEl) {
            textEl.placeholder = 'Введите ответ администратора...';
            textEl.value = existingReply || '';
        }
        if (errEl) errEl.style.display = 'none';

        modal.classList.add('active');
    };

    window.openEditModal = function(rowId, author, text, rating) {
        const modal = document.getElementById('adminModal');
        if (!modal) return;

        const titleEl = document.getElementById('modalTitle');
        const modeEl = document.getElementById('modalMode');
        const authorWrap = document.getElementById('editAuthorWrapper');
        const editAuthorEl = document.getElementById('editReviewAuthor');
        const ratingWrap = document.getElementById('editRatingWrapper');
        const rowIdEl = document.getElementById('replyRowId');
        const textEl = document.getElementById('adminModalText');
        const editRatingEl = document.getElementById('editReviewRating');
        const errEl = document.getElementById('modalProfanityError');

        const safeRating = Math.min(5, Math.max(1, Number(rating) || 5));

        if (titleEl) titleEl.textContent = 'Редактировать отзыв';
        if (modeEl) modeEl.value = 'edit';
        if (authorWrap) authorWrap.style.display = 'flex';
        if (editAuthorEl) editAuthorEl.value = author || '';
        if (ratingWrap) ratingWrap.style.display = 'flex';
        if (rowIdEl) rowIdEl.value = rowId;
        if (textEl) {
            textEl.placeholder = 'Введите текст отзыва...';
            textEl.value = text || '';
        }
        if (editRatingEl) editRatingEl.value = safeRating;
        if (errEl) errEl.style.display = 'none';

        updateStars(safeRating, modalStars);
        modal.classList.add('active');
    };

    const adminModalEl = document.getElementById('adminModal');
    const closeAdminModalBtn = document.getElementById('closeAdminModal');
    if (closeAdminModalBtn && adminModalEl) {
        closeAdminModalBtn.addEventListener('click', () => {
            adminModalEl.classList.remove('active');
        });
    }
    if (adminModalEl) {
        adminModalEl.addEventListener('click', (e) => {
            if (e.target === adminModalEl) {
                adminModalEl.classList.remove('active');
            }
        });
    }

    const sendAdminReplyBtn = document.getElementById('sendAdminReplyBtn');
    if (sendAdminReplyBtn) {
        sendAdminReplyBtn.addEventListener('click', async () => {
            const rowIdEl = document.getElementById('replyRowId');
            const modeEl = document.getElementById('modalMode');
            const textEl = document.getElementById('adminModalText');
            const editAuthorEl = document.getElementById('editReviewAuthor');
            const editRatingEl = document.getElementById('editReviewRating');
            const modalErr = document.getElementById('modalProfanityError');

            const rowId = rowIdEl ? rowIdEl.value : '';
            const mode = modeEl ? modeEl.value : 'reply';
            const textVal = textEl ? textEl.value.trim() : '';
            const newAuthorVal = editAuthorEl ? editAuthorEl.value.trim() : '';

            if (!textVal) {
                alert('Поле текста не может быть пустым!');
                return;
            }

            if (mode === 'edit') {
                if (!newAuthorVal) {
                    alert('Имя автора не может быть пустым!');
                    return;
                }
                if (containsBadWords(newAuthorVal) || containsBadWords(textVal)) {
                    if (modalErr) modalErr.style.display = 'block';
                    return;
                } else if (modalErr) {
                    modalErr.style.display = 'none';
                }
            } else {
                if (containsBadWords(textVal)) {
                    if (modalErr) modalErr.style.display = 'block';
                    return;
                } else if (modalErr) {
                    modalErr.style.display = 'none';
                }
            }

            sendAdminReplyBtn.disabled = true;
            const prevBtnText = sendAdminReplyBtn.textContent;
            sendAdminReplyBtn.textContent = 'Сохранение...';

            try {
                let bodyData = {};
                if (mode === 'reply') {
                    bodyData = {
                        action: 'adminReply',
                        rowId: rowId,
                        adminToken: getAdminToken(),
                        replyText: textVal
                    };
                } else {
                    const newRatingVal = editRatingEl ? (parseInt(editRatingEl.value, 10) || 5) : 5;
                    bodyData = {
                        action: 'editReview',
                        rowId: rowId,
                        ownerToken: getOwnerTokenForReview(rowId),
                        newAuthor: newAuthorVal,
                        newText: textVal,
                        newRating: newRatingVal
                    };
                }

                const response = await fetch(WEB_APP_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify(bodyData)
                });
                const result = await response.json();

                if (result.status === 'success') {
                    if (mode === 'edit' && newAuthorVal) {
                        localStorage.setItem(AUTHOR_NAME_STORAGE_KEY, newAuthorVal);
                        if (authorField) authorField.value = newAuthorVal;
                    }
                    showReviewStatus('Изменения успешно сохранены!', 'success');
                    if (adminModalEl) adminModalEl.classList.remove('active');
                    await renderReviews();
                } else {
                    if (mode === 'reply' && result.message && result.message.toLowerCase().includes('сессия')) {
                        setAdminToken('');
                        updateAdminBannerUI();
                        if (adminModalEl) adminModalEl.classList.remove('active');
                        showReviewStatus(result.message, 'error');
                        await renderReviews();
                    } else {
                        alert(result.message || 'Ошибка выполнения операции');
                    }
                }
            } catch (e) {
                alert('Ошибка соединения. Обновите страницу.');
                await renderReviews();
            } finally {
                sendAdminReplyBtn.disabled = false;
                sendAdminReplyBtn.textContent = prevBtnText;
            }
        });
    }

    (async function initReviewsModule() {
        await verifyAdminSessionOnLoad();
        await renderReviews();
    })();
});