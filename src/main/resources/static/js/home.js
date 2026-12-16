// Sample Data
       // let products = [
        //    { productId: 'MKS001', name: 'Silk Saree', category: 'sarees', description: 'Pure Banarasi Silk', size: 'M', color: 'Red', actualPrice: 2999, sellingPrice: 2500, quantity: 10 },
        //    { productId: 'MKS002', name: 'Cotton Kurti', category: 'kurtis', description: 'Cotton Kurti with Dupatta', size: 'L', color: 'Blue', actualPrice: 1200, sellingPrice: 800, quantity: 15 },
       // ];

        let currentBill = [];
		let products = [];
		let invoices = [];
		const PAGE_SIZE = 10;

		// ===== Generic Pager =====
		// Works on any <tbody>: caps visible rows to `visibleCount`, respects a
		// search filter that marks non-matching rows with data-filter-hidden="1".
		function createPager(config) {

		    const state = {
		        visibleCount: PAGE_SIZE,
		        lastFilteredCount: 0
		    };

		    function refresh() {

		        const tbody = document.getElementById(config.tbodyId);
		        if (!tbody) return;

		        // Find data rows (skip "No records" colspan placeholders)
		        const allRows = Array.from(tbody.querySelectorAll('tr'));
		        const dataRows = allRows.filter(r => {
		            const cells = r.querySelectorAll('td');
		            return !(cells.length === 1 && cells[0].hasAttribute('colspan'));
		        });

		        // Split by filter state
		        const filterHidden = dataRows.filter(r => r.dataset.filterHidden === '1');
		        const filtered = dataRows.filter(r => r.dataset.filterHidden !== '1');
		        state.lastFilteredCount = filtered.length;

		        // First N filtered rows visible, rest hidden
		        filtered.forEach((row, idx) => {
		            row.style.display = (idx < state.visibleCount) ? '' : 'none';
		        });
		        filterHidden.forEach(row => { row.style.display = 'none'; });

		        updateControls();

		        // Let callers react to visibility changes (e.g. lazily render
		        // barcodes only for rows that just became visible).
		        if (typeof config.onRefresh === 'function') config.onRefresh();
		    }

		    function updateControls() {

		        const info     = document.getElementById(config.infoId);
		        const moreBtn  = document.getElementById(config.moreBtnId);
		        const lessBtn  = document.getElementById(config.lessBtnId);
		        const wrapper  = document.getElementById(config.wrapperId);
		        const total    = state.lastFilteredCount;
		        const shown    = Math.min(state.visibleCount, total);

		        if (wrapper) {
		            wrapper.style.display = (total === 0) ? 'none' : 'flex';
		        }
		        if (info) {
		            info.innerHTML = total === 0
		                ? ''
		                : `Showing <strong>${shown}</strong> of <strong>${total}</strong>`;
		        }
		        if (moreBtn) moreBtn.classList.toggle('hidden', shown >= total);
		        if (lessBtn) lessBtn.classList.toggle('hidden', state.visibleCount <= PAGE_SIZE);
		    }

		    return {
		        refresh,
		        more() {
		            state.visibleCount += PAGE_SIZE;
		            refresh();
		        },
		        less() {
		            state.visibleCount = PAGE_SIZE;
		            refresh();
		            const tbody = document.getElementById(config.tbodyId);
		            const container = tbody && tbody.closest('.table-container');
		            if (container) container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
		        },
		        reset() {
		            state.visibleCount = PAGE_SIZE;
		            refresh();
		        }
		    };
		}

		const inventoryPager = createPager({
		    tbodyId: 'inventoryTableBody',
		    wrapperId: 'inventoryPagination',
		    infoId: 'inventoryInfo',
		    moreBtnId: 'invViewMoreBtn',
		    lessBtnId: 'invShowLessBtn',
		    onRefresh: () => renderVisibleInventoryBarcodes()
		});

		const pastBusinessPager = createPager({
		    tbodyId: 'pastBusinessBody',
		    wrapperId: 'pastBusinessPagination',
		    infoId: 'pastBusinessInfo',
		    moreBtnId: 'pastViewMoreBtn',
		    lessBtnId: 'pastShowLessBtn'
		});

        // Initialize the page
        document.addEventListener('DOMContentLoaded', function() {
			fetchProducts();
            updateDateTime();
            setInterval(updateDateTime, 1000);
			
			const activeBtn = document.querySelector('.filter-btn.active');

		    if (activeBtn) {
		        activeBtn.click();
		    } else {
		        // No default filter → still load the past-business table, and don't
		        // make the splash wait on an invoice fetch that won't happen.
		        if (typeof fetchInvoices === 'function') fetchInvoices();
		        else loaderStageReady('invoices');
		    }
        });
		
		// ===== BRANDED LOADING SPLASH CONTROL =====
		// The splash stays up until BOTH the inventory table (products) AND the
		// past-business table (invoices) have finished rendering.
		const LOADER_START = (window.performance && performance.now) ? performance.now() : Date.now();
		const LOADER_MIN_MS = 900;   // keep the splash up at least this long so it's seen
		let loaderHidden = false;
		let _loaderProductsReady = false;
		let _loaderInvoicesReady = false;

		function hideAppLoader() {
		    if (loaderHidden) return;
		    loaderHidden = true;
		    const el = document.getElementById('appLoader');
		    if (!el) return;
		    const now = (window.performance && performance.now) ? performance.now() : Date.now();
		    const wait = Math.max(0, LOADER_MIN_MS - (now - LOADER_START));
		    setTimeout(() => {
		        el.classList.add('hidden');
		        setTimeout(() => { if (el && el.parentNode) el.parentNode.removeChild(el); }, 700);
		    }, wait);
		}

		// Mark a data stage complete; hide only once both stages are done.
		function loaderStageReady(which) {
		    if (which === 'products') _loaderProductsReady = true;
		    if (which === 'invoices') _loaderInvoicesReady = true;
		    if (_loaderProductsReady && _loaderInvoicesReady) hideAppLoader();
		}

		// Safety net: never let the splash get stuck if a fetch hangs/fails.
		setTimeout(hideAppLoader, 8000);

		function fetchProducts() {
		    fetch('/api/products')
		        .then(response => response.json())
		        .then(data => {
		            products = data;
		            loadInventoryTable();
		            loadProductSelect();
		        })
		        .catch(err => console.error('Load products failed:', err))
		        .finally(() => loaderStageReady('products'));
		}

        // Date and Time Update
        function updateDateTime() {
            const now = new Date();
            document.getElementById('date').textContent = now.toLocaleDateString('en-IN', { 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
            });
            document.getElementById('time').textContent = now.toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            });
            document.getElementById('businessDate').textContent = now.toLocaleDateString('en-IN');
            document.getElementById('businessTime').textContent = now.toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit'
            });
        }

		// Switch between tabs
        function switchTab(tab) {
            const addForm    = document.getElementById('addProductForm');
            const editForm   = document.getElementById('editProductForm');
            const removeForm = document.getElementById('removeProductForm');
            const returnForm = document.getElementById('returnExchangeForm');
            const tabs       = document.querySelectorAll('.tab-btn');
 
            // Reset all forms and tabs
            addForm.style.display    = 'none';
            editForm.style.display   = 'none';
            removeForm.style.display = 'none';
            if (returnForm) returnForm.style.display = 'none';
            tabs.forEach(t => t.classList.remove('active'));
 
            // Activate the chosen one
            if (tab === 'add') {
                addForm.style.display = 'grid';
                if (tabs[0]) tabs[0].classList.add('active');
            } else if (tab === 'edit') {
                editForm.style.display = 'grid';
                if (tabs[1]) tabs[1].classList.add('active');
            } else if (tab === 'remove') {
                removeForm.style.display = 'grid';
                if (tabs[2]) tabs[2].classList.add('active');
            } else if (tab === 'return') {
                if (returnForm) returnForm.style.display = 'flex';
                if (tabs[3]) tabs[3].classList.add('active');
                // Focus the bill input so the cashier can scan immediately
                setTimeout(() => {
                    const el = document.getElementById('returnBillNo');
                    if (el) el.focus();
                }, 60);
            }
        }

		// ===== BARCODE / PRODUCT-ID GENERATION =====
		const CATEGORY_PREFIX = {
		    "Sarees": "MC",
		    "Dress Pieces": "MS"
		};

		const CATEGORY_COMPANY = {
		    "Sarees": "Mokshitha Collections",
		    "Dress Pieces": "Moksha's Studio"
		};

		function companyNameFor(category) {
		    return CATEGORY_COMPANY[category] || "Mokshitha";
		}

		// ===== PRODUCT STICKER DESIGN =====
		// One design, used by BOTH the printed A4 sheet and the on-screen preview,
		// so the preview is an exact miniature of what prints.
		//
		// Every size is a multiple of --u. On the print sheet --u is 1mm; in the
		// preview it is a few pixels (see .barcode-sticker in home.css). Font
		// sizes are in mm too (1pt = 0.353mm).
		//
		// Layout (63.5 x 33.9 mm label):
		//   [ lotus | Brand Name ]                black header bar
		//   ||||||||||||||||||||||||||||||||      CODE128 barcode
		//          MC200426100034                 product ID
		//   ------------------------------------
		//   ACTUAL PRICE:   |  [SELLING PRICE:]   compact price row
		//      ₹4200 (struck) |     ₹4000
		//   [    Banarasi Saree (Pink)      ]     black name bar, like the header

		// Lotus mark, white on the black header. Shared by both brands.
		const STICKER_LOGO_SVG =
		    '<svg viewBox="0 0 48 32" aria-hidden="true">'
		  +   '<g fill="#fff">'
		  +     '<path d="M24 1.5C29.5 7.5 29.5 18 24 26C18.5 18 18.5 7.5 24 1.5Z"/>'
		  +     '<path d="M22 26.5C14.5 24.5 10.5 16.5 11.5 8.5C17 11 20.5 17 22 26.5Z"/>'
		  +     '<path d="M26 26.5C33.5 24.5 37.5 16.5 36.5 8.5C31 11 27.5 17 26 26.5Z"/>'
		  +     '<path d="M21 27.5C12.5 28.5 5 24.5 1.5 17.5C8 16.5 15 19.5 21 27.5Z"/>'
		  +     '<path d="M27 27.5C35.5 28.5 43 24.5 46.5 17.5C40 16.5 33 19.5 27 27.5Z"/>'
		  +   '</g>'
		  +   '<path d="M8 30C16 32 32 32 40 30" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>'
		  + '</svg>';

		const STICKER_CSS = `
		.mcs-sticker {
		    position: absolute;
		    inset: calc(var(--u) * 0.8);
		    border: calc(var(--u) * 0.35) solid #000;
		    border-radius: calc(var(--u) * 2.6);
		    padding: calc(var(--u) * 0.9) calc(var(--u) * 1.3) calc(var(--u) * 0.6);
		    display: flex; flex-direction: column;
		    overflow: hidden;
		    background: #fff; color: #000;
		    font-family: 'Segoe UI', 'Helvetica Neue', Arial, sans-serif;
		    text-align: center;
		    box-sizing: border-box;
		    -webkit-print-color-adjust: exact; print-color-adjust: exact;
		}
		.mcs-sticker * { box-sizing: border-box; }
		.mcs-head {
		    flex: 0 0 calc(var(--u) * 5.2);
		    display: flex; align-items: center;
		    gap: calc(var(--u) * 1.4);
		    padding: 0 calc(var(--u) * 2) 0 calc(var(--u) * 1.6);
		    background: #000; color: #fff;
		    border-radius: calc(var(--u) * 1.6);
		}
		.mcs-logo { flex: 0 0 auto; display: flex; width: calc(var(--u) * 6); height: calc(var(--u) * 4.2); }
		/* Selectors under .mcs-sticker are scoped so generic page rules such as
		   ".barcode-preview svg { height: auto }" cannot override the design. */
		.mcs-sticker .mcs-logo svg { width: 100%; height: 100%; max-width: none; }
		.mcs-sep { flex: 0 0 calc(var(--u) * 0.3); height: calc(var(--u) * 3.4); background: #fff; }
		/* Brand name in the header bar. */
		.mcs-brand {
		    flex: 1 1 auto; min-width: 0;
		    font-size: calc(var(--u) * 3.1); font-weight: 700; line-height: 1;
		    letter-spacing: calc(var(--u) * 0.05);
		    text-transform: uppercase;
		    text-align: left;
		    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
		}
		/* The SVG is stretched to this box (preserveAspectRatio=none): every bar
		   scales by the same factor, so the code reads the same. The space left
		   and right of it is the scanner's quiet zone — keep it. */
		.mcs-sticker .mcs-bc {
		    display: block; flex: 0 0 auto; max-width: none;
		    width: calc(var(--u) * 46); height: calc(var(--u) * 6.4);
		    margin: calc(var(--u) * 1.0) auto 0;
		}
		.mcs-id {
		    margin-top: calc(var(--u) * 0.5);
		    font-size: calc(var(--u) * 3.5); font-weight: 800; line-height: 1;
		    letter-spacing: calc(var(--u) * 0.2);
		    white-space: nowrap;
		}
		/* Compact price row: fixed height, no longer grows to fill the label. */
		.mcs-prices {
		    flex: 0 0 auto;
		    display: flex;
		    margin-top: calc(var(--u) * 0.8);
		    padding-top: calc(var(--u) * 0.6);
		    border-top: calc(var(--u) * 0.3) solid #000;
		}
		.mcs-col {
		    flex: 1 1 0; min-width: 0;
		    display: flex; flex-direction: column; align-items: center;
		    gap: calc(var(--u) * 0.35);
		}
		.mcs-vsep { flex: 0 0 calc(var(--u) * 0.3); background: #000; margin: calc(var(--u) * 0.2) calc(var(--u) * 1.2) 0; }
		.mcs-lbl {
		    font-size: calc(var(--u) * 1.9); font-weight: 800; line-height: 1;
		    letter-spacing: calc(var(--u) * 0.07);
		    padding: calc(var(--u) * 0.4) 0;
		    white-space: nowrap;
		}
		.mcs-pill { background: #000; color: #fff; border-radius: calc(var(--u) * 2); padding: calc(var(--u) * 0.4) calc(var(--u) * 1.8); }
		.mcs-amt { font-weight: 800; line-height: 1; white-space: nowrap; }
		.mcs-actual  { font-size: calc(var(--u) * 3.4); font-weight: 600; }
		.mcs-selling { font-size: calc(var(--u) * 4.0); }
		/* Product name + colour, along the bottom: a black bar matching the
		   brand header. Takes whatever height is left. */
		.mcs-name-bar {
		    flex: 1 1 auto; min-height: 0;
		    display: flex; align-items: center; justify-content: center;
		    margin-top: calc(var(--u) * 0.7);
		    padding: 0 calc(var(--u) * 2);
		    background: #000; color: #fff;
		    border-radius: calc(var(--u) * 1.6);
		}
		/* Name and colour are separate spans so that, if a long name still does
		   not fit after shrinking, the NAME gets the "…" and the colour stays. */
		.mcs-name {
		    display: flex; min-width: 0; max-width: 100%;
		    font-size: calc(var(--u) * 2.6); font-weight: 700; line-height: 1.1;
		    letter-spacing: calc(var(--u) * 0.05);
		    text-transform: uppercase;
		    white-space: nowrap;
		}
		.mcs-pname  { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
		.mcs-pcolor { flex: 0 0 auto; white-space: pre; }
		/* Slanted strike-through, as on the design, rather than a flat line-through. */
		.mcs-strike { position: relative; display: inline-block; }
		.mcs-strike::after {
		    content: ''; position: absolute;
		    left: -6%; right: -6%; top: 52%;
		    border-top: calc(var(--u) * 0.35) solid #000;
		    transform: rotate(-9deg);
		}
		`;

		// Show the main page's copy of the sticker styles (for the preview).
		(function () {
		    const s = document.createElement('style');
		    s.textContent = STICKER_CSS;
		    document.head.appendChild(s);
		})();

		function stickerPrice(n) {
		    n = Number(n || 0);
		    return '₹' + (Number.isInteger(n) ? String(n) : n.toFixed(2));
		}

		// Inner markup of one sticker. The barcode <svg> is filled in afterwards
		// by renderStickerBarcode().
		function stickerHtml(id, name, color, actual, selling, brand) {
		    const esc = s => String(s == null ? '' : s)
		        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
		    const pname  = esc((name || '').trim());
		    const pcolor = color ? '<span class="mcs-pcolor"> (' + esc(color) + ')</span>' : '';
		    return `
		        <div class="mcs-sticker">
		            <div class="mcs-head">
		                <span class="mcs-logo">${STICKER_LOGO_SVG}</span>
		                <span class="mcs-sep"></span>
		                <span class="mcs-brand">${esc(brand)}</span>
		            </div>
		            <svg class="mcs-bc"></svg>
		            <div class="mcs-id">${esc(id)}</div>
		            <div class="mcs-prices">
		                <div class="mcs-col">
		                    <div class="mcs-lbl">ACTUAL PRICE:</div>
		                    <div class="mcs-amt mcs-actual"><span class="mcs-strike">${stickerPrice(actual)}</span></div>
		                </div>
		                <div class="mcs-vsep"></div>
		                <div class="mcs-col">
		                    <div class="mcs-lbl mcs-pill">SELLING PRICE:</div>
		                    <div class="mcs-amt mcs-selling">${stickerPrice(selling)}</div>
		                </div>
		            </div>
		            <div class="mcs-name-bar"><span class="mcs-name"><span class="mcs-pname">${pname}</span>${pcolor}</span></div>
		        </div>`;
		}

		// The two helpers below also run inside the print window, which gets
		// them as source text (fn.toString()) — so they must stay self-contained.

		// Draws the barcode. The ID is printed as HTML text (.mcs-id) in a bold
		// font, so JsBarcode's own text is switched off.
		function renderStickerBarcode(svg, id) {
		    JsBarcode(svg, id, { format: 'CODE128', width: 2, height: 60, margin: 0, displayValue: false });
		    svg.setAttribute('preserveAspectRatio', 'none');
		}

		// Long product names (and brand names) shrink to fit their line, down
		// to 65%, before falling back to an ellipsis. For the product line the
		// part that overflows is the name span (.mcs-pname), not its container.
		function fitStickerNames(root) {
		    root.querySelectorAll('.mcs-name, .mcs-brand').forEach(function (el) {
		        var box = el.querySelector('.mcs-pname') || el;
		        el.style.fontSize = '';
		        var px = parseFloat(getComputedStyle(el).fontSize);
		        var min = px * 0.65;
		        while (box.scrollWidth > box.clientWidth + 0.5 && px > min) {
		            px *= 0.95;
		            el.style.fontSize = px + 'px';
		        }
		    });
		}

		function generateProductId() {

		    const category = document.getElementById('productCategory').value;

		    if (!category || !CATEGORY_PREFIX[category]) {
		        showNotification("Please select a Category first", 'error');
		        return;
		    }

		    const prefix = CATEGORY_PREFIX[category];
		    const now = new Date();
		    const pad = n => String(n).padStart(2, '0');
		    const stamp =
		        pad(now.getDate()) +
		        pad(now.getMonth() + 1) +
		        String(now.getFullYear()).slice(-2) +
		        pad(now.getHours()) +
		        pad(now.getMinutes()) +
		        pad(now.getSeconds());

		    const id = prefix + stamp;
		    document.getElementById('productId').value = id;

		    updateBarcodePreview();
		}

		function updateBarcodePreview() {

		    const id = document.getElementById('productId').value.trim();
		    const name = document.getElementById('productName').value.trim();
		    const color = document.getElementById('productColor').value.trim();
		    const category = document.getElementById('productCategory').value;
		    const actual = parseFloat(document.getElementById('actualPrice').value) || 0;
		    const selling = parseFloat(document.getElementById('sellingPrice').value) || 0;
		    const wrap = document.getElementById('barcodePreviewWrap');

		    if (!id) {
		        wrap.style.display = 'none';
		        return;
		    }

		    wrap.style.display = 'block';

		    // Same markup and styles as the printed sticker, at screen scale.
		    const box = document.getElementById('stickerPreview');
		    box.innerHTML = stickerHtml(id, name, color, actual, selling, companyNameFor(category));
		    try {
		        renderStickerBarcode(box.querySelector('.mcs-bc'), id);
		    } catch (e) {
		        console.error("Barcode render failed:", e);
		    }
		    fitStickerNames(box);
		}

		// Wrapper for the preview's Print button
		function printBarcodeFromForm() {
		    const id = document.getElementById('productId').value.trim();
		    const name = document.getElementById('productName').value.trim();
		    const color = document.getElementById('productColor').value.trim();
		    const category = document.getElementById('productCategory').value;
		    const actual = parseFloat(document.getElementById('actualPrice').value) || 0;
		    const selling = parseFloat(document.getElementById('sellingPrice').value) || 0;
		    printBarcodeLabel(id, name, { color, category, actualPrice: actual, sellingPrice: selling });
		}

		// Print barcode stickers on A4-24 sheet (3 cols x 8 rows = 24 max).
		// User picks: starting row (1-8), starting column (1-3), and count (1-24).
		// Sticker spec: 63.5mm x 33.9mm on a 210x297mm A4 sheet (Avery L7159 / A4-24).
		// Top margin 13.55mm, side margin 7.21mm, horizontal gap 2.54mm, vertical gap 0.
		function printBarcodeLabel(id, name, extras) {

		    if (!id) {
		        showNotification("No Product ID to print", 'error');
		        return;
		    }

		    extras = extras || {};

		    if (!extras.category || extras.actualPrice == null) {
		        const p = products.find(x => x.productId === id);
		        if (p) {
		            if (!extras.color) extras.color = p.color;
		            if (!extras.category) extras.category = p.category;
		            if (extras.actualPrice == null) extras.actualPrice = p.actualPrice;
		            if (extras.sellingPrice == null) extras.sellingPrice = p.sellingPrice;
		            if (!name) name = p.name;
		        }
		    }

		    const color    = (extras.color || '').trim();
		    const actual   = Number(extras.actualPrice || 0);
		    const selling  = Number(extras.sellingPrice || 0);
		    const safeName = (name || '').trim();

		    const esc = s => String(s == null ? '' : s)
		        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

		    const oneSticker = stickerHtml(id, safeName, color, actual, selling, companyNameFor(extras.category));
		    const cellsHtml = Array.from({ length: 24 }, (_, i) => {
		        const row = Math.floor(i / 3) + 1;
		        const col = (i % 3) + 1;
		        return `<div class="cell" data-idx="${i}" data-pos="R${row}C${col}">${oneSticker}</div>`;
		    }).join('');

		    const win = window.open('', '_blank', 'width=900,height=1050');
		    const html = `<!doctype html><html><head>
		<meta charset="utf-8">
		<title>Barcode Sheet - ${esc(id)}</title>
		<script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"><\/script>
		<style>
		    @page { size: A4; margin: 0; }
		    * { box-sizing: border-box; }
		    html, body { margin: 0; padding: 0; }
		    body {
		        font-family: 'Georgia', 'Times New Roman', serif;
		        -webkit-print-color-adjust: exact;
		        print-color-adjust: exact;
		    }

		    .sheet {
		        width: 210mm; height: 297mm;
		        padding: 13.55mm 7.21mm 0;
		        display: grid;
		        grid-template-columns: repeat(3, 63.5mm);
		        grid-template-rows: repeat(8, 33.9mm);
		        column-gap: 2.54mm; row-gap: 0;
		        page-break-after: always;
		        position: relative;
		    }

		    .cell {
		        width: 63.5mm; height: 33.9mm;
		        position: relative;
		        --u: 1mm;              /* sticker design units = real millimetres */
		    }

		    /* Empty (skipped) cells: hide content, keep slot */
		    .cell.empty .mcs-sticker { visibility: hidden; }

		    /* Sticker design — shared with the on-screen preview (STICKER_CSS). */
		    ${STICKER_CSS}

		    /* ===== ON-SCREEN PICKER (print-hidden) ===== */
		    @media screen {
		        body { background: #e8eaed; padding: 20px; }
		        .sheet { background: white; margin: 150px auto 20px; box-shadow: 0 4px 14px rgba(0,0,0,0.15); }
		        .cell { outline: 0.5px dashed #cfd6dd; outline-offset: -0.5px; }
		        .cell.empty { background: repeating-linear-gradient(45deg, #fafafa, #fafafa 4px, #f0f0f0 4px, #f0f0f0 8px); }

		        /* Show position label inside each empty cell on screen */
		        .cell.empty::before {
		            content: attr(data-pos);
		            position: absolute;
		            top: 50%; left: 50%; transform: translate(-50%, -50%);
		            font-family: 'Inter', sans-serif;
		            font-size: 9pt; font-weight: 700;
		            color: #b0b6bb; letter-spacing: 0.5px;
		        }

		        /* Floating picker bar (fixed at top of window) */
		        .picker {
		            position: fixed; top: 0; left: 0; right: 0;
		            background: linear-gradient(to right, #20B2AA, #2ac2ba);
		            color: white; padding: 12px 20px;
		            box-shadow: 0 4px 14px rgba(0,0,0,0.18);
		            font-family: 'Inter', 'Helvetica', sans-serif;
		            z-index: 100;
		        }
		        .picker-row {
		            display: flex; align-items: center; justify-content: center;
		            gap: 14px; flex-wrap: wrap;
		        }
		        .picker-row + .picker-row { margin-top: 8px; }
		        .picker .group {
		            display: flex; align-items: center; gap: 8px;
		        }
		        .picker .group label {
		            font-size: 12px; font-weight: 500;
		            text-transform: uppercase; letter-spacing: 1px;
		            opacity: 0.9;
		        }
		        .picker input[type="number"] {
		            width: 60px; padding: 6px 8px;
		            border: none; border-radius: 6px;
		            font-family: 'Courier New', monospace; font-size: 15px;
		            font-weight: 700; text-align: center; color: #0a3d32;
		        }
		        .picker .quick {
		            display: flex; gap: 4px;
		        }
		        .picker .quick button {
		            background: rgba(255,255,255,0.2);
		            color: white; border: 1px solid rgba(255,255,255,0.4);
		            border-radius: 6px; padding: 5px 10px;
		            font-size: 12px; font-weight: 600; cursor: pointer;
		            transition: background 0.15s ease;
		        }
		        .picker .quick button:hover { background: rgba(255,255,255,0.35); }
		        .picker .print-btn {
		            background: white; color: #0a3d32;
		            border: none; border-radius: 6px;
		            padding: 8px 22px; font-size: 14px; font-weight: 700;
		            cursor: pointer; transition: transform 0.15s ease;
		        }
		        .picker .print-btn:hover { transform: translateY(-1px); }
		        .picker .summary {
		            font-size: 13px; font-weight: 500;
		            background: rgba(0,0,0,0.15);
		            padding: 6px 12px; border-radius: 6px;
		        }
		        .picker .summary.warn {
		            background: rgba(255, 200, 50, 0.35);
		        }
		    }
		    @media print {
		        .picker { display: none !important; }
		        .cell { outline: none; }
		        .cell.empty { background: none; }
		        .cell.empty::before { display: none; }
		    }
		</style></head>
		<body>
		    <div class="picker">
		        <div class="picker-row">
		            <div class="group">
		                <label>Start Row</label>
		                <input type="number" id="startRow" min="1" max="8" value="1">
		            </div>
		            <div class="group">
		                <label>Start Col</label>
		                <input type="number" id="startCol" min="1" max="3" value="1">
		            </div>
		            <div class="group">
		                <label>Count</label>
		                <input type="number" id="count" min="1" max="24" value="24">
		            </div>
		            <div class="quick">
		                <button data-preset="topleft-full">Top-left, full sheet</button>
		                <button data-preset="topleft-1">Top-left, 1 sticker</button>
		            </div>
		        </div>
		        <div class="picker-row">
		            <span class="summary" id="summary"></span>
		            <button class="print-btn" id="printBtn">\uD83D\uDDA8 Print</button>
		        </div>
		    </div>

		    <div class="sheet">${cellsHtml}</div>

		    <script>
		        const PRODUCT_ID = ${JSON.stringify(id)};

		        // Same helpers as the preview (copied in from home.js as source).
		        ${renderStickerBarcode.toString()}
		        ${fitStickerNames.toString()}

		        // Render all 24 SVG barcodes once
		        document.querySelectorAll('.mcs-bc').forEach(function (svg) {
		            renderStickerBarcode(svg, PRODUCT_ID);
		        });
		        fitStickerNames(document);

		        const rowInput = document.getElementById('startRow');
		        const colInput = document.getElementById('startCol');
		        const cntInput = document.getElementById('count');
		        const summary  = document.getElementById('summary');
		        const cells    = document.querySelectorAll('.cell');
		        const printBtn = document.getElementById('printBtn');

		        function clamp(v, lo, hi) {
		            v = parseInt(v, 10);
		            if (isNaN(v) || v < lo) return lo;
		            if (v > hi) return hi;
		            return v;
		        }

		        function applyLayout() {
		            const row = clamp(rowInput.value, 1, 8);
		            const col = clamp(colInput.value, 1, 3);
		            const requested = clamp(cntInput.value, 1, 24);

		            // Persist clamped values back into inputs (so the user sees what we used)
		            rowInput.value = row;
		            colInput.value = col;

		            // Compute starting cell index (0-based) and the maximum count that fits
		            const startIdx = (row - 1) * 3 + (col - 1);
		            const maxFit   = 24 - startIdx;
		            const count    = Math.min(requested, maxFit);

		            cntInput.value = count;

		            // Mark cells empty/filled
		            cells.forEach(function (cell, i) {
		                const filled = (i >= startIdx && i < startIdx + count);
		                cell.classList.toggle('empty', !filled);
		            });

		            // Build summary text
		            const startLabel = 'R' + row + 'C' + col + ' (#' + (startIdx + 1) + ')';
		            const endIdx = startIdx + count - 1;
		            const endRow = Math.floor(endIdx / 3) + 1;
		            const endCol = (endIdx % 3) + 1;
		            const endLabel = 'R' + endRow + 'C' + endCol + ' (#' + (endIdx + 1) + ')';

		            let msg;
		            if (count === 1) {
		                msg = 'Printing 1 sticker at ' + startLabel;
		            } else {
		                msg = 'Printing ' + count + ' stickers, ' + startLabel + ' \u2192 ' + endLabel;
		            }

		            // Warn if requested count was reduced
		            if (requested > maxFit) {
		                msg += '  \u2014  reduced from ' + requested + ' (only ' + maxFit + ' fit from this position)';
		                summary.classList.add('warn');
		            } else {
		                summary.classList.remove('warn');
		            }
		            summary.textContent = msg;
		        }

		        // Wire inputs
		        [rowInput, colInput, cntInput].forEach(function (el) {
		            el.addEventListener('input', applyLayout);
		        });

		        // Quick presets
		        document.querySelectorAll('.quick button').forEach(function (b) {
		            b.addEventListener('click', function () {
		                if (b.dataset.preset === 'topleft-full') {
		                    rowInput.value = 1; colInput.value = 1; cntInput.value = 24;
		                } else if (b.dataset.preset === 'topleft-1') {
		                    rowInput.value = 1; colInput.value = 1; cntInput.value = 1;
		                }
		                applyLayout();
		            });
		        });

		        printBtn.addEventListener('click', function () {
		            applyLayout();
		            setTimeout(function () { window.print(); }, 100);
		        });

		        applyLayout(); // initial state
		        cntInput.focus(); cntInput.select();
		    <\/script>
		</body></html>`;

		    win.document.write(html);
		    win.document.close();
		}

		function addProduct() {

		    const productId = document.getElementById('productId').value.trim().toUpperCase();
		    const name = document.getElementById('productName').value.trim();
		    const category = document.getElementById('productCategory').value;
		    const description = document.getElementById('productDescription').value.trim();
		    const size = document.getElementById('productSize').value;
		    const color = document.getElementById('productColor').value.trim();
		    const actualPrice = parseFloat(document.getElementById('actualPrice').value);
		    const sellingPrice = parseFloat(document.getElementById('sellingPrice').value);
		    const quantity = parseInt(document.getElementById('quantity').value);

		    //  Frontend validation
		    if (!category || category === 'Select Category') return showNotification("Select Category", 'error');
		    if (!productId) return showNotification("Click Generate to create Product ID", 'error');
		    if (!name) return showNotification("Enter Product Name", 'error');
		    if (!size) return showNotification("Select Size", 'error');
		    if (!color) return showNotification("Enter Color", 'error');
		    if (!actualPrice || actualPrice <= 0) return showNotification("Enter valid Actual Price", 'error');
		    if (!sellingPrice || sellingPrice <= 0) return showNotification("Enter valid Selling Price", 'error');
		    if (sellingPrice > actualPrice) return showNotification("Selling price cannot exceed actual price", 'error');
		    if (!quantity || quantity < 0) return showNotification("Enter valid Quantity", 'error');

		    const newProduct = {
		        productId,
		        name,
		        category,
		        description,
		        size,
		        color,
		        actualPrice,
		        sellingPrice,
		        quantity
		    };

		    fetch('/api/products', {
		        method: 'POST',
		        headers: {
		            'Content-Type': 'application/json'
		        },
		        body: JSON.stringify(newProduct)
		    })
		    .then(async response => {
		        if (!response.ok) {
		            const errorMessage = await response.text();
		            throw new Error(errorMessage);
		        }
		        return response.json();
		    })
		    .then(data => {
		        fetchProducts();   
		        clearAddForm();
		        showNotification('Product added successfully!', 'success');
		    })
		    .catch(error => {
		        showNotification(error.message, 'error');
		    });
		}

		// 🔥 Load Inventory Table
		function loadInventoryTable() {

		    const tableBody = document.getElementById("inventoryTableBody");

		    // Build the whole table markup in ONE string, then assign once.
		    // (Appending with `innerHTML +=` per row re-parses the table each time
		    //  → O(n²); with 700+ products that is very slow.)
		    const rows = products.map(product => {
		        const safeName = (product.name || '').replace(/'/g, "\\'");
		        return `
		            <tr>
		                <td>${product.productId}</td>
		                <td>${product.name}</td>
		                <td>${product.category}</td>
		                <td>${product.size}</td>
		                <td>${product.color}</td>
		                <td>${product.actualPrice}</td>
		                <td>${product.sellingPrice}</td>
		                <td>${product.quantity}</td>
		                <td class="barcode-cell">
		                    <svg class="inv-barcode" data-code="${product.productId}"></svg>
		                    <i class="fa-solid fa-print action-icon print-icon"
		                       title="Print Barcode"
		                       onclick="printBarcodeLabel('${product.productId}', '${safeName}')"></i>
		                </td>
		            </tr>
		        `;
		    });
		    tableBody.innerHTML = rows.join('');

		    // Re-apply current search filter (also refreshes the pager, which in turn
		    // lazily renders barcodes for the visible rows via onRefresh).
		    filterInventoryTable();
		}

		// Render barcodes ONLY for rows that are currently visible and not yet drawn.
		// Called by the inventory pager's onRefresh, so we never render all 700+
		// barcodes up front — only the ~page-worth actually on screen.
		function renderVisibleInventoryBarcodes() {
		    document.querySelectorAll('#inventoryTableBody tr').forEach(row => {
		        if (row.style.display === 'none') return;
		        const svg = row.querySelector('.inv-barcode');
		        if (!svg || svg.dataset.rendered === '1') return;
		        const code = svg.getAttribute('data-code');
		        try {
		            JsBarcode(svg, code, {
		                format: "CODE128",
		                width: 1.3,
		                height: 30,
		                // Product ID under the bars. Bold to match the sticker.
		                fontSize: 14,
		                fontOptions: "bold",
		                displayValue: true,
		                margin: 2
		            });
		            svg.dataset.rendered = '1';
		        } catch (e) {
		            console.error("Inventory barcode render failed for", code, e);
		        }
		    });
		}

		// Search / filter the inventory table client-side.
		// Marks non-matching rows with data-filter-hidden="1"; pager decides which
		// of the matching rows to actually show (first N).
		function filterInventoryTable() {

		    const input = document.getElementById('inventorySearch');
		    if (!input) return;
		    const q = input.value.trim().toLowerCase();

		    document.querySelectorAll('#inventoryTableBody tr').forEach(row => {
		        const text = row.innerText.toLowerCase();
		        const match = !q || text.includes(q);
		        row.dataset.filterHidden = match ? '0' : '1';
		    });

		    // Changing the filter resets pagination to the first page
		    inventoryPager.reset();
		}

		
		function loadProductSelect() {
			const select = document.getElementById('selectProduct');
            select.innerHTML = '<option value="">Select Product</option>';
            
            products.forEach(product => {
                if (product.quantity > 0) {
                    const option = document.createElement('option');
                    option.value = product.productId;
                    option.textContent = `${product.productId} - ${product.name} - - ${product.color} - ₹${product.sellingPrice} (${product.quantity} available)`;
                    select.appendChild(option);
                }
            });
		}
		
		
        // Search Product for Edit (also triggered by barcode scanners on Enter)
        function searchProduct(event) {
            const searchTerm = document.getElementById('searchProduct').value.trim().toLowerCase();
            if (!searchTerm) return;

            // Prefer exact Product ID match (scanner case)
            let product = products.find(p => p.productId.toLowerCase() === searchTerm);

            // Otherwise fall back to partial match (manual typing case)
            if (!product) {
                product = products.find(p =>
                    p.productId.toLowerCase().includes(searchTerm) ||
                    (p.name || '').toLowerCase().includes(searchTerm)
                );
            }

            if (product) {
                document.getElementById('editCategory').value = product.category || '';
                document.getElementById('editName').value = product.name;
                document.getElementById('editDescription').value = product.description || '';
                document.getElementById('editSize').value = product.size || '';
                document.getElementById('editColor').value = product.color || '';
                document.getElementById('editActualPrice').value = product.actualPrice;
                document.getElementById('editSellingPrice').value = product.sellingPrice;
                document.getElementById('editQuantity').value = product.quantity;
            } else if (event && isEnterKey(event)) {
                showNotification('Product not found', 'error');
            }
        }

		function updateProduct() {

		    const searchTerm = document.getElementById('searchProduct').value.trim().toLowerCase();

		    if (!searchTerm) {
		        return showNotification("Select Product to Update", "error");
		    }

		    // Prefer exact ID match (scanner case), then partial match (manual typing)
		    let product = products.find(p => p.productId.toLowerCase() === searchTerm);
		    if (!product) {
		        product = products.find(p =>
		            p.productId.toLowerCase().includes(searchTerm) ||
		            (p.name || '').toLowerCase().includes(searchTerm)
		        );
		    }

		    if (!product) {
		        return showNotification("Product not found", "error");
		    }

		    const productId = product.productId;

		    const updatedProduct = {
		        productId: productId,
		        category: document.getElementById('editCategory').value,
		        name: document.getElementById('editName').value,
		        description: document.getElementById('editDescription').value,
		        size: document.getElementById('editSize').value,
		        color: document.getElementById('editColor').value,
		        actualPrice: parseFloat(document.getElementById('editActualPrice').value),
		        sellingPrice: parseFloat(document.getElementById('editSellingPrice').value), // ✅ fixed
		        quantity: parseInt(document.getElementById('editQuantity').value)
		    };

		    fetch(`/api/products/${productId}`, {
		        method: 'PUT',
		        headers: {
		            'Content-Type': 'application/json'
		        },
		        body: JSON.stringify(updatedProduct)
		    })
		    .then(async response => {
		        if (!response.ok) {
		            const errorMessage = await response.text();
		            throw new Error(errorMessage);
		        }
		        return response.json();
		    })
		    .then(data => {
		        fetchProducts();   // reload from DB
				clearEditForm();
		        showNotification('Product updated successfully!', 'success');
		    })
		    .catch(error => {
		        showNotification(error.message, 'error');
		    });
		}



		function removeProduct() {

		    const input = document.getElementById('removeProductId').value.trim();

		    if (!input) {
		        return showNotification("Enter Product ID or Name", "error");
		    }

		    // Resolve to a real productId: exact ID match first, then exact name, then partial
		    const q = input.toLowerCase();
		    let product = products.find(p => p.productId.toLowerCase() === q);
		    if (!product) product = products.find(p => (p.name || '').toLowerCase() === q);
		    if (!product) {
		        const matches = products.filter(p =>
		            p.productId.toLowerCase().includes(q) ||
		            (p.name || '').toLowerCase().includes(q)
		        );
		        if (matches.length === 1) product = matches[0];
		        else if (matches.length > 1) {
		            return showNotification("Multiple matches \u2014 pick one from the list", "error");
		        }
		    }

		    if (!product) return showNotification("Product not found", "error");

		    if (!confirm(`Remove "${product.name}" (${product.productId}) ?`)) return;

		    fetch(`/api/products/${product.productId}`, {
		        method: 'DELETE'
		    })
		    .then(async response => {
		        if (!response.ok) {
		            const errorMessage = await response.text();
		            throw new Error(errorMessage);
		        }
		        return response.text();
		    })
		    .then(message => {
		        fetchProducts();
		        document.getElementById('removeProductId').value = '';
		        const list = document.getElementById('removeMatchList');
		        if (list) list.innerHTML = '';
		        showNotification(message, 'success');
		    })
		    .catch(error => {
		        showNotification(error.message, 'error');
		    });
		}

		// Live list of matches under the Remove input (fallback when scanner is unavailable)
		function filterRemoveMatches(event) {
		    const input = document.getElementById('removeProductId');
		    const list = document.getElementById('removeMatchList');
		    if (!input || !list) return;

		    const q = input.value.trim().toLowerCase();

		    // Pressing Enter with an exact match triggers delete directly (scanner flow)
		    if (event && isEnterKey(event)) {
		        const exact = products.find(p => p.productId.toLowerCase() === q);
		        if (exact) { removeProduct(); return; }
		    }

		    if (!q) { list.innerHTML = ''; return; }

		    const matches = products.filter(p =>
		        p.productId.toLowerCase().includes(q) ||
		        (p.name || '').toLowerCase().includes(q)
		    ).slice(0, 8);

		    if (matches.length === 0) {
		        list.innerHTML = '<div class="match-empty">No products match</div>';
		        return;
		    }

		    list.innerHTML = matches.map(p =>
		        `<div class="match-item" onclick="document.getElementById('removeProductId').value='${p.productId}'; document.getElementById('removeMatchList').innerHTML='';">
		            <strong>${p.productId}</strong> \u2014 ${p.name} <span class="muted">(${p.color}, qty ${p.quantity})</span>
		        </div>`
		    ).join('');
		}
		
		// Billing On value that means "flat rupee discount". Kept in one place
		// because it is compared in several spots.
		const FLAT_MODE = "Offer (₹)";

		const billingOn = document.getElementById("billingOn");
	    const discount = document.getElementById("discount");
	    const appliedOn = document.getElementById("appliedOn");

	    // ---- Flat discount: live validation -------------------------------
	    // The cashier should see the problem while typing, not only after
	    // tapping Add.
	    function clearFlatDiscountWarning() {
	        const el = document.getElementById("discountFlat");
	        if (el) el.style.borderColor = "";
	    }

	    function markFlatDiscountInvalid() {
	        const el = document.getElementById("discountFlat");
	        if (el) el.style.borderColor = "#dc2626";
	    }

	    /**
	     * Render a discount for display and for storage.
	     *
	     * A percentage is held as a bare number ("20") and needs the % appended;
	     * a flat amount is already "₹200.00" and must be left alone, or it would
	     * be written to the invoice as "₹200.00%".
	     */
	    function formatDiscount(value) {
	        const s = String(value == null ? '0' : value);
	        return s.indexOf("₹") === 0 ? s : s + "%";
	    }

	    /**
	     * Billing type for display.
	     *
	     * Percentage offers are STORED as plain "Offer" — that is what every
	     * historical bill already contains, and they were all percentage
	     * discounts. Relabelling at display time keeps old and new bills reading
	     * the same; changing the stored value would leave older bills showing
	     * "Offer" next to newer ones showing "Offer (%)".
	     */
	    function formatBillingType(value) {
	        return value === 'Offer' ? 'Offer (%)' : (value || '');
	    }

	    /**
	     * Base unit price a discount is taken off, honouring Applied On.
	     * Returns null when Applied On has not been chosen yet.
	     */
	    function discountBasePrice(product) {
	        const applied = document.getElementById("appliedOn").value;
	        if (!applied) return null;
	        return applied === "Actual Price" ? product.actualPrice : product.sellingPrice;
	    }

	    // Billing On drives which discount control is shown:
	    //   General    -> neither (no discount)
	    //   Offer      -> percentage dropdown,  label "Discount (%)"
	    //   Offer (₹)  -> flat amount textbox,  label "Discount (₹)"
	    // Applied On stays active for both Offer modes, because a flat ₹200 off
	    // the actual price is not the same as ₹200 off the selling price.
	    function applyBillingMode() {
	        const mode       = billingOn.value;
	        const flatInput  = document.getElementById("discountFlat");
	        const label      = document.getElementById("discountLabel");
	        const isFlat     = mode === FLAT_MODE;
	        const isOffer    = mode === "Offer" || isFlat;

	        label.textContent = isFlat ? "Discount (₹)" : "Discount (%)";

	        discount.style.display  = isFlat ? "none" : "";
	        flatInput.style.display = isFlat ? "" : "none";

	        discount.disabled   = !isOffer || isFlat;
	        flatInput.disabled  = !isFlat;
	        appliedOn.disabled  = !isOffer;

	        // Clear whatever is no longer in use so a stale value cannot be
	        // picked up by the next item added to the bill.
	        if (!isOffer) { discount.value = ""; flatInput.value = ""; appliedOn.value = ""; }
	        else if (isFlat) discount.value = "";
	        else flatInput.value = "";

	        clearFlatDiscountWarning();
	    }

	    billingOn.addEventListener("change", applyBillingMode);
	    applyBillingMode();   // also run on load, so a pre-selected mode is honoured

	    // Live feedback while typing. Only the lower bound can be checked here —
	    // the upper bound is the product's price, and no product is chosen until
	    // Add is pressed, so that check lives in addToBill().
	    const discountFlatInput = document.getElementById("discountFlat");
	    if (discountFlatInput) {
	        discountFlatInput.addEventListener("input", function () {
	            const v = parseFloat(this.value);
	            if (this.value !== "" && (isNaN(v) || v < 1)) markFlatDiscountInvalid();
	            else clearFlatDiscountWarning();
	        });
	    }

        // Add to Bill
        function addToBill() {
            const productId = document.getElementById('selectProduct').value;
            const quantity = parseInt(document.getElementById('productQuantity').value);
			
			const billingOn = document.getElementById("billingOn").value;
		    const discountPercent = parseFloat(document.getElementById("discount").value);
		    const appliedOn = document.getElementById("appliedOn").value;
            
            if (!productId) {
                showNotification('Please Select a Product..!', 'error');
                return;
            }
			
			if(!billingOn){
				showNotification('Please Select Billing On..!', 'error');
				return;
			}
            
            const product = products.find(p => p.productId === productId);
            
            if (product.quantity < quantity) {
                showNotification('Insufficient quantity!', 'error');
                return;
            }
            
			let finalPrice = product.sellingPrice; // default
			let discountLabel = '0';

			if (billingOn === "Offer" || billingOn === FLAT_MODE) {

		        if (!appliedOn) {
		            showNotification("Please select the applied price type", 'error');
		            return;
		        }

		        const basePrice = appliedOn === "Actual Price"
		                        ? product.actualPrice
		                        : product.sellingPrice;

		        if (billingOn === FLAT_MODE) {
		            // ---- Flat rupee discount, applied PER UNIT ----
		            // Per unit keeps it consistent with the percentage option,
		            // where the % comes off the unit price and is then
		            // multiplied by quantity.
		            const flatRaw = document.getElementById("discountFlat").value;
		            const flat    = parseFloat(flatRaw);

		            if (!flatRaw || isNaN(flat)) {
		                showNotification("Enter the discount amount in ₹", 'error');
		                markFlatDiscountInvalid();
		                return;
		            }
		            if (flat < 1) {
		                showNotification("Discount must be at least ₹1", 'error');
		                markFlatDiscountInvalid();
		                return;
		            }
		            if (flat > basePrice) {
		                showNotification(
		                    "Discount ₹" + flat.toFixed(2) + " is more than the "
		                    + appliedOn.toLowerCase() + " of ₹" + basePrice
		                    + " for " + product.name + ". Item not added.", 'error');
		                markFlatDiscountInvalid();
		                return;
		            }

		            clearFlatDiscountWarning();
		            // Round to paise so the line totals always add up exactly.
		            finalPrice    = Math.round((basePrice - flat) * 100) / 100;
		            discountLabel = "₹" + flat.toFixed(2);

		        } else {
		            // ---- Percentage discount (unchanged) ----
		            if (!discountPercent) {
		                showNotification("Please select discount and applied price type", 'error');
		                return;
		            }
		            finalPrice    = basePrice - (basePrice * discountPercent / 100);
		            discountLabel = String(discountPercent);
		        }
		    }
			
            // Merge into an existing line ONLY when it is priced identically.
            //
            // Matching on product id alone was wrong: the same saree billed as
            // General, then Offer (%) 20, then Offer (₹) 200 all collapsed into
            // one line and every unit silently took the price of whichever was
            // added first. Billing type, Applied On and the discount all change
            // the unit price, so all three are part of the identity of a line.
            const existingItem = currentBill.find(item =>
                   item.id          === productId
                && item.billingType === billingOn
                && item.applied     === ((billingOn === "Offer" || billingOn === FLAT_MODE) ? appliedOn : "Selling Price")
                && String(item.discount) === String(discountLabel)
                && Number(item.price)    === Number(finalPrice)
            );

            if (existingItem) {
                existingItem.quantity += quantity;
            } else {
                currentBill.push({
					billingType: billingOn,
                    id: product.productId,
                    name: product.name,
                    color: product.color,
					applied: (billingOn === "Offer" || billingOn === FLAT_MODE) ? appliedOn : "Selling Price",
					discount: discountLabel,
					// Price this line was discounted FROM. Captured now because
					// product prices change, and a reprint must show the figure
					// that was actually used on the day.
					basePrice: (billingOn === "Offer" || billingOn === FLAT_MODE)
					           ? (appliedOn === "Actual Price" ? product.actualPrice : product.sellingPrice)
					           : product.sellingPrice,
                    price: finalPrice,
                    quantity: quantity
                });
            }
            
            // Reduce from inventory
            product.quantity -= quantity;
            
            updateBillDisplay();
            loadInventoryTable();
            loadProductSelect();
        }

        // Update Bill Display
        function updateBillDisplay() {
            const tbody = document.getElementById('billBody');
            tbody.innerHTML = '';
            let total = 0;
            
            currentBill.forEach((item, index) => {
                const row = tbody.insertRow();
                const itemTotal = item.price * item.quantity;
                total += itemTotal;
                
                // Column order: Product, Color, Base Price, Bill Type,
                // Applied On, Discount, Unit Price, Quantity, Total, Action.
                row.innerHTML = `
                    <td>${item.name}</td>
                    <td>${item.color}</td>
                    <td>₹${item.basePrice != null ? item.basePrice : item.price}</td>
					<td>${formatBillingType(item.billingType)}</td>
					<td>${item.applied}</td>
					<td>${formatDiscount(item.discount)}</td>
                    <td>₹${item.price}</td>
					<td>${item.quantity}</td>
					<td>₹${itemTotal}</td>
					<td>
						<i class="fa-solid fa-trash action-icon delete-icon"
						       onclick="removeFromBill(${index})"
						       title="Remove this line"></i>
					</td>
                `;
            });
            
            document.getElementById('billTotal').textContent = `₹${total}`;
        }
		
		// Takes the ROW INDEX, not a product id. The same product can now appear
		// on several lines at different prices, so a product id no longer
		// identifies one line — removing by id deleted whichever line happened to
		// come first, not the one whose bin was clicked.
		function removeFromBill(itemIndex) {

		    if (itemIndex == null || itemIndex < 0 || itemIndex >= currentBill.length) return;

		    const item = currentBill[itemIndex];

		    // Restore quantity back to inventory
		    const product = products.find(p => p.productId === item.id);
		    if (product) {
		        product.quantity += item.quantity;
		    }

		    // Remove item from bill
		    currentBill.splice(itemIndex, 1);

		    updateBillDisplay();
		    loadInventoryTable();
		    loadProductSelect();
		}


		// True from the moment Generate Bill is pressed until the server has
		// answered. Without this the button stayed live while the request was in
		// flight, so a second press sent the SAME basket again and the shop got two
		// identical bills — and the stock was deducted twice.
		let billSubmitInFlight = false;

		function generateBill() {

		    if (billSubmitInFlight) return;

		    if (currentBill.length === 0) {
		        showNotification('No items in bill', 'error');
		        return;
		    }

		    const sellerName = document.getElementById("sellerName").value;
		    const buyerName = document.getElementById("buyerName").value;
		    const buyerMobile = document.getElementById("buyerMobile").value;
		    const paymentMode = document.getElementById("paymentMode").value;

		    if (!sellerName) return showNotification('Please Select a Seller..!', 'error');
		    if (!buyerName) return showNotification('Please Enter Buyer Name..!', 'error');
		    if (buyerMobile.length !== 10) return showNotification('Enter Valid Mobile..!', 'error');
		    if (!paymentMode) return showNotification('Select Payment Mode..!', 'error');

		    // Lock the button before the request leaves, not after it returns.
		    const genBtn = document.getElementById('generateBillBtn');
		    billSubmitInFlight = true;
		    if (genBtn) {
		        genBtn.dataset.originalLabel = genBtn.innerHTML;
		        genBtn.disabled = true;
		        genBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving…';
		    }

		    // 🔥 Send only RAW data to backend
		    fetch("/api/invoice/save", {
		        method: "POST",
		        headers: {
		            "Content-Type": "application/json"
		        },
		        body: JSON.stringify({
		            sellerName: sellerName,
		            buyerName: buyerName,
		            buyerMobile: buyerMobile,
		            paymentMode: paymentMode,
		            items: currentBill.map(item => ({
		                productId: item.id,
		                description: item.name,
		                billOn: item.billingType,
		                color: item.color,
		                discount: formatDiscount(item.discount),
		                basePrice: item.basePrice,
		                appliedOn: item.applied,
		                price: item.price,
		                quantity: item.quantity
		            }))
		        })
		    })
		    .then(async response => {
		        const data = await response.json().catch(() => ({}));
		        if (!response.ok) {
		            throw new Error(data.error || "Server error");
		        }
		        return data;
		    })
		    .then(data => {

		        // 🔥 Backend returns generated bill number
		        const billNo = data.billNo;

		        // Clear the basket FIRST. This used to run after window.open() and
		        // fetchInvoices(), so anything that went wrong opening the invoice
		        // tab (a popup blocker, a slow new window) left the items still on
		        // screen — and pressing Generate Bill again billed them a second time.
		        currentBill = [];
		        updateBillDisplay();

		        fetchInvoices();
		        window.open("/invoice/" + billNo, "_blank");
		    })
		    .catch(error => {
		        console.error("Error:", error);
		        showNotification(error.message || "Failed to save invoice", "error");
		    })
		    .finally(() => {
		        // Released on BOTH paths: after a failure the basket is untouched and
		        // the cashier must be able to try again.
		        billSubmitInFlight = false;
		        if (genBtn) {
		            genBtn.disabled = false;
		            if (genBtn.dataset.originalLabel) genBtn.innerHTML = genBtn.dataset.originalLabel;
		        }
		    });
		}
		
		function fetchInvoices() {

		    fetch("/api/invoice/all")
		        .then(response => {
		            console.log("Status:", response.status);
		            return response.json();
		        })
		        .then(invoices => {

		            const tbody = document.getElementById('pastBusinessBody');
		            tbody.innerHTML = '';

		            if (!Array.isArray(invoices) || invoices.length === 0) {

		                tbody.innerHTML = `
		                    <tr>
		                        <td colspan="9" style="text-align:center;color:#999;">
		                            <i class="fas fa-inbox"></i> No past business records
		                        </td>
		                    </tr>
		                `;
		                pastBusinessPager.refresh();
		                return;
		            }

		            invoices.forEach(invoice => {

		                const row = tbody.insertRow();

		                row.innerHTML = `
		                    <td>${invoice.billNo}</td>
		                    <td>${invoice.invoiceDate}</td>
		                    <td>${invoice.invoiceTime}</td>
		                    <td>${invoice.sellerName}</td>
							<td>${invoice.buyerName}</td>
		                    <td>₹${invoice.totalAmount}</td>
		                    <td>${invoice.paymentMode}</td>
							<td>
							    <i class="fa-solid fa-eye action-icon view-icon"
							       onclick="viewBill('${invoice.billNo}')"
							       title="View Invoice"></i>
							</td>

							<td>
							    <i class="fa-solid fa-trash action-icon delete-icon"
							       onclick="deleteBill('${invoice.billNo}')"
							       title="Delete Invoice"></i>
							</td>
		                `;
		            });

		            // Re-apply current search filter (also refreshes the pager)
		            filterPastBusinessTable();
		        })
		        .catch(error => {
		            console.error("Error fetching invoices:", error);
		        })
		        .finally(() => loaderStageReady('invoices'));
		}
		
		function populatePastBusinessTable(data) {

		    const tbody = document.getElementById("pastBusinessBody");
		    tbody.innerHTML = "";

		    if (data.length === 0) {
		        tbody.innerHTML = `
		            <tr>
		                <td colspan="9" style="text-align:center; color:#999;">
		                    No records found
		                </td>
		            </tr>
		        `;
		        pastBusinessPager.refresh();
		        return;
		    }

		    let _pbHtml = '';
		    data.forEach(invoice => {

		        let row = `
		            <tr>
					<td>${invoice.billNo}</td>
                    <td>${invoice.invoiceDate}</td>
                    <td>${invoice.invoiceTime}</td>
                    <td>${invoice.sellerName}</td>
					<td>${invoice.buyerName}</td>
                    <td>₹${invoice.totalAmount}</td>
                    <td>${invoice.paymentMode}</td>
					<td>
					    <i class="fa-solid fa-eye action-icon view-icon"
					       onclick="viewBill('${invoice.billNo}')"
					       title="View Invoice"></i>
					</td>

					<td>
					    <i class="fa-solid fa-trash action-icon delete-icon"
					       onclick="deleteBill('${invoice.billNo}')"
					       title="Delete Invoice"></i>
					</td>
		            </tr>
		        `;

		        _pbHtml += row;
		    });
		    tbody.innerHTML = _pbHtml;

		    // Re-apply current search filter (also refreshes the pager)
		    filterPastBusinessTable();
		}

		function viewBill(billNo) {
			
		    window.open("/invoice/" + billNo, "_blank");
		}
		
		function deleteBill(billNo) {

		    if (!confirm("Are you sure you want to delete this invoice?")) return;

		    fetch("/api/invoice/" + billNo, {
		        method: "DELETE"
		    })
		    .then(response => {
		        if (!response.ok) {
		            throw new Error("Delete failed");
		        }

		        showNotification("Bill " + billNo + " deleted successfully..!" , "success");
		        fetchInvoices();
		    })
		    .catch(err => {
		        console.error(err);
		        showNotification("Error deleting bill..!", "error");
		    });
		}

		function filterBusiness(type, ev) {

		    const buttons = document.querySelectorAll('.filter-btn');
		    buttons.forEach(btn => btn.classList.remove('active'));
		    // Highlight the clicked button. Use closest() so clicking the icon/text
		    // inside the button still lights up the button itself (not the <i>).
		    const evt = ev || window.event;
		    let clickedBtn = evt && evt.target ? evt.target.closest('.filter-btn') : null;
		    if (!clickedBtn) {
		        // Fallback (e.g. programmatic call): match by the type in the onclick.
		        clickedBtn = Array.from(buttons).find(b =>
		            (b.getAttribute('onclick') || '').includes("'" + type + "'"));
		    }
		    if (clickedBtn) clickedBtn.classList.add('active');

		    let today = new Date();
		    let startDate;
		    let endDate = today.toISOString().split("T")[0];

		    if (type === "week") {
		        let lastWeek = new Date();
		        lastWeek.setDate(today.getDate() - 7);
		        startDate = lastWeek.toISOString().split("T")[0];

		    } else if (type === "month") {
		        let firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
		        startDate = firstDay.toISOString().split("T")[0];

		    } else if (type === "all") {
		        fetchInvoices(); // existing function
		        return;
		    }

		    fetchFilteredInvoices(startDate, endDate);
		}

		function applyDateRange() {

		    const start = document.getElementById('startDate').value;
		    const end = document.getElementById('endDate').value;

		    if (!start || !end) {
		        alert('Please select both start and end dates');
		        return;
		    }

		    fetchFilteredInvoices(start, end);
		}
		
		function fetchFilteredInvoices(start, end) {

		    fetch(`/api/invoice/filter?start=${start}&end=${end}`)
		        .then(response => response.json())
		        .then(data => {
		            populatePastBusinessTable(data);
		        })
		        .catch(error => console.error(error))
		        .finally(() => loaderStageReady('invoices'));
		}

		function exportData(type) {

		    showNotification(`Preparing ${type.toUpperCase()} file...`, 'success');

		    if (type === "excel") {
		        window.location.href = "/api/invoice/export/excel";
		    }
		    else if (type === "pdf") {
		        window.location.href = "/api/invoice/export/pdf";
		    }
		    else if (type === "print") {
		        window.print();
		    }
		}

		// Scanner / typed-ID handler for the Generate-Bill section.
		// Triggered on Enter: looks up the product by exact ID, sets the
		// existing Select Product dropdown, then invokes the existing addToBill().
		// Set when keydown already handled this press, so the keyup fallback
		// below does not add the same item a second time.
		let scanHandledOnKeydown = false;

		function scanAddToBill(event) {
		    if (!isEnterKey(event)) {
		        // Not Enter (or an Android IME keydown reporting 229) — remember
		        // that keydown did NOT handle it, so keyup can pick it up.
		        scanHandledOnKeydown = false;
		        return;
		    }
		    scanHandledOnKeydown = true;
		    if (event.preventDefault) event.preventDefault();
		    doScanAddToBill();
		}

		// Android fallback. When the IME swallows the keydown, the keyup still
		// reports the real Enter, so the item is added — focus is restored by
		// doScanAddToBill() afterwards.
		function scanAddToBillKeyup(event) {
		    if (isEnterKey(event) && !scanHandledOnKeydown) doScanAddToBill();
		    scanHandledOnKeydown = false;
		}

		function doScanAddToBill() {

		    const input = document.getElementById('scanToBill');
		    const code = input.value.trim();
		    if (!code) return;

		    const q = code.toLowerCase();
		    let product = products.find(p => p.productId.toLowerCase() === q);
		    if (!product) {
		        product = products.find(p =>
		            p.productId.toLowerCase().includes(q) ||
		            (p.name || '').toLowerCase().includes(q)
		        );
		    }

		    if (!product) {
		        showNotification('Product not found for "' + code + '"', 'error');
		        input.select();
		        return;
		    }

		    if (product.quantity <= 0) {
		        showNotification('Out of stock: ' + product.name, 'error');
		        input.select();
		        return;
		    }

		    // Select the product in the dropdown then reuse existing addToBill()
		    const select = document.getElementById('selectProduct');
		    select.value = product.productId;

		    // Default quantity to 1 if blank or < 1
		    const qtyEl = document.getElementById('productQuantity');
		    if (!qtyEl.value || parseInt(qtyEl.value) < 1) qtyEl.value = 1;

		    addToBill();

		    // Reset scan input so the next scan is clean
		    input.value = '';
		    input.focus();
		}

		// ===== CAMERA BARCODE SCANNING (Generate Bill) =====
		// A third way to enter a Product Id, beside the hand scanner and typing.
		// Labels are printed as CODE128 by JsBarcode, so that is the only format
		// the reader looks for: faster, and fewer misreads.
		//
		// Uses html5-qrcode (it reads 1D barcodes too, despite the name). It uses
		// the browser's built-in BarcodeDetector where there is one (Chrome on
		// Android) and its own decoder elsewhere. Loaded on first use only, so
		// the dashboard does not pay ~370 KB for a feature that may not be used.
		//
		// Browsers only allow the camera on HTTPS pages or on localhost.
		const SCANNER_LIB_URL = 'https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js';

		// The camera sees the same barcode on many frames in a row. A code is
		// accepted again only after it has been OUT of view for this long, so
		// holding a sticker up does not add it repeatedly. To bill a second unit
		// of the same product: move it away, then scan again.
		const CAMERA_SAME_CODE_GAP_MS = 2000;

		let scannerLibPromise = null;
		let cameraScanner     = null;   // Html5Qrcode instance while running
		let cameraSession     = 0;      // bumped on open/close; stale async work checks it
		let cameraList        = [];
		let currentCameraId   = null;
		let lastCameraCode    = '';
		let lastCameraCodeAt  = 0;
		let cameraAddedCount  = 0;
		let cameraSwitching   = false;
		let scanAudioCtx      = null;   // for the scan beep

		function loadScannerLibrary() {
		    if (window.Html5Qrcode) return Promise.resolve();
		    if (!scannerLibPromise) {
		        scannerLibPromise = new Promise((resolve, reject) => {
		            const s = document.createElement('script');
		            s.src = SCANNER_LIB_URL;
		            s.async = true;
		            s.onload = () => resolve();
		            s.onerror = () => {
		                scannerLibPromise = null;   // let the next open retry
		                s.remove();
		                reject(new Error('Scanner library failed to load'));
		            };
		            document.head.appendChild(s);
		        });
		    }
		    return scannerLibPromise;
		}

		function setCameraStatus(text, kind) {
		    const el = document.getElementById('cameraScanStatus');
		    if (!el) return;
		    el.textContent = text;            // textContent: a barcode is untrusted input
		    el.className = 'camera-scan-status' + (kind ? ' ' + kind : '');
		}

		function isCameraModalOpen() {
		    const m = document.getElementById('cameraScanModal');
		    return !!m && m.style.display !== 'none';
		}

		async function openCameraScanner() {
		    if (isCameraModalOpen()) return;

		    if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
		        showNotification('Camera scanning needs the app opened over HTTPS (or on localhost on this computer). '
		            + 'Use the scanner or type the Product ID instead.', 'error');
		        return;
		    }

		    // Browsers only let a page make sound once the user has tapped, so the
		    // beep's audio context is created/resumed here, on the button press.
		    try {
		        const Ctx = window.AudioContext || window.webkitAudioContext;
		        if (Ctx) {
		            scanAudioCtx = scanAudioCtx || new Ctx();
		            if (scanAudioCtx.state === 'suspended') scanAudioCtx.resume();
		        }
		    } catch (e) { /* sound is a nicety */ }

		    const session = ++cameraSession;
		    cameraAddedCount = 0;
		    lastCameraCode   = '';
		    lastCameraCodeAt = 0;
		    document.getElementById('cameraScanCount').textContent = '';
		    document.getElementById('cameraSwitchBtn').style.display = 'none';
		    document.getElementById('cameraScanModal').style.display = 'flex';
		    setCameraStatus('Starting camera…', '');

		    try {
		        await loadScannerLibrary();
		    } catch (e) {
		        if (session === cameraSession) {
		            setCameraStatus('Could not load the scanner. Check the internet connection and try again.', 'err');
		        }
		        return;
		    }
		    if (session !== cameraSession) return;   // closed while loading

		    // Prefer the back camera; a laptop with only a webcam still gets it.
		    const ok = await startCameraStream(null, session);
		    if (ok) loadCameraList(session);
		}

		// Starts the camera. deviceId null = "back camera if there is one".
		async function startCameraStream(deviceId, session) {
		    const scanner = new Html5Qrcode('cameraScanViewport', {
		        formatsToSupport: [Html5QrcodeSupportedFormats.CODE_128],
		        verbose: false
		    });
		    cameraScanner = scanner;

		    const which = deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'environment' };
		    try {
		        await scanner.start(which, {
		            fps: 15,
		            // A wide, short box suits a 1D barcode. Only this area is decoded.
		            qrbox: (vw, vh) => {
		                const w = Math.max(160, Math.min(Math.floor(vw * 0.85), 440));
		                const h = Math.max(70, Math.min(Math.floor(w * 0.42), Math.floor(vh * 0.8)));
		                return { width: w, height: h };
		            },
		            // Ask for HD: thin CODE128 bars are often unreadable at the
		            // browser's default 640x480.
		            videoConstraints: Object.assign({ width: { ideal: 1280 }, height: { ideal: 720 } }, which)
		        }, onCameraCode, () => { /* no barcode in this frame: normal */ });
		    } catch (err) {
		        if (cameraScanner === scanner) cameraScanner = null;
		        try { scanner.clear(); } catch (e) { /* ignore */ }
		        if (session === cameraSession) setCameraStatus(describeCameraError(err), 'err');
		        return false;
		    }

		    if (session !== cameraSession) {          // closed while starting
		        stopScanner(scanner);
		        return false;
		    }
		    try { currentCameraId = scanner.getRunningTrackSettings().deviceId || deviceId; }
		    catch (e) { currentCameraId = deviceId; }
		    setCameraStatus('Point the camera at a barcode', '');
		    return true;
		}

		function describeCameraError(err) {
		    const msg = String((err && (err.name || err.message)) || err || '');
		    if (/NotAllowed|Permission/i.test(msg)) {
		        return 'Camera permission was blocked. Allow the camera for this site in the browser settings, then try again.';
		    }
		    if (/NotFound|not found|Overconstrained/i.test(msg)) {
		        return 'No camera was found on this device.';
		    }
		    if (/NotReadable|TrackStart|in use|Could not start/i.test(msg)) {
		        return 'The camera is busy in another app or tab. Close it and try again.';
		    }
		    return 'Could not start the camera. ' + msg;
		}

		// "Switch Camera" only appears when there is more than one camera.
		async function loadCameraList(session) {
		    try {
		        const cams = await Html5Qrcode.getCameras();
		        if (session !== cameraSession) return;
		        cameraList = cams || [];
		        document.getElementById('cameraSwitchBtn').style.display =
		            cameraList.length > 1 ? '' : 'none';
		    } catch (e) { /* switching is optional */ }
		}

		async function switchScanCamera() {
		    if (cameraSwitching || cameraList.length < 2) return;
		    cameraSwitching = true;
		    const session = cameraSession;
		    try {
		        const idx  = cameraList.findIndex(c => c.id === currentCameraId);
		        const next = cameraList[(idx + 1) % cameraList.length];
		        setCameraStatus('Switching camera…', '');
		        await stopScanner(cameraScanner);
		        cameraScanner = null;
		        if (session !== cameraSession) return;
		        await startCameraStream(next.id, session);
		    } finally {
		        cameraSwitching = false;
		    }
		}

		async function stopScanner(scanner) {
		    if (!scanner) return;
		    try { await scanner.stop(); } catch (e) { /* was not running */ }
		    try { scanner.clear(); } catch (e) { /* ignore */ }
		}

		function closeCameraScanner() {
		    cameraSession++;                         // cancels any start still in progress
		    const scanner = cameraScanner;
		    cameraScanner = null;
		    stopScanner(scanner);                    // releases the camera (light goes off)
		    const m = document.getElementById('cameraScanModal');
		    if (m) m.style.display = 'none';
		}

		// Called by the library for every frame that contains a barcode.
		function onCameraCode(decodedText) {
		    const code = String(decodedText || '').trim();
		    if (!code) return;

		    const now = Date.now();
		    const sameAsLast = code === lastCameraCode && (now - lastCameraCodeAt) < CAMERA_SAME_CODE_GAP_MS;
		    lastCameraCode   = code;
		    lastCameraCodeAt = now;                  // refreshed while it stays in view
		    if (sameAsLast) return;

		    // EXACT match only. Typed entries also fall back to a partial match,
		    // but a camera misread could then quietly bill a different product.
		    const q = code.toLowerCase();
		    const product = products.find(p => (p.productId || '').toLowerCase() === q);

		    if (!product) {
		        setCameraStatus('No product with ID "' + code + '"', 'err');
		        cameraFeedback(false);
		        return;
		    }
		    if (product.quantity <= 0) {
		        setCameraStatus('Out of stock: ' + product.name + ' (' + product.productId + ')', 'err');
		        cameraFeedback(false);
		        return;
		    }

		    // Same path as the hand scanner: select it, then the existing addToBill(),
		    // so billing type, discount and stock checks all apply unchanged.
		    document.getElementById('selectProduct').value = product.productId;
		    const qtyEl = document.getElementById('productQuantity');
		    if (!qtyEl.value || parseInt(qtyEl.value) < 1) qtyEl.value = 1;

		    // addToBill() returns nothing either way, but on success it takes the
		    // quantity off the product. Its own error toasts sit behind this
		    // dialog, so report the outcome here.
		    const stockBefore = product.quantity;
		    addToBill();
		    if (product.quantity < stockBefore) {
		        cameraAddedCount += (stockBefore - product.quantity);
		        setCameraStatus('Added: ' + product.name + ' (' + product.productId + ')', 'ok');
		        document.getElementById('cameraScanCount').textContent =
		            cameraAddedCount + (cameraAddedCount === 1 ? ' item' : ' items') + ' added in this scan session';
		        cameraFeedback(true);
		    } else {
		        setCameraStatus('Not added: ' + product.name + '. Check Billing On / Discount / Quantity, then scan again.', 'err');
		        cameraFeedback(false);
		    }
		}

		// Beep + vibrate, so the counter can keep their eyes on the product.
		function cameraFeedback(ok) {
		    try { if (navigator.vibrate) navigator.vibrate(ok ? 80 : [60, 60, 60]); } catch (e) { /* ignore */ }
		    try {
		        const Ctx = window.AudioContext || window.webkitAudioContext;
		        if (!Ctx) return;
		        scanAudioCtx = scanAudioCtx || new Ctx();
		        const osc  = scanAudioCtx.createOscillator();
		        const gain = scanAudioCtx.createGain();
		        osc.frequency.value = ok ? 1500 : 320;
		        gain.gain.value = 0.08;
		        osc.connect(gain);
		        gain.connect(scanAudioCtx.destination);
		        const t = scanAudioCtx.currentTime;
		        osc.start(t);
		        osc.stop(t + (ok ? 0.09 : 0.25));
		    } catch (e) { /* sound is a nicety */ }
		}

		// Escape closes it; so does leaving the tab or locking the phone, so the
		// camera is never left running in the background.
		document.addEventListener('keydown', e => {
		    if (e.key === 'Escape' && isCameraModalOpen()) closeCameraScanner();
		});
		document.addEventListener('visibilitychange', () => {
		    if (document.hidden && isCameraModalOpen()) closeCameraScanner();
		});

		// Client-side filter for the Past Business table. Marks non-matching rows
		// with data-filter-hidden="1"; pager decides which matches to show (first N).
		function filterPastBusinessTable() {
		    const input = document.getElementById('pastBusinessSearch');
		    if (!input) return;
		    const q = input.value.trim().toLowerCase();

		    document.querySelectorAll('#pastBusinessBody tr').forEach(row => {
		        // Skip placeholder rows ("No records", etc.)
		        const cells = row.querySelectorAll('td');
		        if (cells.length === 1 && cells[0].hasAttribute('colspan')) return;

		        const text = row.innerText.toLowerCase();
		        const match = !q || text.includes(q);
		        row.dataset.filterHidden = match ? '0' : '1';
		    });

		    pastBusinessPager.reset();
		}

        // Clear Add Form
        function clearAddForm() {
		    document.getElementById("productId").value = "";
		    document.getElementById("productName").value = "";
		    document.getElementById("productCategory").value = "";
		    document.getElementById("productDescription").value = "";
		    document.getElementById("productSize").value = "";
		    document.getElementById("productColor").value = "";
		    document.getElementById("actualPrice").value = "";
		    document.getElementById("sellingPrice").value = "";
		    document.getElementById("quantity").value = "";
		    const wrap = document.getElementById('barcodePreviewWrap');
		    if (wrap) wrap.style.display = 'none';
		}
		
		function clearEditForm() {
		    document.getElementById("searchProduct").value = "";
		    document.getElementById("editCategory").value = "";
		    document.getElementById("editName").value = "";
		    document.getElementById("editDescription").value = "";
		    document.getElementById("editSize").value = "";
		    document.getElementById("editColor").value = "";
		    document.getElementById("editActualPrice").value = "";
		    document.getElementById("editSellingPrice").value = "";
		    document.getElementById("editQuantity").value = "";
		}
		
        // Show Notification
        function showNotification(message, type) {
            // Create notification element
            const notification = document.createElement('div');
            notification.className = `notification ${type}`;
            notification.innerHTML = `
                <i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-info-circle'}"></i>
                ${message}
            `;
            
            // Style notification
            notification.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 15px 25px;
                background: ${type === 'success' ? '#28a745' : '#e64e36'};
                color: white;
                border-radius: 10px;
                box-shadow: 0 5px 15px rgba(0,0,0,0.2);
                z-index: 1000;
                animation: slideInRight 0.3s ease-out;
            `;
            
            document.body.appendChild(notification);
            
            // Remove after 3 seconds
            setTimeout(() => {
                notification.style.animation = 'slideOutRight 0.3s ease-out';
                setTimeout(() => {
                    document.body.removeChild(notification);
                }, 300);
            }, 3000);
        }
		
		// ===== ANALYSIS PASSWORD GATE =====
		// NOTE: Hardcoded password for simplicity. This is client-side only and
		// can be inspected via DevTools — adequate for in-shop staff control,
		// not for true security. Change ANALYSIS_PASSWORD here when needed.
		const ANALYSIS_PASSWORD = "mokshitha123";

		function openAnalysisGate() {
		    const gate = document.getElementById('analysisGate');
		    const input = document.getElementById('analysisPassword');
		    const error = document.getElementById('analysisGateError');
		    if (!gate || !input || !error) return;

		    input.value = '';
		    error.textContent = '';
		    gate.style.display = 'flex';
		    setTimeout(() => input.focus(), 50);
		}

		function closeAnalysisGate() {
		    const gate = document.getElementById('analysisGate');
		    if (gate) gate.style.display = 'none';
		}

		function submitAnalysisPassword() {
		    const input = document.getElementById('analysisPassword');
		    const error = document.getElementById('analysisGateError');
		    if (!input) return;

		    if (input.value === ANALYSIS_PASSWORD) {
		        // Pass a session token via sessionStorage so the analysis page can verify
		        // the user came through this gate (still client-side, but slightly cleaner)
		        try {
		            sessionStorage.setItem('analysisAuthorized', 'yes');
		            sessionStorage.setItem('analysisAuthorizedAt', String(Date.now()));
		        } catch (e) { /* ignore — sessionStorage may be disabled */ }
		        window.location.href = '/analysis';
		    } else {
		        error.textContent = 'Incorrect password. Try again.';
		        input.value = '';
		        input.focus();
		    }
		}

		// ---- Purchases gate (mirrors the Analysis gate; same admin password) ----
		function openPurchasesGate() {
		    const gate = document.getElementById('purchasesGate');
		    const input = document.getElementById('purchasesPassword');
		    const error = document.getElementById('purchasesGateError');
		    if (!gate || !input || !error) return;

		    input.value = '';
		    error.textContent = '';
		    gate.style.display = 'flex';
		    setTimeout(() => input.focus(), 50);
		}

		function closePurchasesGate() {
		    const gate = document.getElementById('purchasesGate');
		    if (gate) gate.style.display = 'none';
		}

		function submitPurchasesPassword() {
		    const input = document.getElementById('purchasesPassword');
		    const error = document.getElementById('purchasesGateError');
		    if (!input) return;

		    if (input.value === ANALYSIS_PASSWORD) {
		        try {
		            sessionStorage.setItem('purchasesAuthorized', 'yes');
		            sessionStorage.setItem('purchasesAuthorizedAt', String(Date.now()));
		        } catch (e) { /* ignore — sessionStorage may be disabled */ }
		        window.location.href = '/purchases';
		    } else {
		        error.textContent = 'Incorrect password. Try again.';
		        input.value = '';
		        input.focus();
		    }
		}

		// Close the modal on Escape
		document.addEventListener('keydown', function (e) {
		    if (e.key === 'Escape') {
		        const gate = document.getElementById('analysisGate');
		        if (gate && gate.style.display !== 'none') closeAnalysisGate();
		        const pgate = document.getElementById('purchasesGate');
		        if (pgate && pgate.style.display !== 'none') closePurchasesGate();
		    }
		});

        // Add animation keyframes
        const style = document.createElement('style');
        style.textContent = `
            @keyframes slideInRight {
                from {
                    transform: translateX(100%);
                    opacity: 0;
                }
                to {
                    transform: translateX(0);
                    opacity: 1;
                }
            }
            
            @keyframes slideOutRight {
                from {
                    transform: translateX(0);
                    opacity: 1;
                }
                to {
                    transform: translateX(100%);
                    opacity: 0;
                }
            }
        `;
        document.head.appendChild(style);
		
		// ============================================================
		// RETURN / EXCHANGE LOGIC
		// ============================================================
		 
		// Module-scope state
		let currentBillLookup       = null;   // last successful /api/return/lookup response
		let currentExchangeItems    = [];     // items the customer wants in the exchange
		let adminOverrideOK         = false;  // set after a successful admin password override
		let adminOverridePassword   = "";     // captured password to send to server with the request
		 
		// ----------- Step 1: Look up the original bill -----------
		function lookupReturnBill() {
		 
		    const input    = document.getElementById('returnBillNo');
		    const errorEl  = document.getElementById('returnLookupError');
		    const billNo   = (input.value || '').trim();
		 
		    errorEl.textContent = '';
		 
		    if (!billNo) {
		        errorEl.textContent = 'Please enter or scan a bill number.';
		        return;
		    }
		 
		    // Reset prior state so a fresh lookup is clean
		    adminOverrideOK       = false;
		    adminOverridePassword = "";
		    currentExchangeItems  = [];
		 
		    fetch('/api/return/lookup/' + encodeURIComponent(billNo))
		        .then(async (res) => {
		            const body = await res.json();
		            if (!res.ok) throw new Error(body.error || 'Bill not found');
		            return body;
		        })
		        .then((data) => {
		            currentBillLookup = data;
		            populateBillDetails(data);
		 
		            // Handle the 7-day window
		            const badge = document.getElementById('returnWindowBadge');
		            if (data.withinReturnWindow) {
		                badge.className = 'window-badge ok';
		                badge.textContent = data.daysSincePurchase + ' day(s) since purchase — within window';
		                revealReturnSections();
		            } else {
		                // Bill is too old — require admin override before continuing
		                badge.className = 'window-badge expired';
		                badge.textContent = data.daysSincePurchase + ' day(s) since purchase — EXPIRED';
		 
		                openOverrideModal(
		                    'Bill #' + data.billNo + ' is ' + data.daysSincePurchase +
		                    ' days old (limit ' + data.returnWindowDays +
		                    ' days). Enter the admin password to proceed.',
		                    () => {
		                        adminOverrideOK = true;
		                        badge.className = 'window-badge override';
		                        badge.textContent = data.daysSincePurchase + ' day(s) — ADMIN OVERRIDE';
		                        revealReturnSections();
		                    }
		                );
		            }
		        })
		        .catch((err) => {
		            errorEl.textContent = err.message || 'Bill not found';
		            hideReturnSections();
		            currentBillLookup = null;
		        });
		}
		 
		function populateBillDetails(data) {
		    document.getElementById('rbBillNo').textContent  = data.billNo;
		    document.getElementById('rbDate').textContent    =
		        data.invoiceDate + ' ' + (data.invoiceTime || '').slice(0, 5);
		    document.getElementById('rbSeller').textContent  = data.sellerName || '—';
		    document.getElementById('rbBuyer').textContent   = data.buyerName || '—';
		    document.getElementById('rbMobile').textContent  = data.buyerMobile || '—';
		    document.getElementById('rbPayment').textContent = data.paymentMode || '—';
		    document.getElementById('rbTotal').textContent   = '\u20B9' + (data.totalAmount || 0);
		 
		    // Build the items table
		    const tbody = document.getElementById('returnItemsBody');
		    tbody.innerHTML = '';
		    (data.items || []).forEach(item => {
		        tbody.insertAdjacentHTML('beforeend', buildReturnItemRow(item));
		    });
		}
		 
		function buildReturnItemRow(item) {
		    const fullyReturned = item.remainingReturnable <= 0;
		    // Row starts with `inputs-locked` so qty/reason/notes look inactive until the
		    // checkbox is checked. The checkbox itself is always clickable (CSS exempts
		    // the first <td>). Fully-returned rows get an extra class for dimming.
		    const trClass = fullyReturned ? 'fully-returned' : 'inputs-locked';
		 
		    return `
		        <tr data-item-id="${item.id}" class="${trClass}">
		            <td>
		                <input type="checkbox" class="rt-check"
		                       data-item-id="${item.id}"
		                       ${fullyReturned ? 'disabled' : ''}
		                       onchange="toggleReturnRow(this)">
		            </td>
		            <td>${escapeHTML(item.description)}</td>
		            <td>${escapeHTML(item.color || '')}</td>
		            <td>\u20B9${item.price}</td>
		            <td>${item.quantity}</td>
		            <td>${item.returnedQuantity}</td>
		            <td><strong>${item.remainingReturnable}</strong></td>
		            <td>
		                <input type="number" class="rt-qty"
		                       min="1" max="${item.remainingReturnable}"
		                       value="${item.remainingReturnable > 0 ? 1 : 0}"
		                       ${fullyReturned ? 'disabled' : ''}
		                       onchange="recomputeReturnSummary()"
		                       oninput="recomputeReturnSummary()">
		            </td>
		            <td>
		                <select class="rt-reason" ${fullyReturned ? 'disabled' : ''} onchange="recomputeReturnSummary()">
		                    <option value="Damaged">Damaged</option>
		                    <option value="Quality">Quality</option>
		                    <option value="Size">Size</option>
		                    <option value="Color">Color</option>
		                    <option value="Other" selected>Other</option>
		                </select>
		            </td>
		            <td>
		                <input type="text" class="rt-notes" placeholder="Optional notes" ${fullyReturned ? 'disabled' : ''}>
		            </td>
		        </tr>
		    `;
		}
		 
		function toggleReturnRow(checkbox) {
		    const row = checkbox.closest('tr');
		    if (!row) return;
		    if (checkbox.checked) {
		        row.classList.remove('inputs-locked');
		    } else {
		        row.classList.add('inputs-locked');
		    }
		    recomputeReturnSummary();
		}
		 
		function revealReturnSections() {
		    document.getElementById('returnBillDetails').style.display     = 'block';
		    document.getElementById('returnExchangeSection').style.display = 'block';
		    document.getElementById('returnSummarySection').style.display  = 'block';
		    recomputeReturnSummary();
		}
		 
		function hideReturnSections() {
		    document.getElementById('returnBillDetails').style.display     = 'none';
		    document.getElementById('returnExchangeSection').style.display = 'none';
		    document.getElementById('returnSummarySection').style.display  = 'none';
		}
		 
		// ----------- Step 3: Exchange items -----------
		function exchangeScanAdd(event) {
		    if (!isEnterKey(event)) return;
		    if (event.preventDefault) event.preventDefault();
		 
		    const scanInput = document.getElementById('exchangeScan');
		    const qtyInput  = document.getElementById('exchangeQty');
		    const code      = (scanInput.value || '').trim();
		    const qty       = parseInt(qtyInput.value, 10) || 1;
		 
		    if (!code) return;
		 
		    // Find product by exact ID first (scanner case), then by partial match
		    const q = code.toLowerCase();
		    let product = products.find(p => p.productId.toLowerCase() === q);
		    if (!product) {
		        product = products.find(p =>
		            p.productId.toLowerCase().includes(q) ||
		            (p.name || '').toLowerCase().includes(q)
		        );
		    }
		    if (!product) {
		        showNotification('Product not found for "' + code + '"', 'error');
		        scanInput.select();
		        return;
		    }
		    if (product.quantity < qty) {
		        showNotification('Only ' + product.quantity + ' available for ' + product.name, 'error');
		        scanInput.select();
		        return;
		    }
		 
		    // Add or stack
		    const existing = currentExchangeItems.find(it => it.productId === product.productId);
		    if (existing) {
		        if (existing.quantity + qty > product.quantity) {
		            showNotification('Cannot add more — only ' + product.quantity + ' in stock', 'error');
		            return;
		        }
		        existing.quantity += qty;
		    } else {
		        currentExchangeItems.push({
		            productId:   product.productId,
		            description: product.name,
		            color:       product.color,
		            price:       product.sellingPrice,
		            quantity:    qty,
		            billOn:      'General',
		            discount:    '0%',
		            appliedOn:   'Selling Price'
		        });
		    }
		 
		    renderExchangeItemsTable();
		    scanInput.value = '';
		    qtyInput.value  = '1';
		    scanInput.focus();
		    recomputeReturnSummary();
		}
		 
		function renderExchangeItemsTable() {
		    const tbody = document.getElementById('exchangeItemsBody');
		    if (currentExchangeItems.length === 0) {
		        tbody.innerHTML = '<tr class="empty-row"><td colspan="6" class="muted-cell">No exchange items added yet</td></tr>';
		        return;
		    }
		    tbody.innerHTML = currentExchangeItems.map((it, idx) => `
		        <tr>
		            <td>${escapeHTML(it.description)}</td>
		            <td>${escapeHTML(it.color || '')}</td>
		            <td>\u20B9${it.price}</td>
		            <td>${it.quantity}</td>
		            <td>\u20B9${it.price * it.quantity}</td>
		            <td>
		                <i class="fa-solid fa-trash action-icon delete-icon"
		                   onclick="removeExchangeItem(${idx})" title="Remove"></i>
		            </td>
		        </tr>
		    `).join('');
		}
		 
		function removeExchangeItem(idx) {
		    currentExchangeItems.splice(idx, 1);
		    renderExchangeItemsTable();
		    recomputeReturnSummary();
		}
		 
		// ----------- Step 4: Refund calculation -----------
		function recomputeReturnSummary() {
		    if (!currentBillLookup) return;
		 
		    // Sum returned value (only checked items)
		    let returnValue = 0;
		    document.querySelectorAll('#returnItemsBody tr').forEach(row => {
		        const cb = row.querySelector('.rt-check');
		        if (!cb || !cb.checked) return;
		        const itemId = parseInt(cb.dataset.itemId, 10);
		        const item   = currentBillLookup.items.find(i => i.id === itemId);
		        if (!item) return;
		        const qtyInput = row.querySelector('.rt-qty');
		        let qty = parseInt(qtyInput.value, 10) || 0;
		        if (qty < 1) qty = 1;
		        if (qty > item.remainingReturnable) qty = item.remainingReturnable;
		        qtyInput.value = qty;
		        returnValue += Number(item.price) * qty;
		    });
		 
		    // Sum exchange value
		    const exchangeValue = currentExchangeItems.reduce(
		        (sum, it) => sum + (Number(it.price) * Number(it.quantity)), 0);
		 
		    // Refund = returned - exchanged
		    const refund = returnValue - exchangeValue;
		 
		    document.getElementById('sumReturnValue').textContent   = '\u20B9' + returnValue.toFixed(0);
		    document.getElementById('sumExchangeValue').textContent = '\u20B9' + exchangeValue.toFixed(0);
		 
		    const totalRow   = document.getElementById('sumRefundRow');
		    const totalLabel = document.getElementById('sumRefundLabel');
		    const totalValue = document.getElementById('sumRefundValue');
		 
		    totalRow.classList.remove('refund', 'charge', 'even');
		    if (refund > 0) {
		        totalRow.classList.add('refund');
		        totalLabel.textContent = 'Refund to customer';
		        totalValue.textContent = '\u20B9' + refund.toFixed(0);
		    } else if (refund < 0) {
		        totalRow.classList.add('charge');
		        totalLabel.textContent = 'Customer pays extra';
		        totalValue.textContent = '\u20B9' + Math.abs(refund).toFixed(0);
		    } else {
		        totalRow.classList.add('even');
		        totalLabel.textContent = 'Even swap';
		        totalValue.textContent = '\u20B90';
		    }
		 
		    // Show/hide the exchange-bill payment mode dropdown
		    const wrap = document.getElementById('exchangePaymentWrap');
		    wrap.style.display = currentExchangeItems.length > 0 ? 'flex' : 'none';
		}
		 
		// ----------- Submit the return -----------
		function submitReturn() {
		 
		    if (!currentBillLookup) {
		        showNotification('Look up a bill first', 'error');
		        return;
		    }
		 
		    // Build the list of items being returned
		    const returnItems = [];
		    document.querySelectorAll('#returnItemsBody tr').forEach(row => {
		        const cb = row.querySelector('.rt-check');
		        if (!cb || !cb.checked) return;
		        const itemId = parseInt(cb.dataset.itemId, 10);
		        const qty    = parseInt(row.querySelector('.rt-qty').value, 10) || 0;
		        const reason = row.querySelector('.rt-reason').value;
		        const notes  = row.querySelector('.rt-notes').value.trim();
		        if (qty > 0) {
		            returnItems.push({
		                originalInvoiceItemId: itemId,
		                quantityReturned:      qty,
		                reason:                reason,
		                reasonNotes:           notes
		            });
		        }
		    });
		 
		    if (returnItems.length === 0) {
		        showNotification('Select at least one item to return', 'error');
		        return;
		    }
		 
		    const processedBy = currentBillLookup.sellerName;
		    const refundMode  = document.getElementById('returnRefundMode').value;
		    const notes       = document.getElementById('returnNotes').value.trim();
		 
		    // Build exchange payload (if any)
		    const exchangeItems = currentExchangeItems.map(it => ({
		        productId:   it.productId,
		        description: it.description,
		        billOn:      it.billOn,
		        color:       it.color,
		        discount:    it.discount,
		        appliedOn:   it.appliedOn,
		        price:       it.price,
		        quantity:    it.quantity
		    }));
		 
		    let paymentMode = '';
		    if (exchangeItems.length > 0) {
		        paymentMode = document.getElementById('exchangePaymentMode').value;
		        if (!paymentMode) {
		            showNotification('Select a payment mode for the exchange bill', 'error');
		            return;
		        }
		    }
		 
		    const payload = {
		        originalBillNo: currentBillLookup.billNo,
		        processedBy:    processedBy,
		        refundMode:     refundMode,
		        notes:          notes,
		        adminOverride:  adminOverrideOK,
		        adminPassword:  adminOverrideOK ? adminOverridePassword : null,
		        returnItems:    returnItems,
		        exchangeItems:  exchangeItems,
		        buyerName:      currentBillLookup.buyerName,
		        buyerMobile:    currentBillLookup.buyerMobile,
		        paymentMode:    paymentMode
		    };
		 
		    fetch('/api/return/process', {
		        method:  'POST',
		        headers: { 'Content-Type': 'application/json' },
		        body:    JSON.stringify(payload)
		    })
		    .then(async (res) => {
		        const body = await res.json();
		        if (!res.ok) throw new Error(body.error || 'Failed to process return');
		        return body;
		    })
		    .then((result) => {
		        showNotification('Return processed: ' + result.returnId, 'success');
		 
		        // Open the return receipt in a new tab
		        window.open('/return-receipt/' + result.returnId, '_blank');
		 
		        // If an exchange invoice was created, open it too
		        if (result.newBillNo) {
		            window.open('/invoice/' + result.newBillNo, '_blank');
		        }
		 
		        // Refresh product list (stock changed) + invoices list
		        fetchProducts();
		        if (typeof fetchInvoices === 'function') fetchInvoices();
		 
		        resetReturnForm();
		    })
		    .catch((err) => {
		        showNotification(err.message, 'error');
		    });
		}
		 
		function resetReturnForm() {
		    document.getElementById('returnBillNo').value = '';
		    document.getElementById('returnNotes').value  = '';
		    document.getElementById('returnLookupError').textContent = '';
		    document.getElementById('returnItemsBody').innerHTML = '';
		    document.getElementById('exchangeItemsBody').innerHTML =
		        '<tr class="empty-row"><td colspan="6" class="muted-cell">No exchange items added yet</td></tr>';
		    hideReturnSections();
		 
		    currentBillLookup     = null;
		    currentExchangeItems  = [];
		    adminOverrideOK       = false;
		    adminOverridePassword = "";
		 
		    setTimeout(() => {
		        const el = document.getElementById('returnBillNo');
		        if (el) el.focus();
		    }, 60);
		}
		 
		// ----------- Admin override modal -----------
		let _overrideOnConfirm = null;
		 
		function openOverrideModal(message, onConfirm) {
		    _overrideOnConfirm = onConfirm;
		    document.getElementById('overrideGateMessage').textContent = message;
		    document.getElementById('overridePassword').value = '';
		    document.getElementById('overrideGateError').textContent = '';
		    document.getElementById('overrideGate').style.display = 'flex';
		    setTimeout(() => {
		        const el = document.getElementById('overridePassword');
		        if (el) el.focus();
		    }, 50);
		}
		 
		function closeOverrideModal() {
		    document.getElementById('overrideGate').style.display = 'none';
		    _overrideOnConfirm = null;
		}
		 
		function submitOverride() {
		    const input = document.getElementById('overridePassword');
		    const error = document.getElementById('overrideGateError');
		    const value = (input.value || '').trim();
		 
		    if (!value) {
		        error.textContent = 'Enter the admin password';
		        return;
		    }
		 
		    // The server is the real validator (when we send the actual return request).
		    // Here we just capture the password and let the caller proceed; if it's wrong,
		    // the server will reject /api/return/process with a 400.
		    adminOverridePassword = value;
		    error.textContent = '';
		    document.getElementById('overrideGate').style.display = 'none';
		 
		    if (typeof _overrideOnConfirm === 'function') {
		        const cb = _overrideOnConfirm;
		        _overrideOnConfirm = null;
		        cb();
		    }
		}
		 
		// ----------- Past Business: show "Returned" badge on bills with returns -----------
		let _returnedBillsCache = null;
		async function refreshReturnedBillsBadges() {
		    try {
		        const res = await fetch('/api/return/all');
		        if (!res.ok) return;
		        const list = await res.json();
		        _returnedBillsCache = new Set();
		        (list || []).forEach(rt => {
		            if (rt.originalBillNo) _returnedBillsCache.add(rt.originalBillNo);
		        });
		        applyReturnedBadges();
		    } catch (e) { /* silent */ }
		}
		 
		function applyReturnedBadges() {
		    if (!_returnedBillsCache) return;
		    document.querySelectorAll('#pastBusinessBody tr').forEach(row => {
		        const firstCell = row.querySelector('td');
		        if (!firstCell) return;
		        // Already badged?
		        if (firstCell.querySelector('.returned-badge')) return;
		        const billNo = firstCell.textContent.trim();
		        if (_returnedBillsCache.has(billNo)) {
		            const badge = document.createElement('span');
		            badge.className = 'returned-badge';
		            badge.textContent = 'Returned';
		            firstCell.appendChild(badge);
		        }
		    });
		}
		 
		// Helpers
		function escapeHTML(s) {
		    return String(s == null ? '' : s)
		        .replace(/&/g,'&amp;').replace(/</g,'&lt;')
		        .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
		}
		 
		// Hook into the existing fetchInvoices flow: after each fetch, apply badges
		document.addEventListener('DOMContentLoaded', () => {
		    refreshReturnedBillsBadges();
		});
		 
		// Also expose a small wrapper so populatePastBusinessTable / fetchInvoices
		// can call applyReturnedBadges after they rebuild rows.
		const _origPopulate = (typeof populatePastBusinessTable !== 'undefined') ? populatePastBusinessTable : null;
		
		
		
		
		// ============================================================
		// PURCHASES — Phase 1: Suppliers CRUD
		// ============================================================
		 
		// Module-scope state
		let allSuppliers          = [];   // full list (incl. inactive) — populated by loadSuppliers
		let editingSupplierId     = null; // null = creating new, otherwise = editing existing
		 
		// --------- Tab switching for the Purchases section ---------
		function switchPurchaseTab(name) {
		    const tabs = {
		        'suppliers':   'suppliersTab',
		        'invoices':    'invoicesTab',
		        'credit-notes':'creditNotesTab',
		        'ledger':      'ledgerTab'
		    };
		    Object.values(tabs).forEach(id => {
		        const el = document.getElementById(id);
		        if (el) el.style.display = 'none';
		    });
		    document.querySelectorAll('.purchase-tab-btn').forEach(b => b.classList.remove('active'));
		 
		    const target = tabs[name];
		    if (target) {
		        const el = document.getElementById(target);
		        if (el) el.style.display = 'block';
		    }
		    // Highlight the matching button
		    document.querySelectorAll('.purchase-tab-btn').forEach(btn => {
		        if (btn.getAttribute('onclick') &&
		            btn.getAttribute('onclick').includes("'" + name + "'")) {
		            btn.classList.add('active');
		        }
		    });
		 
		    if (name === 'suppliers') {
		        loadSuppliers();
		    }
		}
		 
		// --------- Load suppliers from the API ---------
		async function loadSuppliers() {
		    const tbody = document.getElementById('suppliersTableBody');
		    if (!tbody) return;
		 
		    tbody.innerHTML = '<tr class="empty-row"><td colspan="9" class="muted-cell">Loading suppliers…</td></tr>';
		 
		    try {
		        // Always fetch all; we filter visibility client-side based on "Show inactive" checkbox
		        const res = await fetch('/api/suppliers');
		        if (!res.ok) throw new Error('Failed to load suppliers');
		        allSuppliers = await res.json();
		        renderSuppliers();
		    } catch (e) {
		        tbody.innerHTML = `<tr class="empty-row"><td colspan="9" class="muted-cell" style="color:#dc2626;">${escapeHTML(e.message)}</td></tr>`;
		    }
		}
		 
		// --------- Render the suppliers table ---------
		function renderSuppliers() {
		    const tbody = document.getElementById('suppliersTableBody');
		    if (!tbody) return;
		 
		    const showInactive = document.getElementById('showInactiveSuppliers').checked;
		    const searchEl = document.getElementById('supplierSearch');
		    const q = (searchEl ? searchEl.value : '').trim().toLowerCase();
		 
		    let list = allSuppliers.slice();
		    if (!showInactive) list = list.filter(s => s.active);
		    if (q) list = list.filter(s =>
		        (s.name || '').toLowerCase().includes(q) ||
		        (s.contactPerson || '').toLowerCase().includes(q) ||
		        (s.phone || '').includes(q) ||
		        (s.supplierId || '').toLowerCase().includes(q)
		    );
		 
		    if (list.length === 0) {
		        tbody.innerHTML = `<tr class="empty-row"><td colspan="9" class="muted-cell">${
		            allSuppliers.length === 0
		                ? 'No suppliers yet — click "Add Supplier" to get started'
		                : 'No suppliers match your search'
		        }</td></tr>`;
		        return;
		    }
		 
		    tbody.innerHTML = list.map(s => {
		        // Phase 1: balance equals opening balance (Phases 2-3 will make this dynamic)
		        const balance = Number(s.openingBalance || 0);
		        const balancePillClass = balance > 0 ? 'owed' : (balance < 0 ? 'credit' : 'zero');
		        const balanceText = balance === 0
		            ? '\u20B90'
		            : (balance > 0
		                ? '\u20B9' + Math.abs(balance).toLocaleString('en-IN')
		                : '\u20B9' + Math.abs(balance).toLocaleString('en-IN') + ' (cr)');
		 
		        const rowClass = s.active ? '' : 'inactive';
		 
		        const actions = s.active
		            ? `
		                <i class="fa-solid fa-edit action-icon edit"
		                   onclick='openSupplierForm(${JSON.stringify(s.supplierId)})'
		                   title="Edit"></i>
		                <i class="fa-solid fa-ban action-icon deact"
		                   onclick='confirmDeactivateSupplier(${JSON.stringify(s.supplierId)}, ${JSON.stringify(s.name)})'
		                   title="Deactivate"></i>
		              `
		            : `
		                <i class="fa-solid fa-edit action-icon edit"
		                   onclick='openSupplierForm(${JSON.stringify(s.supplierId)})'
		                   title="Edit"></i>
		                <i class="fa-solid fa-check-circle action-icon act"
		                   onclick='reactivateSupplier(${JSON.stringify(s.supplierId)})'
		                   title="Reactivate"></i>
		              `;
		 
		        return `
		            <tr class="${rowClass}">
		                <td><span class="supplier-id">${escapeHTML(s.supplierId)}</span></td>
		                <td><span class="supplier-name">${escapeHTML(s.name)}</span></td>
		                <td>${escapeHTML(s.contactPerson || '\u2014')}</td>
		                <td>${escapeHTML(s.phone || '\u2014')}</td>
		                <td>${escapeHTML(s.gstNumber || '\u2014')}</td>
		                <td>${escapeHTML(s.paymentTerms || '\u2014')}</td>
		                <td class="right"><span class="balance-pill ${balancePillClass}">${balanceText}</span></td>
		                <td><span class="status-badge ${s.active ? 'active' : 'inactive'}">${s.active ? 'Active' : 'Inactive'}</span></td>
		                <td>
		                    <div class="supplier-actions">
		                        ${actions}
		                    </div>
		                </td>
		            </tr>
		        `;
		    }).join('');
		}
		 
		function filterSuppliers() {
		    renderSuppliers();
		}
		 
		// --------- Open form modal (create or edit) ---------
		function openSupplierForm(supplierId) {
		    editingSupplierId = supplierId || null;
		 
		    const modal = document.getElementById('supplierModal');
		    const title = document.getElementById('supplierModalTitle');
		    const subtitle = document.getElementById('supplierModalSubtitle');
		    const error = document.getElementById('supplierModalError');
		    const openingInput = document.getElementById('sfOpeningBalance');
		 
		    error.textContent = '';
		 
		    // Clear all fields first
		    ['sfName','sfContactPerson','sfPhone','sfEmail','sfAddress',
		     'sfGstNumber','sfNotes'].forEach(id => {
		        document.getElementById(id).value = '';
		    });
		    document.getElementById('sfPaymentTerms').value = '';
		    openingInput.value = '';
		    openingInput.disabled = false;
		 
		    if (editingSupplierId) {
		        // Edit mode: populate fields
		        const s = allSuppliers.find(x => x.supplierId === editingSupplierId);
		        if (!s) {
		            showNotification('Supplier not found locally — please refresh', 'error');
		            return;
		        }
		        title.textContent = 'Edit Supplier · ' + s.supplierId;
		        subtitle.textContent = 'Update the fields below. Opening balance is locked after creation.';
		 
		        document.getElementById('sfName').value           = s.name || '';
		        document.getElementById('sfContactPerson').value  = s.contactPerson || '';
		        document.getElementById('sfPhone').value          = s.phone || '';
		        document.getElementById('sfEmail').value          = s.email || '';
		        document.getElementById('sfAddress').value        = s.address || '';
		        document.getElementById('sfGstNumber').value      = s.gstNumber || '';
		        document.getElementById('sfPaymentTerms').value   = s.paymentTerms || '';
		        document.getElementById('sfNotes').value          = s.notes || '';
		        openingInput.value = s.openingBalance || 0;
		        openingInput.disabled = true; // locked after creation
		    } else {
		        // Create mode
		        title.textContent = 'Add Supplier';
		        subtitle.textContent = 'Enter supplier details. ID will be auto-generated.';
		    }
		 
		    modal.style.display = 'flex';
		    setTimeout(() => document.getElementById('sfName').focus(), 50);
		}
		 
		function closeSupplierForm() {
		    document.getElementById('supplierModal').style.display = 'none';
		    editingSupplierId = null;
		}
		 
		// --------- Save (create or update) ---------
		async function saveSupplier() {
		    const error = document.getElementById('supplierModalError');
		    error.textContent = '';
		 
		    const name = document.getElementById('sfName').value.trim();
		    if (!name) {
		        error.textContent = 'Supplier name is required';
		        return;
		    }
		 
		    const phone = document.getElementById('sfPhone').value.trim();
		    // Phone is optional but if provided, do a soft length check (allows 10-15 chars)
		    if (phone && (phone.length < 7 || phone.length > 15)) {
		        error.textContent = 'Phone number should be 7-15 digits';
		        return;
		    }
		 
		    const openingBalanceStr = document.getElementById('sfOpeningBalance').value.trim();
		    const openingBalance = openingBalanceStr === '' ? 0 : parseFloat(openingBalanceStr);
		    if (isNaN(openingBalance) || openingBalance < 0) {
		        error.textContent = 'Opening balance must be 0 or positive';
		        return;
		    }
		 
		    const payload = {
		        name:           name,
		        contactPerson:  document.getElementById('sfContactPerson').value.trim() || null,
		        phone:          phone || null,
		        email:          document.getElementById('sfEmail').value.trim() || null,
		        address:        document.getElementById('sfAddress').value.trim() || null,
		        gstNumber:      document.getElementById('sfGstNumber').value.trim() || null,
		        paymentTerms:   document.getElementById('sfPaymentTerms').value || null,
		        notes:          document.getElementById('sfNotes').value.trim() || null,
		        openingBalance: openingBalance,
		        active:         true
		    };
		 
		    const btn = document.getElementById('sfSaveBtn');
		    btn.disabled = true;
		    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving…';
		 
		    try {
		        let res;
		        if (editingSupplierId) {
		            res = await fetch('/api/suppliers/' + encodeURIComponent(editingSupplierId), {
		                method: 'PUT',
		                headers: { 'Content-Type': 'application/json' },
		                body: JSON.stringify(payload)
		            });
		        } else {
		            res = await fetch('/api/suppliers', {
		                method: 'POST',
		                headers: { 'Content-Type': 'application/json' },
		                body: JSON.stringify(payload)
		            });
		        }
		        const body = await res.json();
		        if (!res.ok) throw new Error(body.error || 'Save failed');
		 
		        showNotification(
		            editingSupplierId
		                ? 'Supplier updated: ' + body.name
		                : 'Supplier created: ' + body.supplierId + ' · ' + body.name,
		            'success'
		        );
		        closeSupplierForm();
		        loadSuppliers();
		    } catch (e) {
		        error.textContent = e.message;
		    } finally {
		        btn.disabled = false;
		        btn.innerHTML = '<i class="fas fa-save"></i> Save';
		    }
		}
		 
		// --------- Deactivate / reactivate ---------
		function confirmDeactivateSupplier(supplierId, name) {
		    if (!confirm('Deactivate supplier "' + name + '"?\n\n' +
		                 'Inactive suppliers are hidden from new purchase forms but ' +
		                 'remain in historical reports.')) {
		        return;
		    }
		    fetch('/api/suppliers/' + encodeURIComponent(supplierId), { method: 'DELETE' })
		        .then(async (res) => {
		            const body = await res.json().catch(() => ({}));
		            if (!res.ok) throw new Error(body.error || 'Deactivation failed');
		            showNotification('Supplier deactivated', 'success');
		            loadSuppliers();
		        })
		        .catch((e) => showNotification(e.message, 'error'));
		}
		 
		function reactivateSupplier(supplierId) {
		    fetch('/api/suppliers/' + encodeURIComponent(supplierId) + '/activate', { method: 'POST' })
		        .then(async (res) => {
		            const body = await res.json().catch(() => ({}));
		            if (!res.ok) throw new Error(body.error || 'Reactivation failed');
		            showNotification('Supplier reactivated', 'success');
		            loadSuppliers();
		        })
		        .catch((e) => showNotification(e.message, 'error'));
		}
		 
		// --------- Boot ---------
		document.addEventListener('DOMContentLoaded', () => {
		    // Load suppliers on page load so they're ready when the tab is opened
		    loadSuppliers();
		});