document.addEventListener('DOMContentLoaded', () => {

    // ============================================
    // УНИКАЛЬНЫЙ ID САЙТА — не меняй без причины!
    // ============================================
    const SITE_UNIQUE_ID = 'template_two_2026';

    const STORAGE_KEY = `${SITE_UNIQUE_ID}_cart_v1`;
    const FAV_STORAGE_KEY = `${SITE_UNIQUE_ID}_favs_v1`;
    const SAVED_TABLE_KEY = `${SITE_UNIQUE_ID}_saved_table`;
    const SAVED_TABLE_TIME_KEY = `${SITE_UNIQUE_ID}_saved_table_time`;

    const WHATSAPP_NUMBER = '77074242531';

    let cart = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    let favorites = JSON.parse(localStorage.getItem(FAV_STORAGE_KEY)) || [];

    const urlParams = new URLSearchParams(window.location.search);
    const tableFromUrlParam = urlParams.get('table');

    let tableFromUrl = null;
    const twoDaysMs = 172800000;

    if (tableFromUrlParam) {
        localStorage.setItem(SAVED_TABLE_KEY, tableFromUrlParam);
        localStorage.setItem(SAVED_TABLE_TIME_KEY, Date.now().toString());
        tableFromUrl = tableFromUrlParam;
    } else {
        const savedTable = localStorage.getItem(SAVED_TABLE_KEY);
        const savedTime = localStorage.getItem(SAVED_TABLE_TIME_KEY);
        if (savedTable && savedTime) {
            if ((Date.now() - parseInt(savedTime, 10)) < twoDaysMs) {
                tableFromUrl = savedTable;
            } else {
                localStorage.removeItem(SAVED_TABLE_KEY);
                localStorage.removeItem(SAVED_TABLE_TIME_KEY);
            }
        }
    }

    let selectedTable = null;
    let orderType = null;
    let hasOpenedConfirmModal = false;

    const cards = document.querySelectorAll('.info-card[data-id]');

    const orderBar = document.getElementById('order-bar');
    const barTotalPrice = document.getElementById('bar-total-price');
    const barItemsText = document.getElementById('bar-items-text');
    const whatsappBtn = document.getElementById('whatsapp-send-btn');

    const cartPopup = document.getElementById('cart-popup');
    const orderBarToggle = document.getElementById('order-bar-toggle');
    const closePopupBtn = document.getElementById('close-cart-popup');
    const cartPopupItems = document.getElementById('cart-popup-items');

    const favoritesToggleBtn = document.getElementById('favorites-toggle-btn');
    const favoritesPopup = document.getElementById('favorites-popup');
    const closeFavoritesPopup = document.getElementById('close-favorites-popup');
    const favoritesPopupItems = document.getElementById('favorites-popup-items');

    const favNameInput = document.getElementById('fav-name-input');
    const saveCurrentFavBtn = document.getElementById('save-current-fav-btn');
    const favBadge = document.getElementById('fav-badge');

    const openSaveFavPanelBtn = document.getElementById('open-save-fav-panel-btn');
    const saveFavInputPanel = document.getElementById('save-fav-input-panel');
    const saveFavNameInput = document.getElementById('save-fav-name-input');
    const confirmSaveFavBtnFromCart = document.getElementById('confirm-save-fav-btn');

    const toTopBtn = document.getElementById("toTopBtn");

    // ============================================
    // ПОЗИЦИЯ СТРЕЛКИ «ВВЕРХ»
    // Базовая — внизу экрана (CSS). На мобильных поднимаем над открытыми
    // панелями: ходбар, корзина, избранное, модалка подтверждения.
    // На десктопе bottom не меняем.
    //
    // Важно: высота считается через offsetHeight — он не зависит от
    // transform/opacity во время transition. Позиция фиксируется после
    // расчёта и не «плавает».
    // ============================================

    // Для попапов с active высота берётся по offsetHeight без учёта hidden;
    // для #order-bar учитывается hidden (он реально скрывается классом).
    function getPanelHeight(el, isPopup) {
        if (!el) return 0;
        if (isPopup) {
            if (!el.classList.contains('active')) return 0;
        } else {
            if (el.classList.contains('hidden')) return 0;
        }
        const h = el.offsetHeight || 0;
        return h > 0 ? h : 0;
    }

    function computeToTopBottom() {
        if (!toTopBtn) return null;
        if (window.innerWidth > 767) return null; // десктоп — базовая позиция из CSS

        const viewportH = window.innerHeight || document.documentElement.clientHeight;
        const gap = 22; // запас над панелью
        const btnH = 54; // высота кнопки на мобильных
        const baseBottom = 12; // базовая позиция из CSS на мобильных

        let target = baseBottom;

        // Приоритет: модалка подтверждения → попапы корзины/избранного → ходбар
        if (orderConfirmModal && orderConfirmModal.classList.contains('active')) {
            const h = getPanelHeight(orderConfirmModal, true);
            if (h > 0) {
                // Модалка центрирована — стрелку поднимаем над её нижней частью
                const rect = orderConfirmModal.getBoundingClientRect();
                const bottomFromViewport = viewportH - rect.bottom;
                if (bottomFromViewport > baseBottom) {
                    target = Math.max(target, bottomFromViewport + gap);
                }
                return Math.min(target, viewportH - btnH - 8);
            }
        }

        const cartH = getPanelHeight(cartPopup, true);
        const favH = getPanelHeight(favoritesPopup, true);
        const popupH = Math.max(cartH, favH);
        if (popupH > 0) {
            target = Math.max(target, popupH + gap);
        }

        const barH = getPanelHeight(orderBar, false);
        if (barH > 0) {
            target = Math.max(target, barH + gap);
        }

        // Не вылезаем выше вьюпорта
        if (target + btnH > viewportH - 8) {
            target = Math.max(baseBottom, viewportH - btnH - 8);
        }
        return target;
    }

    let toTopRafId = null;
    let toTopFramesLeft = 0;
    let toTopLastApplied = null;

    function applyToTopBottom() {
        if (!toTopBtn) return;
        const target = computeToTopBottom();
        if (target === null) {
            // Десктоп — возвращаем базовую позицию из CSS
            if (toTopLastApplied !== null) {
                toTopBtn.style.bottom = '';
                toTopLastApplied = null;
            }
        } else {
            // Применяем только если реально изменилось — избегаем «дрожания»
            if (toTopLastApplied !== target) {
                toTopBtn.style.bottom = target + 'px';
                toTopLastApplied = target;
            }
        }
    }

    function scheduleToTopUpdate(frames) {
        if (!toTopBtn) return;
        // 20 кадров ≈ 0.33s — дольше transition попапа (0.3s)
        const f = typeof frames === 'number' ? frames : 20;
        toTopFramesLeft = Math.max(toTopFramesLeft, f);
        if (toTopRafId !== null) return;

        const tick = () => {
            applyToTopBottom();
            toTopFramesLeft--;
            if (toTopFramesLeft > 0) {
                toTopRafId = requestAnimationFrame(tick);
            } else {
                toTopRafId = null;
            }
        };
        toTopRafId = requestAnimationFrame(tick);
    }

    function updateToTopPosition() {
        scheduleToTopUpdate(20);
    }

    // ============================================
    // ПОЗИЦИЯ ПОПАПА ИЗБРАННОГО (.no-order-bar)
    // Если ходбар скрыт/нет — попап опускается вниз.
    // Если виден — поднимается над ним (класс снимаем).
    // ============================================
    function syncFavoritesPopupPosition() {
        if (!favoritesPopup) return;
        const barVisible = orderBar && !orderBar.classList.contains('hidden') && orderBar.offsetHeight > 0;
        if (barVisible) {
            favoritesPopup.classList.remove('no-order-bar');
        } else {
            favoritesPopup.classList.add('no-order-bar');
        }
    }

    window.addEventListener('resize', () => {
        updateToTopPosition();
        syncFavoritesPopupPosition();
    });

    window.addEventListener('scroll', function() {
        if (!toTopBtn) return;
        if (window.scrollY > 200) {
            toTopBtn.classList.add("visible");
        } else {
            toTopBtn.classList.remove("visible");
        }
        updateToTopPosition();
    });

    if (toTopBtn) {
        toTopBtn.onclick = function() {
            window.scrollTo({top: 0, behavior: 'smooth'});
        };
    }

    // ============================================
    // МОДАЛКА ПОДТВЕРЖДЕНИЯ ЗАКАЗА
    // ============================================
    const orderConfirmModal = document.createElement('div');
    orderConfirmModal.id = 'order-confirm-modal';
    orderConfirmModal.className = 'cart-popup';
    orderConfirmModal.style.zIndex = '2000';
    orderConfirmModal.innerHTML = `
        <div class="cart-popup-header">
            <h3>Проверьте детали заказа</h3>
            <button id="close-confirm-modal" class="close-popup-btn">×</button>
        </div>

        <div id="table-selection-block" class="table-selection-block">
            <h4 class="table-selection-title">Закажите, уточните: за каким столом вы сидите или заказываете из дома</h4>

            <div class="table-buttons-container">
                <button id="table-btn-current" class="table-select-btn">
                    <span class="table-btn-icon">🍽️</span>
                    <span class="table-btn-text">Я сижу за столом №${tableFromUrl || '?'}</span>
                </button>
                <button id="table-btn-other" class="table-select-btn">
                    <span class="table-btn-icon">🔄</span>
                    <span class="table-btn-text">Я за другим столом</span>
                </button>
                <button id="table-btn-takeaway" class="table-select-btn">
                    <span class="table-btn-icon">🥡</span>
                    <span class="table-btn-text">Заказываю из дома по предоплате</span>
                </button>
            </div>

            <div id="manual-table-input-container" class="manual-table-input-container hidden">
                <input type="number" id="manual-table-input" placeholder="Введите номер стола" min="1">
                <button id="confirm-manual-table-btn" class="fav-save-btn">Подтвердить</button>
            </div>

            <div id="table-error-message" class="table-error-message hidden">
                ⚠️ Обязательно укажите стол!
            </div>

            <button type="button" id="table-details-toggle" class="table-details-toggle">
                <span class="table-details-arrow">▸</span>
                <span class="table-details-label">Подробнее о функции для кафе и ресторанов</span>
            </button>
            <div id="table-details-content" class="table-details-content">
                <div class="table-details-inner">
                    <p>• <strong>Я сижу за столом</strong> — номер подставится из QR-кода автоматически.</p>
                    <p>• <strong>Другой стол</strong> — укажите номер вручную.</p>
                    <p>• <strong>Из дома</strong> — заказ по предоплате, приезжайте к готовому.</p>
                </div>
            </div>
        </div>

        <div id="confirm-modal-items" class="cart-popup-items" style="margin-bottom: 12px;"></div>

        <div class="confirm-fav-save-row">
            <input type="text" id="confirm-fav-name-input" placeholder="Название набора для избранного" class="fav-input" style="background: #fff;">
            <button id="confirm-save-fav-btn" class="fav-save-btn" style="white-space: nowrap;">⭐ Избранное</button>
        </div>

        <div class="confirm-modal-footer">
            <span style="font-size: 15px; font-weight: 700; color: #1e1e1e;">Итого: <strong id="confirm-total-price" style="color: #1e1e1e;">0 ₸</strong></span>
            <button id="confirm-whatsapp-final-btn" class="whatsapp-btn confirm-whatsapp-btn">
                <span class="wa-text">Отправить в WhatsApp</span>
                <span class="wa-icon">➔</span>
            </button>
        </div>
    `;
    document.body.appendChild(orderConfirmModal);

    const modalBackdrop = document.createElement('div');
    modalBackdrop.id = 'modal-backdrop';
    modalBackdrop.style.cssText = `
        position: fixed;
        top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(0, 0, 0, 0.5);
        backdrop-filter: blur(4px);
        z-index: 1999;
        display: none;
        transition: opacity 0.3s ease;
    `;
    document.body.appendChild(modalBackdrop);

    const closeConfirmModalBtn = document.getElementById('close-confirm-modal');
    const confirmModalItems = document.getElementById('confirm-modal-items');
    const confirmTotalPrice = document.getElementById('confirm-total-price');
    const confirmWhatsappFinalBtn = document.getElementById('confirm-whatsapp-final-btn');
    const confirmFavNameInput = document.getElementById('confirm-fav-name-input');
    const confirmSaveFavBtn = document.getElementById('confirm-save-fav-btn');

    const tableSelectionBlock = document.getElementById('table-selection-block');
    const tableBtnCurrent = document.getElementById('table-btn-current');
    const tableBtnOther = document.getElementById('table-btn-other');
    const tableBtnTakeaway = document.getElementById('table-btn-takeaway');
    const manualTableInputContainer = document.getElementById('manual-table-input-container');
    const manualTableInput = document.getElementById('manual-table-input');
    const confirmManualTableBtn = document.getElementById('confirm-manual-table-btn');
    const tableErrorMessage = document.getElementById('table-error-message');

    const tableDetailsToggle = document.getElementById('table-details-toggle');
    const tableDetailsContent = document.getElementById('table-details-content');

    if (tableDetailsToggle && tableDetailsContent) {
        tableDetailsToggle.addEventListener('click', () => {
            const isOpen = tableDetailsContent.classList.toggle('open');
            tableDetailsToggle.classList.toggle('open', isOpen);
        });
    }

    function resetTableSelection() {
        selectedTable = null;
        orderType = null;
        tableErrorMessage.classList.add('hidden');
        manualTableInputContainer.classList.add('hidden');
        manualTableInput.value = '';

        [tableBtnCurrent, tableBtnOther, tableBtnTakeaway].forEach(btn => {
            btn.classList.remove('active', 'selected-takeaway');
        });

        if (tableFromUrl) {
            tableBtnCurrent.querySelector('.table-btn-text').textContent = `Я сижу за столом №${tableFromUrl}`;
            tableBtnCurrent.style.display = 'flex';
        } else {
            tableBtnCurrent.querySelector('.table-btn-text').textContent = `Указать стол`;
            tableBtnCurrent.style.display = 'flex';
        }

        tableBtnOther.querySelector('.table-btn-text').textContent = `Я за другим столом`;

        if (tableDetailsContent && tableDetailsToggle) {
            tableDetailsContent.classList.remove('open');
            tableDetailsToggle.classList.remove('open');
        }
    }

    function handleTableSelection(type) {
        [tableBtnCurrent, tableBtnOther, tableBtnTakeaway].forEach(btn => {
            btn.classList.remove('active', 'selected-takeaway');
        });
        tableErrorMessage.classList.add('hidden');

        if (type === 'current') {
            if (tableFromUrl) {
                selectedTable = tableFromUrl;
                orderType = 'dine-in';
                tableBtnCurrent.classList.add('active');
                manualTableInputContainer.classList.add('hidden');
            } else {
                handleTableSelection('other');
            }
        } else if (type === 'other') {
            orderType = 'dine-in';
            tableBtnOther.classList.add('active');
            manualTableInputContainer.classList.remove('hidden');
            manualTableInput.focus();
        } else if (type === 'takeaway') {
            orderType = 'takeaway';
            selectedTable = 'takeaway';
            tableBtnTakeaway.classList.add('active', 'selected-takeaway');
            manualTableInputContainer.classList.add('hidden');
        }
    }

    if (tableBtnCurrent) tableBtnCurrent.addEventListener('click', () => handleTableSelection('current'));
    if (tableBtnOther) tableBtnOther.addEventListener('click', () => handleTableSelection('other'));
    if (tableBtnTakeaway) tableBtnTakeaway.addEventListener('click', () => handleTableSelection('takeaway'));

    if (confirmManualTableBtn) {
        confirmManualTableBtn.addEventListener('click', () => {
            const manualTableNumber = manualTableInput.value.trim();
            if (manualTableNumber && !isNaN(manualTableNumber) && Number(manualTableNumber) > 0) {
                selectedTable = manualTableNumber;
                orderType = 'dine-in';
                manualTableInputContainer.classList.add('hidden');
                tableErrorMessage.classList.add('hidden');
                tableBtnOther.querySelector('.table-btn-text').textContent = `Стол №${manualTableNumber}`;
                tableBtnOther.classList.add('active');
            } else {
                manualTableInput.style.borderColor = '#dc2626';
                setTimeout(() => { manualTableInput.style.borderColor = ''; }, 2000);
            }
        });
    }

    if (manualTableInput) {
        manualTableInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                confirmManualTableBtn.click();
            }
        });
    }

    function formatWeight(weight) {
        return String(weight).replace('.', ',') + ' кг';
    }

    function getCartKey(id, weight) {
        return `${id}_${weight}`;
    }

    function getCartItems() {
        const items = [];
        cards.forEach(card => {
            const id = card.dataset.id;
            const name = card.dataset.name;
            const weightOptions = card.querySelectorAll('.weight-option');

            weightOptions.forEach(option => {
                const weight = option.dataset.weight;
                const price = parseInt(option.dataset.price, 10);
                const key = getCartKey(id, weight);
                const qty = cart[key] || 0;

                if (qty > 0) {
                    items.push({ id, name, weight, price, qty, key });
                }
            });
        });
        return items;
    }

    function updateUI() {
        let totalSum = 0;
        let totalCount = 0;
        let itemsSummaryArray = [];
        let popupHtml = '';

        cards.forEach(card => {
            const id = card.dataset.id;
            const weightOptions = card.querySelectorAll('.weight-option');

            weightOptions.forEach(option => {
                const weight = option.dataset.weight;
                const key = getCartKey(id, weight);
                const qty = cart[key] || 0;
                const countSpan = option.querySelector('.cnt-value');

                if (countSpan) {
                    countSpan.textContent = qty;
                }
            });
        });

        getCartItems().forEach(item => {
            const itemSum = item.price * item.qty;
            totalSum += itemSum;
            totalCount += item.qty;

            itemsSummaryArray.push(`${item.name} — ${formatWeight(item.weight)} x${item.qty}`);

            popupHtml += `
                <div class="popup-item-row">
                    <div class="popup-item-info">
                        <span class="popup-item-name">${item.name}</span>
                        <span class="popup-item-price">
                            ${formatWeight(item.weight)} — ${item.price} ₸ × ${item.qty} = <strong>${itemSum} ₸</strong>
                        </span>
                    </div>
                    <div class="popup-item-controls">
                        <div class="counter-box">
                            <button class="cnt-btn popup-minus" data-key="${item.key}">−</button>
                            <span class="cnt-value">${item.qty}</span>
                            <button class="cnt-btn popup-plus" data-key="${item.key}">+</button>
                        </div>
                    </div>
                </div>
            `;
        });

        if (cartPopupItems) {
            cartPopupItems.innerHTML = popupHtml || '<p style="text-align:center; color:#78716c; padding:10px;">Корзина пуста</p>';
            attachPopupListeners();
        }

        if (barTotalPrice) barTotalPrice.textContent = totalSum + ' ₸';

        if (totalCount > 0) {
            if (barItemsText) barItemsText.textContent = itemsSummaryArray.join(', ');
            if (orderBar) orderBar.classList.remove('hidden');
        } else {
            if (orderBar) orderBar.classList.add('hidden');
            if (cartPopup) cartPopup.classList.remove('active');
            closeOrderConfirmModal();
        }

        updateFavoritesUI();
        syncFavoritesPopupPosition();

        if (orderConfirmModal.classList.contains('active')) {
            updateConfirmModalContent();
        }

        localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
        updateToTopPosition();
    }

    function updateFavoritesUI() {
        if (!favBadge) return;

        if (favorites.length > 0) {
            favBadge.textContent = favorites.length;
            favBadge.classList.remove('hidden');
        } else {
            favBadge.classList.add('hidden');
        }

        if (favoritesPopupItems) {
            let html = '';
            if (favorites.length === 0) {
                html = '<p style="text-align:center; color:#78716c; padding:10px;">Нет сохраненных заказов</p>';
            } else {
                favorites.forEach((fav, index) => {
                    html += `
                        <div class="fav-item-row">
                            <div class="fav-item-info">
                                <span class="fav-item-name">${fav.name}</span>
                                <span class="fav-item-desc">${fav.summary} (${fav.total} ₸)</span>
                            </div>
                            <div class="fav-actions">
                                <button class="fav-load-btn" data-index="${index}">Выбрать</button>
                                <button class="fav-del-btn" data-index="${index}">✕</button>
                            </div>
                        </div>
                    `;
                });
            }
            favoritesPopupItems.innerHTML = html;
            attachFavoritesListeners();
        }
    }

    cards.forEach(card => {
        const id = card.dataset.id;
        const weightOptions = card.querySelectorAll('.weight-option');

        weightOptions.forEach(option => {
            const weight = option.dataset.weight;
            const key = getCartKey(id, weight);
            const plusBtn = option.querySelector('.plus');
            const minusBtn = option.querySelector('.minus');

            if (plusBtn) {
                plusBtn.addEventListener('click', () => {
                    cart[key] = (cart[key] || 0) + 1;
                    updateUI();
                });
            }

            if (minusBtn) {
                minusBtn.addEventListener('click', () => {
                    if (cart[key] > 0) {
                        cart[key]--;
                        if (cart[key] === 0) delete cart[key];
                        updateUI();
                    }
                });
            }
        });
    });

    function attachPopupListeners() {
        if (!cartPopupItems) return;

        cartPopupItems.querySelectorAll('.popup-plus').forEach(btn => {
            btn.addEventListener('click', () => {
                const key = btn.dataset.key;
                cart[key] = (cart[key] || 0) + 1;
                updateUI();
            });
        });

        cartPopupItems.querySelectorAll('.popup-minus').forEach(btn => {
            btn.addEventListener('click', () => {
                const key = btn.dataset.key;
                if (cart[key] > 0) {
                    cart[key]--;
                    if (cart[key] === 0) delete cart[key];
                    updateUI();
                }
            });
        });
    }

    function openOrderConfirmModal() {
        const cartItems = getCartItems();
        if (cartItems.length === 0) {
            alert('Корзина пуста!');
            return;
        }
        if (cartPopup) cartPopup.classList.remove('active');
        if (favoritesPopup) favoritesPopup.classList.remove('active');

        if (saveFavInputPanel) {
            saveFavInputPanel.classList.add('hidden');
        }

        if (!hasOpenedConfirmModal) {
            resetTableSelection();
            hasOpenedConfirmModal = true;
        }

        updateConfirmModalContent();
        modalBackdrop.style.display = 'block';
        orderConfirmModal.classList.add('active');
        syncFavoritesPopupPosition();
        updateToTopPosition();
    }

    function closeOrderConfirmModal() {
        orderConfirmModal.classList.remove('active');
        modalBackdrop.style.display = 'none';
        updateToTopPosition();
    }

    function updateConfirmModalContent() {
        const cartItems = getCartItems();
        let html = '';
        let totalSum = 0;

        if (cartItems.length === 0) {
            closeOrderConfirmModal();
            return;
        }

        cartItems.forEach(item => {
            const itemSum = item.price * item.qty;
            totalSum += itemSum;
            html += `
                <div class="popup-item-row">
                    <div class="popup-item-info">
                        <span class="popup-item-name">${item.name}</span>
                        <span class="popup-item-price">
                            ${formatWeight(item.weight)} — ${item.price} ₸ × ${item.qty} = <strong>${itemSum} ₸</strong>
                        </span>
                    </div>
                    <div class="popup-item-controls">
                        <div class="counter-box">
                            <button class="cnt-btn confirm-minus" data-key="${item.key}">−</button>
                            <span class="cnt-value">${item.qty}</span>
                            <button class="cnt-btn confirm-plus" data-key="${item.key}">+</button>
                        </div>
                    </div>
                </div>
            `;
        });

        confirmModalItems.innerHTML = html;
        confirmTotalPrice.textContent = totalSum + ' ₸';

        confirmModalItems.querySelectorAll('.confirm-plus').forEach(btn => {
            btn.addEventListener('click', () => {
                const key = btn.dataset.key;
                cart[key] = (cart[key] || 0) + 1;
                updateUI();
            });
        });

        confirmModalItems.querySelectorAll('.confirm-minus').forEach(btn => {
            btn.addEventListener('click', () => {
                const key = btn.dataset.key;
                if (cart[key] > 0) {
                    cart[key]--;
                    if (cart[key] === 0) delete cart[key];
                    updateUI();
                }
            });
        });
    }

    if (closeConfirmModalBtn) {
        closeConfirmModalBtn.addEventListener('click', closeOrderConfirmModal);
    }
    modalBackdrop.addEventListener('click', closeOrderConfirmModal);

    if (confirmSaveFavBtn) {
        confirmSaveFavBtn.addEventListener('click', () => {
            const cartItems = getCartItems();
            if (cartItems.length === 0) {
                alert('Корзина пуста!');
                return;
            }

            let customName = confirmFavNameInput.value.trim();
            if (!customName) customName = `Набор #${favorites.length + 1}`;

            const totalSum = cartItems.reduce((sum, item) => sum + item.price * item.qty, 0);
            const summaryArr = cartItems.map(item => `${item.name} — ${formatWeight(item.weight)} x${item.qty}`);

            favorites.push({
                name: customName,
                summary: summaryArr.join(', '),
                total: totalSum,
                cartData: { ...cart }
            });

            localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favorites));
            confirmFavNameInput.value = '';
            updateFavoritesUI();
            alert('Заказ успешно сохранен в избранное! ⭐');
        });
    }

    if (confirmWhatsappFinalBtn) {
        confirmWhatsappFinalBtn.addEventListener('click', () => {
            const cartItems = getCartItems();
            if (cartItems.length === 0) {
                alert('Корзина пуста!');
                return;
            }

            if (!selectedTable && orderType !== 'takeaway') {
                tableErrorMessage.classList.remove('hidden');
                tableSelectionBlock.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }

            let message = "Здравствуйте! Хочу сделать заказ:\n\n";
            let totalSum = 0;

            cartItems.forEach(item => {
                const sum = item.price * item.qty;
                totalSum += sum;
                message += `▪️ ${item.name} — ${formatWeight(item.weight)}, ${item.qty} шт. (${sum} ₸)\n`;
            });

            message += `\n📦 Итого к оплате: ${totalSum} ₸\n`;

            if (orderType === 'takeaway') {
                message += `\n🥡 Заказ на вынос (предоплата)`;
            } else if (selectedTable) {
                message += `\n🍽️ Стол: №${selectedTable}`;
            }

            const encodedMessage = encodeURIComponent(message);
            const waURL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodedMessage}`;

            closeOrderConfirmModal();
            window.open(waURL, '_blank');
        });
    }

    function attachFavoritesListeners() {
        if (!favoritesPopupItems) return;

        favoritesPopupItems.querySelectorAll('.fav-load-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const index = btn.dataset.index;
                cart = { ...favorites[index].cartData };
                favoritesPopup.classList.remove('active');
                updateUI();
            });
        });

        favoritesPopupItems.querySelectorAll('.fav-del-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const index = btn.dataset.index;
                favorites.splice(index, 1);
                localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favorites));
                updateFavoritesUI();
            });
        });
    }

    if (orderBarToggle && cartPopup) {
        orderBarToggle.addEventListener('click', () => {
            if (favoritesPopup) favoritesPopup.classList.remove('active');
            if (saveFavInputPanel) saveFavInputPanel.classList.add('hidden');
            cartPopup.classList.toggle('active');
            syncFavoritesPopupPosition();
            updateToTopPosition();
        });
    }

    if (closePopupBtn && cartPopup) {
        closePopupBtn.addEventListener('click', () => {
            if (saveFavInputPanel) saveFavInputPanel.classList.add('hidden');
            cartPopup.classList.remove('active');
            updateToTopPosition();
        });
    }

    if (favoritesToggleBtn && favoritesPopup) {
        favoritesToggleBtn.addEventListener('click', () => {
            if (cartPopup) cartPopup.classList.remove('active');
            if (saveFavInputPanel) saveFavInputPanel.classList.add('hidden');
            favoritesPopup.classList.toggle('active');
            syncFavoritesPopupPosition();
            updateToTopPosition();
        });
    }

    if (closeFavoritesPopup && favoritesPopup) {
        closeFavoritesPopup.addEventListener('click', () => {
            favoritesPopup.classList.remove('active');
            updateToTopPosition();
        });
    }

    if (saveCurrentFavBtn) {
        saveCurrentFavBtn.addEventListener('click', () => {
            const totalCount = getCartItems().reduce((sum, item) => sum + item.qty, 0);
            if (totalCount === 0) {
                alert('Корзина пуста, нечего сохранять!');
                return;
            }

            let customName = favNameInput.value.trim();
            if (!customName) customName = `Набор #${favorites.length + 1}`;

            const cartItems = getCartItems();
            const totalSum = cartItems.reduce((sum, item) => sum + item.price * item.qty, 0);
            const summaryArr = cartItems.map(item => `${item.name} — ${formatWeight(item.weight)} x${item.qty}`);

            favorites.push({
                name: customName,
                summary: summaryArr.join(', '),
                total: totalSum,
                cartData: { ...cart }
            });

            localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favorites));
            favNameInput.value = '';
            updateFavoritesUI();
            alert('Заказ успешно сохранен в избранное! ⭐');
        });
    }

    if (whatsappBtn) {
        whatsappBtn.addEventListener('click', (e) => {
            e.preventDefault();
            openOrderConfirmModal();
        });
    }

    if (openSaveFavPanelBtn && saveFavInputPanel) {
        openSaveFavPanelBtn.addEventListener('click', () => {
            saveFavInputPanel.classList.toggle('hidden');
            if (!saveFavInputPanel.classList.contains('hidden') && saveFavNameInput) {
                saveFavNameInput.focus();
            }
        });
    }

    if (confirmSaveFavBtnFromCart) {
        confirmSaveFavBtnFromCart.addEventListener('click', () => {
            const cartItems = getCartItems();
            if (cartItems.length === 0) {
                alert('Корзина пуста, нечего сохранять!');
                return;
            }

            let customName = saveFavNameInput.value.trim();
            if (!customName) {
                customName = `Набор #${favorites.length + 1}`;
            }

            const totalSum = cartItems.reduce((sum, item) => sum + item.price * item.qty, 0);
            const summaryArr = cartItems.map(item => `${item.name} — ${formatWeight(item.weight)} x${item.qty}`);

            favorites.push({
                name: customName,
                summary: summaryArr.join(', '),
                total: totalSum,
                cartData: { ...cart }
            });

            localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favorites));
            saveFavNameInput.value = '';
            saveFavInputPanel.classList.add('hidden');
            updateFavoritesUI();
            alert('Заказ успешно сохранен в избранное! ⭐');
        });
    }

    updateUI();
    syncFavoritesPopupPosition();

    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const closeBtn = document.querySelector('.lightbox-close');
    const images = document.querySelectorAll('.info-card img');

    if (lightbox) {
        images.forEach(img => {
            img.addEventListener('click', () => {
                lightbox.classList.add('active');
                lightboxImg.src = img.src;
            });
        });

        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                lightbox.classList.remove('active');
            });
        }

        lightbox.addEventListener('click', (e) => {
            if (e.target === lightbox) {
                lightbox.classList.remove('active');
            }
        });
    }

});