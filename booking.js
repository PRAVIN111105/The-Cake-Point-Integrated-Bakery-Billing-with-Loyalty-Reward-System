/* booking.js - Full Updated Version with Visual Loyalty Progress */

const BOOKINGS_KEY = "tcp_bookings_v1";
const CONFIG_KEY = "tcp_booking_config_v1";
const SALES_KEY_REF = "tcp_sales_history_v1"; 

// --- Constants for Company Info ---
const COMPANY_NAME = "THE CAKE POINT";
const COMPANY_ADDRESS = "Anna Nagar, Chennai - 600040";
const COMPANY_PHONE = "98840 99748"; 
const COMPANY_INSTAGRAM = "@thecakepoint_india"; 

/* ============================================================
   ORDER BOOKING: LOYALTY, VALIDATION, AND AUTO-FILL LOGIC
   ============================================================ */

// Variables to track the last number to allow re-triggering after erase
let bkLoyaltyShownFor = null;
let bkLastProcessedPhone = ""; 

/**
 * Calculates the number of previous orders for a customer
 */
function getCustomerOrderCount(phone) {
    if (!phone || phone.length !== 10) return 0;
    // SALES_KEY_REF points to 'tcp_sales_history_v1'
    const sales = JSON.parse(localStorage.getItem(SALES_KEY_REF) || "[]");
    return sales.filter(s => s.customerPhone === phone).length;
}

/**
 * Generates the visual [████░░░░░░] bar
 */
function getLoyaltyBar(orderNumber) {
    const progress = orderNumber % 10;
    const display = (progress === 0 && orderNumber > 0) ? 10 : progress;
    const filled = "█".repeat(display);
    const empty = "░".repeat(10 - display);
    return `[${filled}${empty}] ${display} / 10`;
}

/**
 * Updates the visual loyalty bar below the phone input
 */
function updateBookingLoyaltyUI(phone) {
    let box = document.getElementById("bkLoyaltyBox");
    const phoneInput = document.getElementById("bkCustomerPhone");

    // Create the box if it's missing and place it BELOW the phone input
    if (!box && phoneInput) {
        box = document.createElement("div");
        box.id = "bkLoyaltyBox";
        box.className = "loyalty-info-msg"; 
        phoneInput.after(box); 
    }

    if (!phone || phone.length !== 10) {
        if (box) {
            box.style.display = "none";
            box.innerHTML = "";
        }
        return;
    }

    const count = getCustomerOrderCount(phone);
    const nextOrder = count + 1;

    if (box) {
        box.style.display = "block";
        box.classList.remove("hidden");

        if (nextOrder % 10 === 0) {
            box.innerHTML = "🎁 <strong>10th Order! 10% Discount Active</strong>";
            box.style.color = "#2c7a7b";
        } else {
            box.innerHTML = `Loyalty: <span style="font-family: monospace;">${getLoyaltyBar(nextOrder)}</span>`;
            box.style.color = "#ff6a88";
        }
    }
}

/**
 * Unified Input Listener for Name and Phone (Validation + Auto-fill)
 */
const bkPhoneInput = document.getElementById('bkCustomerPhone');
const bkNameInput = document.getElementById('bkCustomerName');

[bkPhoneInput, bkNameInput].forEach(input => {
    if (!input) return;

    input.addEventListener('input', (e) => {
        
        // --- 1. FIELD-SPECIFIC RESTRICTIONS ---
        
        // A. NAME: Letters & Spaces Only
        if (e.target.id === "bkCustomerName") {
            const originalValue = e.target.value;
            const cleanedValue = originalValue.replace(/[^a-zA-Z\s]/g, "");
            if (originalValue !== cleanedValue) {
                e.target.value = cleanedValue;
            }
        }

        // B. PHONE: Numbers Only & 10 Digit Limit
        if (e.target.id === "bkCustomerPhone") {
            let originalValue = e.target.value;
            let cleanedValue = originalValue.replace(/\D/g, "").substring(0, 10);
            if (originalValue !== cleanedValue) {
                e.target.value = cleanedValue;
            }
        }

        const currentVal = e.target.value.trim();

        // --- 2. RESET IF ERASED (Auto-Clear Logic) ---
        if (currentVal === "") {
            bkNameInput.value = "";
            bkPhoneInput.value = "";
            bkLoyaltyShownFor = null; 
            bkLastProcessedPhone = ""; 

            const bkDisc = document.getElementById("bkDiscountValue");
            if (bkDisc) bkDisc.value = 0;

            updateBookingLoyaltyUI(""); 
            if (typeof updateBookingSummary === 'function') updateBookingSummary();
            return;
        }

        // --- 3. AUTO-FILL & LOYALTY (Trigger on Phone Input) ---
        if (e.target.id === "bkCustomerPhone") {
            const phoneVal = e.target.value.trim();
            
            // Show/Update the bar as user types
            updateBookingLoyaltyUI(phoneVal);

            // Trigger History Search & Discount at exactly 10 digits
            if (phoneVal.length === 10 && phoneVal !== bkLastProcessedPhone) {
                bkLastProcessedPhone = phoneVal;

                // ⭐ AUTO-FILL NAME FROM HISTORY
                const salesHistory = JSON.parse(localStorage.getItem(SALES_KEY_REF) || "[]");
                const existingCustomer = salesHistory.find(s => s.customerPhone === phoneVal);
                
                if (existingCustomer && bkNameInput.value === "") {
                    bkNameInput.value = existingCustomer.customerName;
                }

                // APPLY 10th ORDER DISCOUNT
                const nextOrder = getCustomerOrderCount(phoneVal) + 1;
                const bkDisc = document.getElementById("bkDiscountValue");

                if (nextOrder % 10 === 0) {
                    if (bkLoyaltyShownFor !== phoneVal) {
                        bkLoyaltyShownFor = phoneVal;
                        if (typeof showLoyaltyPopup === 'function') showLoyaltyPopup();
                        if (bkDisc) bkDisc.value = 10;
                    }
                } else {
                    if (bkDisc) bkDisc.value = 0;
                }
                
                if (typeof updateBookingSummary === 'function') updateBookingSummary();
            }
        }
    });
});
let bookingState = {
    currentOrder: {},
    cart: [],
    selectedItemBase: null
};

let editState = { type: null, id: null };
let deliveryDatePicker = null;

const defaultConfig = {
    extraCharges: [
        { id: 1, name: "Drawing", rate: 88 },
        { id: 2, name: "Shape", rate: 88 },
        { id: 3, name: "Photo", rate: 150 },
        { id: 4, name: "Eggless (V)", rate: 88 },
        { id: 5, name: "Eggless (C)", rate: 188 }
    ],
    cakeBaseTypes: [
        { id: 1, name: "Normal", rate: 0 },
        { id: 2, name: "Fruit", rate: 1500 },
        { id: 3, name: "Fondant", rate: 1500 }
    ],
    deliveryTimes: [
        { id: 1, name: "10:00 AM" }, { id: 2, name: "10:30 AM" },
        { id: 3, name: "11:00 AM" }, { id: 4, name: "11:30 AM" },
        { id: 5, name: "12:00 PM" }, { id: 6, name: "12:30 PM" },
        { id: 7, name: "01:00 PM" }, { id: 8, name: "01:30 PM" },
        { id: 9, name: "02:00 PM" }, { id: 10, name: "02:30 PM" },
        { id: 11, name: "03:00 PM" }, { id: 12, name: "03:30 PM" },
        { id: 13, name: "04:00 PM" }, { id: 14, name: "04:30 PM" },
        { id: 15, name: "05:00 PM" }, { id: 16, name: "05:30 PM" },
        { id: 17, name: "06:00 PM" }, { id: 18, name: "06:30 PM" },
        { id: 19, name: "07:00 PM" }, { id: 20, name: "07:30 PM" },
        { id: 21, name: "08:00 PM" }, { id: 22, name: "08:30 PM" },
        { id: 23, name: "09:00 PM" }, { id: 24, name: "09:30 PM" },
        { id: 25, name: "10:00 PM" }
    ]
};

let currentConfig = { ...defaultConfig };
let dom = {};

function initBookingSystem() {
    dom = {
        modal: document.getElementById('bookingModal'),
        form: document.getElementById('bookingForm'),
        btnOpen: document.getElementById('btnOpenBooking'),
        btnClose: document.getElementById('btnCloseBooking'),

        tabBtns: document.querySelectorAll('.bk-tab-btn'),
        viewNew: document.getElementById('viewBookingNew'),
        viewActive: document.getElementById('viewBookingActive'),
        viewPassed: document.getElementById('viewBookingPassed'),
        activeBody: document.getElementById('activeBookingBody'),
        passedBody: document.getElementById('passedBookingBody'),

        cName: document.getElementById('bkCustomerName'),
        cPhone: document.getElementById('bkCustomerPhone'),
        dDate: document.getElementById('bkDeliveryDate'),
        dTime: document.getElementById('bkDeliveryTime'),
        dTimeList: document.getElementById('timeOptions'),

        pCategory: document.getElementById('bkCategory'),
        pNameInput: document.getElementById('bkProductName'),
        pOptions: document.getElementById('bkProductOptions'),
        weightInput: document.getElementById('bkWeight'),
        itemPriceInput: document.getElementById('bkItemPrice'),

        cakeTypeInput: document.getElementById('bkCakeType'),
        cakeTypeContainer: document.getElementById('bkCakeTypeContainer'),

        qtyInput: document.getElementById('bkQty'),
        qtyMinus: document.getElementById('bkQtyMinus'),
        qtyPlus: document.getElementById('bkQtyPlus'),
        qtyContainer: document.getElementById('bkQtyContainer'),

        cakeTextGroup: document.getElementById('bkCakeTextGroup'),
        cakeText: document.getElementById('bkCakeText'),

        btnAddItem: document.getElementById('btnAddBookingItem'),
        itemsBody: document.getElementById('bkItemsBody'),
        chargesContainer: document.getElementById('dynamicChargesContainer'),

        basePrice: document.getElementById('bkBasePrice'),
        totalAmount: document.getElementById('bkTotalAmount'),
        advanceAmount: document.getElementById('bkAdvanceAmount'),
        discountValue: document.getElementById('bkDiscountValue'),
        discountType: document.getElementById('bkDiscountType'),
        balanceAmount: document.getElementById('bkBalanceAmount'),
        payMode: document.getElementById('bkPaymentMode'),

        btnSave: document.getElementById('btnSaveBooking'),
        btnWhatsapp: document.getElementById('btnWhatsAppBooking'), 
        btnPrint: document.getElementById('btnPrintSaveBooking'),   
        btnClear: document.getElementById('btnClearBooking'),       

        btnManageConfig: document.getElementById('btnManageConfig'),
        configModal: document.getElementById('configModal'),
        btnCloseConfig: document.getElementById('btnCloseConfig'),

        configTabExtra: document.getElementById('configTabExtra'),
        configTabBase: document.getElementById('configTabBase'),
        configTabTime: document.getElementById('configTabTime'),
        configChargesBody: document.getElementById('configChargesBody'),
        configBaseBody: document.getElementById('configBaseBody'),
        configTimeBody: document.getElementById('configTimeBody'),

        newChargeName: document.getElementById('newChargeName'),
        newChargeRate: document.getElementById('newChargeRate'),
        btnAddCharge: document.getElementById('btnAddCharge'),
        btnCancelCharge: document.getElementById('btnCancelCharge'),

        newBaseName: document.getElementById('newBaseName'),
        newBaseRate: document.getElementById('newBaseRate'),
        btnAddBase: document.getElementById('btnAddBase'),
        btnCancelBase: document.getElementById('btnCancelBase'),

        newTimeValue: document.getElementById('newTimeValue'),
        btnAddTime: document.getElementById('btnAddTime'),
        btnCancelTime: document.getElementById('btnCancelTime'),

        btnTabExtra: document.getElementById('btnTabExtra'),
        btnTabBase: document.getElementById('btnTabBase'),
        btnTabTime: document.getElementById('btnTabTime')
    };

    if (!dom.modal || !dom.btnOpen) {
        console.error("Booking Modal or Button not found in HTML");
        return;
    }

    if (dom.btnSave) dom.btnSave.addEventListener('click', (e) => { e.preventDefault(); saveBooking(false, false); });
    if (dom.btnWhatsapp) dom.btnWhatsapp.addEventListener('click', (e) => { e.preventDefault(); saveBooking(true, false); });
    if (dom.btnPrint) dom.btnPrint.addEventListener('click', (e) => { e.preventDefault(); saveBooking(false, true); });
    if (dom.btnClear) dom.btnClear.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (confirm("Clear all booking details?")) {
            resetBookingForm();
        }
    });

    dom.cPhone.addEventListener("input", () => {
        const phone = dom.cPhone.value.trim();
        updateBookingLoyaltyUI(phone);
        
        const sales = JSON.parse(localStorage.getItem(SALES_KEY_REF) || "[]");
        const match = sales.find(s => s.customerPhone === phone);
        if (match) dom.cName.value = match.customerName;

        if (phone.length === 10) {
            const count = getCustomerOrderCount(phone);
            const nextOrder = count + 1;
            if (nextOrder % 10 === 0) {
                dom.discountValue.value = 10;
                dom.discountType.value = "percent";
                if(typeof showLoyaltyPopup === 'function') showLoyaltyPopup();
                calculateBookingTotals();
            }
        }
    });

    dom.cName.addEventListener("change", () => {
        const sales = JSON.parse(localStorage.getItem(SALES_KEY_REF) || "[]");
        const match = sales.find(s => s.customerName === dom.cName.value);
        if (match) dom.cPhone.value = match.customerPhone;
    });

    populateBookingCustomerDatalists();

    dom.btnOpen.addEventListener('click', openBookingModal);
    dom.btnClose.addEventListener('click', closeBookingModal);
    dom.modal.addEventListener('click', (e) => {
        if (e.target === dom.modal) closeBookingModal();
    });

    try { injectTimeConfigUI(); } catch (e) { console.error(e); }
    try { injectPayAdvanceButton(); } catch (e) { console.error(e); }
    try { setupBookingTableHeaders(); } catch (e) { console.error(e); }
    try { injectDuePaymentUI(); } catch (e) { console.error(e); }
    try { injectPassedOrderActions(); } catch (e) { console.error(e); }

    loadConfig();
    renderBookingInputs();
    setTimeout(filterDeliveryTimesByCurrentTime, 300);

    setupEnterNavigation();
    setupBookingHotkeys();

    if (dom.dDate && typeof flatpickr !== 'undefined') {
        deliveryDatePicker = flatpickr(dom.dDate, {
            dateFormat: "Y-m-d",
            minDate: "today",
            defaultDate: "today",
            disableMobile: "true",
            onDayCreate: function(dObj, dStr, fp, dayElem) {
                if (dayElem.classList.contains("prevMonthDay") || dayElem.classList.contains("nextMonthDay")) {
                    dayElem.style.visibility = "hidden";
                    return;
                }
                const date = dayElem.dateObj;
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                if ((date.getDay() === 0 || date.getDay() === 6) && date >= today) {
                    dayElem.classList.add("weekend-highlight");
                }
            }
        });
    }

    if (dom.dDate) {
        dom.dDate.addEventListener('change', () => {
            filterDeliveryTimesByCurrentTime();
        });
    }

    dom.tabBtns.forEach(btn => {
        btn.addEventListener('click', () => switchBookingTab(btn.getAttribute('data-bk-tab')));
    });

    if (dom.pCategory) {
        dom.pCategory.addEventListener('change', () => {
            populateProductDatalist(dom.pCategory.value);
            dom.pNameInput.value = "";
            dom.itemPriceInput.value = "";
            dom.weightInput.value = "";
            updateCakeTypeVisibility(dom.pCategory.value);
            bookingState.selectedItemBase = null;
            handleProductInput();
            handleCategoryChange();
        });
    }

    if (dom.pNameInput) {
        dom.pNameInput.addEventListener('input', handleProductInput);
        dom.pNameInput.addEventListener('change', handleProductInput);
    }

    if (dom.weightInput) {
        dom.weightInput.addEventListener('input', () => {
            updatePriceBasedOnWeight();
            handleExtraChargeAutoCalc();
        });
        dom.weightInput.addEventListener('change', () => {
            updatePriceBasedOnWeight();
            handleExtraChargeAutoCalc();
        });
    }

    if (dom.cakeTypeInput) {
        dom.cakeTypeInput.addEventListener('change', () => {
            updatePriceBasedOnWeight();
        });
    }

    if (dom.qtyMinus) dom.qtyMinus.addEventListener('click', () => {
        let v = parseInt(dom.qtyInput.value) || 1;
        if (v > 1) dom.qtyInput.value = v - 1;
    });
    if (dom.qtyPlus) dom.qtyPlus.addEventListener('click', () => {
        let v = parseInt(dom.qtyInput.value) || 1;
        dom.qtyInput.value = v + 1;
    });

    if (dom.btnAddItem) dom.btnAddItem.addEventListener('click', addBookingItem);

    if (dom.itemsBody) dom.itemsBody.addEventListener('click', (e) => {
        if (e.target.classList.contains('bk-del-item')) {
            const idx = Number(e.target.dataset.idx);
            bookingState.cart.splice(idx, 1);
            renderBookingCart();
            calculateBookingTotals();
        }
    });

    const calcInputs = [dom.advanceAmount, dom.discountValue, dom.discountType];
    calcInputs.forEach(input => {
        if (input) {
            input.addEventListener('input', calculateBookingTotals);
            input.addEventListener('change', calculateBookingTotals);
        }
    });

    dom.fullPaidToggle = document.getElementById('bkFullPaidToggle');
    if (dom.fullPaidToggle) {
        dom.fullPaidToggle.addEventListener('change', () => {
            if (dom.fullPaidToggle.checked) {
                const { total } = calculateBookingTotals();
                dom.advanceAmount.value = total.toFixed(2);
                dom.advanceAmount.readOnly = true;
            } else {
                dom.advanceAmount.value = "";
                dom.advanceAmount.readOnly = false;
            }
            calculateBookingTotals();
        });
    }

    if (dom.activeBody) dom.activeBody.addEventListener('click', handleListActions);
    if (dom.passedBody) dom.passedBody.addEventListener('click', handleListActions);

    if (dom.btnManageConfig) dom.btnManageConfig.addEventListener('click', openConfigModal);
    if (dom.btnCloseConfig) dom.btnCloseConfig.addEventListener('click', () => dom.configModal.classList.add('hidden'));

    if (dom.btnTabExtra) dom.btnTabExtra.addEventListener('click', () => {
        dom.configTabExtra.classList.remove('hidden');
        dom.configTabBase.classList.add('hidden');
        dom.configTabTime.classList.add('hidden');
        dom.btnTabExtra.classList.add('active');
        dom.btnTabBase.classList.remove('active');
        dom.btnTabTime.classList.remove('active');
        resetEditState();
    });
    if (dom.btnTabBase) dom.btnTabBase.addEventListener('click', () => {
        dom.configTabExtra.classList.add('hidden');
        dom.configTabBase.classList.remove('hidden');
        dom.configTabTime.classList.add('hidden');
        dom.btnTabExtra.classList.remove('active');
        dom.btnTabBase.classList.add('active');
        dom.btnTabTime.classList.remove('active');
        resetEditState();
    });
    if (dom.btnTabTime) dom.btnTabTime.addEventListener('click', () => {
        dom.configTabExtra.classList.add('hidden');
        dom.configTabBase.classList.add('hidden');
        dom.configTabTime.classList.remove('hidden');
        dom.btnTabExtra.classList.remove('active');
        dom.btnTabBase.classList.remove('active');
        dom.btnTabTime.classList.add('active');
        resetEditState();
    });

    if (dom.btnAddCharge) dom.btnAddCharge.addEventListener('click', () => handleSaveConfigItem('extra'));
    if (dom.btnAddBase) dom.btnAddBase.addEventListener('click', () => handleSaveConfigItem('base'));
    if (dom.btnAddTime) dom.btnAddTime.addEventListener('click', () => handleSaveConfigItem('time'));

    if (dom.btnCancelCharge) dom.btnCancelCharge.addEventListener('click', resetEditState);
    if (dom.btnCancelBase) dom.btnCancelBase.addEventListener('click', resetEditState);
    if (dom.btnCancelTime) dom.btnCancelTime.addEventListener('click', resetEditState);

    if (dom.configChargesBody) dom.configChargesBody.addEventListener('click', (e) => handleConfigTableAction(e, 'extra'));
    if (dom.configBaseBody) dom.configBaseBody.addEventListener('click', (e) => handleConfigTableAction(e, 'base'));
    if (dom.configTimeBody) dom.configTimeBody.addEventListener('click', (e) => handleConfigTableAction(e, 'time'));
}

function allowOnlyNumbers(input) {
  input.addEventListener("input", () => {
    input.value = input.value.replace(/\D/g, "").slice(0, 10);
  });
}
if (dom.cPhone) allowOnlyNumbers(dom.cPhone);

function populateBookingCustomerDatalists() {
  const customers = JSON.parse(localStorage.getItem(SALES_KEY_REF) || "[]");
  const unique = new Map();

  customers.forEach(s => {
    if (s.customerPhone && s.customerPhone.length === 10) {
      unique.set(s.customerPhone, s.customerName);
    }
  });

  const nameList = document.getElementById("bkCustomerNameList");
  const phoneList = document.getElementById("bkCustomerPhoneList");

  if(nameList) nameList.innerHTML = Array.from(unique.values()).map(n => `<option value="${n}">`).join("");
  if(phoneList) phoneList.innerHTML = Array.from(unique.keys()).map(p => `<option value="${p}">`).join("");
}

function injectPassedOrderActions() {
    const container = document.getElementById('viewBookingPassed');
    if (container && !document.getElementById('passedActionsContainer')) {
        const actionDiv = document.createElement('div');
        actionDiv.id = 'passedActionsContainer';
        actionDiv.style.display = 'flex';
        actionDiv.style.justifyContent = 'flex-end';
        actionDiv.style.gap = '10px';
        actionDiv.style.marginBottom = '15px';
        actionDiv.style.padding = '10px';
        actionDiv.style.background = '#f7fafc';
        actionDiv.style.border = '1px solid #e2e8f0';
        actionDiv.style.borderRadius = '8px';

        const btnPrint = document.createElement('button');
        btnPrint.id = 'btnPrintAllPassed';
        btnPrint.className = 'btn secondary-btn tiny-btn';
        btnPrint.innerHTML = '🖨️ Print All Passed';
        btnPrint.onclick = handlePrintAllPassed;

        const btnDelete = document.createElement('button');
        btnDelete.id = 'btnDeleteAllPassed';
        btnDelete.className = 'btn danger-btn tiny-btn';
        btnDelete.innerHTML = '🗑️ Delete All Passed';
        btnDelete.onclick = handleDeleteAllPassed;

        actionDiv.appendChild(btnPrint);
        actionDiv.appendChild(btnDelete);
        container.prepend(actionDiv);
    }
}

async function handleDeleteAllPassed() {
    const pw = prompt("Enter Permission Password to DELETE ALL passed orders:");
    if (pw !== "WMAW") {
        alert("Incorrect Password. Access Denied.");
        return;
    }

    if (!confirm("⚠️ Are you sure? This will delete ALL passed orders from Browser AND Excel.")) return;

    let bookings = getBookings();
    const activeOnly = bookings.filter(b => checkOrderIsActive(b));
    const passedOrders = bookings.filter(b => !checkOrderIsActive(b));
    
    if (passedOrders.length === 0) {
        alert("No passed orders to delete.");
        return;
    }

    let errorCount = 0;
    for (const order of passedOrders) {
        try {
            const response = await fetch("http://127.0.0.1:8000/delete-bill", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ receiptNo: order.orderId })
            });
            const data = await response.json();
            if(data.status === 'error') {
                console.error(`Failed to delete ${order.orderId}: ${data.message}`);
                errorCount++;
            }
        } catch (e) {
            console.error(`Network error deleting ${order.orderId}`);
            errorCount++;
        }
    }

    localStorage.setItem(BOOKINGS_KEY, JSON.stringify(activeOnly));

    const deletedIds = passedOrders.map(b => b.orderId);
    let sales = JSON.parse(localStorage.getItem(SALES_KEY_REF) || "[]");
    
    const newSales = sales.filter(s => {
        const isMainBill = deletedIds.includes(s.receiptNo);
        const isLinkedPayment = s.items && s.items.some(i => i.name && deletedIds.some(id => i.name.includes(`[${id}]`)));
        return !isMainBill && !isLinkedPayment;
    });
    
    localStorage.setItem(SALES_KEY_REF, JSON.stringify(newSales));
    renderOrdersList('passed'); 
    
    if (errorCount > 0) {
        alert(`Deletion complete, but ${errorCount} orders failed to delete from Excel. Check console.`);
    } else {
        alert("All passed orders successfully deleted from Browser and Excel.");
    }
}

function handlePrintAllPassed() {
    let bookings = getBookings();
    const passedOrders = bookings.filter(b => !checkOrderIsActive(b));

    if (passedOrders.length === 0) {
        alert("No passed orders to print.");
        return;
    }

    passedOrders.sort((a, b) => {
        if (a.deliveryDate !== b.deliveryDate) return b.deliveryDate.localeCompare(a.deliveryDate);
        return convertTo24Hour(b.deliveryTime) - convertTo24Hour(a.deliveryTime);
    });

    const rows = passedOrders.map((b, index) => {
        const statusColor = parseFloat(b.financials.balance) > 0 ? 'red' : 'green';
        const isDelivered = b.isDelivered ? '(Delivered)' : '';
        return `<tr><td style="text-align:center;">${index + 1}</td><td>${b.orderId}</td><td>${b.deliveryDateFormatted}</td><td>${b.customerName}</td><td>${b.productName}</td><td style="text-align:right;">${b.financials.total}</td><td style="text-align:right; font-weight:bold; color:${statusColor};">${b.financials.balance}</td><td style="font-size:10px;">${b.status} ${isDelivered}</td></tr>`;
    }).join("");

    const totalRevenue = passedOrders.reduce((sum, b) => sum + parseFloat(b.financials.total || 0), 0);
    const totalDue = passedOrders.reduce((sum, b) => sum + parseFloat(b.financials.balance || 0), 0);

    const html = `<div style="text-align:center; font-weight:bold; margin-bottom:10px; font-size:16px; border-bottom:1px solid #000; padding-bottom:10px;">PASSED ORDERS REPORT</div><table style="width:100%; border-collapse: collapse; font-size:12px;"><thead><tr style="background:#f0f0f0; border-bottom:1px solid #000;"><th style="padding:5px;">S.No</th><th style="padding:5px;">Order ID</th><th style="padding:5px;">Date</th><th style="padding:5px;">Customer</th><th style="padding:5px;">Item</th><th style="padding:5px; text-align:right;">Total</th><th style="padding:5px; text-align:right;">Due</th><th style="padding:5px;">Status</th></tr></thead><tbody>${rows}</tbody></table><div style="margin-top:15px; text-align:right; font-size:14px; font-weight:bold; border-top:1px solid #000; padding-top:10px;"><div>Total Orders: ${passedOrders.length}</div><div>Total Value: ₹${totalRevenue.toFixed(2)}</div><div style="color:red;">Total Pending Due: ₹${totalDue.toFixed(2)}</div></div>`;

    if(typeof printReceipt === 'function') printReceipt("Passed Orders Report", html, 'full');
    else alert("Print function not available");
}

function injectTimeConfigUI() {
    dom.btnTabTime = document.getElementById('btnTabTime');
    dom.configTabTime = document.getElementById('configTabTime');
    dom.newTimeValue = document.getElementById('newTimeValue');
    dom.btnAddTime = document.getElementById('btnAddTime');
    dom.btnCancelTime = document.getElementById('btnCancelTime');
    dom.configTimeBody = document.getElementById('configTimeBody');

    if (dom.btnTabTime) {
        dom.btnTabTime.addEventListener('click', () => {
            dom.configTabExtra.classList.add('hidden');
            dom.configTabBase.classList.add('hidden');
            dom.configTabTime.classList.remove('hidden');
            dom.btnTabExtra.classList.remove('active');
            dom.btnTabBase.classList.remove('active');
            dom.btnTabTime.classList.add('active');
            resetEditState();
        });
    }

    if (dom.btnAddTime) dom.btnAddTime.addEventListener('click', () => handleSaveConfigItem('time'));
    if (dom.btnCancelTime) dom.btnCancelTime.addEventListener('click', resetEditState);
    if (dom.configTimeBody) dom.configTimeBody.addEventListener('click', (e) => handleConfigTableAction(e, 'time'));
}

function setupBookingTableHeaders() {
    const activeTable = document.querySelector('#viewBookingActive table thead');
    const passedTable = document.querySelector('#viewBookingPassed table thead');
    const headerHTML = `<tr><th style="width:50px;">S.No</th><th>Order ID</th><th>Date</th><th>Delivery Time</th><th>Customer</th><th>Product</th><th>Total</th><th>Due</th><th>Actions</th></tr>`;
    if (activeTable) activeTable.innerHTML = headerHTML;
    if (passedTable) passedTable.innerHTML = headerHTML;
}

function injectPayAdvanceButton() {
    if (document.getElementById('btnOpenDuePay')) return;
    const closeBtn = document.getElementById('btnCloseBooking');
    if (closeBtn) {
        const payBtn = document.createElement('button');
        payBtn.id = "btnOpenDuePay";
        payBtn.className = "btn primary-btn tiny-btn";
        payBtn.textContent = "Pay Due";
        payBtn.style.marginRight = "10px";
        payBtn.style.backgroundColor = "#3182ce";
        closeBtn.parentNode.insertBefore(payBtn, closeBtn);
        payBtn.addEventListener('click', () => {
            document.getElementById('duePaymentModal').classList.remove('hidden');
            document.getElementById('dueSearchInput').focus();
        });
    }
}

function injectDuePaymentUI() {
    if (!document.getElementById('duePaymentModal')) {
        const modalHtml = `<div id="duePaymentModal" class="modal hidden" style="z-index:2000;"><div class="modal-content" style="max-width:500px;"><div class="modal-header"><h2>Pay Due Amount</h2><button class="close-btn" id="btnCloseDuePay">&times;</button></div><div class="modal-body" style="padding:20px;"><div style="display:flex; gap:10px; margin-bottom:20px;"><input type="text" id="dueSearchInput" placeholder="Enter Order ID (e.g. ORD-123)" style="flex:1; padding:10px; font-size:16px;"><button id="btnDueSearch" class="btn primary-btn">Search</button></div><div id="dueDetailsPanel" class="hidden" style="border:1px solid #ddd; padding:15px; border-radius:8px; background:#f9f9f9;"><div style="font-size:16px; font-weight:bold; margin-bottom:5px;" id="dueCustName">Customer: -</div><div style="font-size:14px; color:#666; margin-bottom:15px;" id="dueOrderIdDisplay">Order: -</div><div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; margin-bottom:15px; text-align:center;"><div style="background:#edf2f7; padding:5px; border-radius:4px;"><div style="font-size:12px; color:#555;">Total</div><div style="font-weight:bold;" id="dueTotalAmt">0</div></div><div style="background:#c6f6d5; padding:5px; border-radius:4px;"><div style="font-size:12px; color:#555;">Paid</div><div style="font-weight:bold;" id="duePaidAmt">0</div></div><div style="background:#fed7d7; padding:5px; border-radius:4px;"><div style="font-size:12px; color:#555;">Current Due</div><div style="font-weight:bold; color:red;" id="dueCurrentBalance">0</div></div></div><hr style="border:0; border-top:1px dashed #ccc; margin:15px 0;"><div class="form-group"><label>Amount to Pay (Fixed)</label><input type="number" id="duePayInput" readonly style="font-size:18px; padding:8px; font-weight:bold; color:#555; background:#e2e8f0; cursor:not-allowed;"></div><div class="form-group"><label>Payment Mode</label><select id="duePayMode" style="padding:8px;"><option value="Cash">Cash</option><option value="UPI">UPI</option><option value="Card">Card</option></select></div><div id="dueCashSection" style="background:#fffaf0; padding:10px; border:1px solid #eee; margin-bottom:10px;"><div style="display:flex; gap:10px; align-items:center;"><div style="flex:1;"><label style="font-size:12px;">Cash Received</label><input type="number" id="dueCashReceived" placeholder="0" style="width:100%; padding:5px;"></div><div style="flex:1;"><label style="font-size:12px;">Return Change</label><div id="dueReturnChange" style="font-weight:bold; color:blue;">0.00</div></div></div></div><div style="display:flex; gap:10px; margin-top:20px;"><button id="btnDueClear" class="btn danger-btn tiny-btn" style="flex:1;">❌ Clear</button><button id="btnDueSave" class="btn primary-btn" style="flex:2; background:#48bb78;">💾 Save</button><button id="btnDuePrint" class="btn secondary-btn" style="flex:2;">🖨️ Print</button><button id="btnDueWhatsapp" class="btn primary-btn" style="flex:2;">📱 WhatsApp</button></div></div></div></div></div>`;
        document.body.insertAdjacentHTML('beforeend', modalHtml);

        document.getElementById('btnCloseDuePay').onclick = () => {
            document.getElementById('duePaymentModal').classList.add('hidden');
            resetDueModal();
        };
        document.getElementById('btnDueSearch').onclick = searchDueOrder;
        document.getElementById('dueSearchInput').addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                document.getElementById('btnDueSearch').click();
            }
        });

        const payInput = document.getElementById('duePayInput');
        const cashInput = document.getElementById('dueCashReceived');
        const modeSelect = document.getElementById('duePayMode');

        payInput.addEventListener('input', calculateDueMath);
        cashInput.addEventListener('input', calculateDueMath);
        modeSelect.addEventListener('change', () => {
            document.getElementById('dueCashSection').style.display = (modeSelect.value === 'Cash') ? 'block' : 'none';
            calculateDueMath();
        });

        document.getElementById('btnDueClear').onclick = resetDueModal;
        document.getElementById('btnDueSave').onclick = () => processDuePayment('save');
        document.getElementById('btnDuePrint').onclick = () => processDuePayment('print');
        document.getElementById('btnDueWhatsapp').onclick = () => processDuePayment('whatsapp');
    }
}

let activeDueOrder = null;

function searchDueOrder() {
    const query = document.getElementById('dueSearchInput').value.trim();
    if (!query) return;
    const bookings = getBookings();
    const order = bookings.find(b => b.orderId.toLowerCase() === query.toLowerCase());
    if (!order) {
        alert("Order not found!");
        return;
    }
    activeDueOrder = order;
    document.getElementById('dueDetailsPanel').classList.remove('hidden');
    document.getElementById('dueCustName').textContent = `Customer: ${order.customerName} (${order.customerPhone})`;
    document.getElementById('dueOrderIdDisplay').textContent = `Order: ${order.orderId}`;
    document.getElementById('dueTotalAmt').textContent = order.financials.total;
    document.getElementById('duePaidAmt').textContent = order.financials.advance;
    document.getElementById('dueCurrentBalance').textContent = order.financials.balance;
    document.getElementById('duePayInput').value = order.financials.balance;
    document.getElementById('dueCashReceived').value = "";
    document.getElementById('dueReturnChange').textContent = "0.00";
}

function calculateDueMath() {
    if (!activeDueOrder) return;
    const paying = parseFloat(document.getElementById('duePayInput').value) || 0;
    const received = parseFloat(document.getElementById('dueCashReceived').value) || 0;
    if (document.getElementById('duePayMode').value === 'Cash') {
        const change = Math.max(0, received - paying);
        document.getElementById('dueReturnChange').textContent = change.toFixed(2);
    }
}

function resetDueModal() {
    document.getElementById('dueSearchInput').value = "";
    document.getElementById('dueDetailsPanel').classList.add('hidden');
    activeDueOrder = null;
}

function processDuePayment(action) {
    if (!activeDueOrder) return;
    const paying = parseFloat(document.getElementById('duePayInput').value) || 0;
    const currentDue = parseFloat(activeDueOrder.financials.balance) || 0;
    if (paying <= 0) { alert("Please enter valid amount"); return; }
    if (paying > currentDue) { alert("Amount cannot exceed Due Balance"); return; }

    const bookings = getBookings();
    const idx = bookings.findIndex(b => b.orderId === activeDueOrder.orderId);
    if (idx === -1) return;

    const prevPaid = parseFloat(bookings[idx].financials.advance);
    const prevDue = parseFloat(bookings[idx].financials.balance);
    const oldAdvance = parseFloat(bookings[idx].financials.advance) || 0;
    const newAdvance = oldAdvance + paying;
    const newBalance = parseFloat(bookings[idx].financials.total) - newAdvance;

    bookings[idx].financials.advance = newAdvance.toFixed(2);
    bookings[idx].financials.balance = newBalance.toFixed(2);

    if (newBalance <= 0) {
        bookings[idx].status = "Fully Paid";
        bookings[idx].isDelivered = true; 
    }

    localStorage.setItem(BOOKINGS_KEY, JSON.stringify(bookings));

    const payReceiptNo = "PAY-" + Date.now().toString().slice(-6);
    const mode = document.getElementById('duePayMode').value;
    const cashRec = parseFloat(document.getElementById('dueCashReceived').value) || 0;
    const cashBal = (mode === 'Cash') ? (cashRec - paying) : 0;

    // We explicitly label the payment mode for the History and Excel
    const formattedMode = `Due Clear (${mode})`;

const saleRecord = {
        receiptNo: payReceiptNo,
        date: new Date().toISOString().split('T')[0],
        time: new Date().toLocaleTimeString(),
        customerName: activeDueOrder.customerName,
        customerPhone: activeDueOrder.customerPhone,
        itemsCount: 1,
        items: [{
            name: `Due Payment [${activeDueOrder.orderId}]`,
            qty: 1,
            price: paying,
            amount: paying,
            weight: "-",
            message: "",          
            extraCharges: []      
        }],
        total: paying,
        discount: 0,
        paymentMode: formattedMode, 
        
        // 👇 NEW: Properly save Cash Received and Change instead of hardcoding 0!
        received: mode === 'Cash' ? cashRec : paying,
        balance: mode === 'Cash' ? cashBal : 0,
        
        isBooking: false,
        deliveryDate: "",         
        deliveryTime: "",         
        extraChargesList: [],     
        cakeText: ""              
    };

    // Save to Local Sales History
    if (typeof saveSale === 'function') saveSale(saleRecord);

    // Sync to Excel Backend
    syncBookingToExcel({
        orderId: payReceiptNo,
        bookingDate: saleRecord.date,
        customerName: saleRecord.customerName,
        customerPhone: saleRecord.customerPhone,
        financials: {
            advance: paying,
            paymentMode: formattedMode // This updates the "Mode" column in Excel
        }
    });

    const statusText = newBalance <= 0 ? "FULLY PAID" : "PARTIALLY PAID";

if (action === 'print') {
        printDuePaymentA4(saleRecord, activeDueOrder, newBalance, prevPaid, prevDue, mode, cashRec, cashBal);
} else if (action === 'whatsapp') {
        // 👇 NEW: Rich Item Mapping for WhatsApp
        let itemsListStr = activeDueOrder.items.map(i => {
            const safeTotal = parseFloat(i.total) || (parseFloat(i.price) * i.qty);
            let text = `• ${i.name} (${i.weight || "-"}) [Qty: ${i.qty}] - ₹${safeTotal.toFixed(2)}`;
            
            // Append Extra Charges
            if (i.extraCharges && i.extraCharges.length > 0) {
                i.extraCharges.forEach(ex => {
                    text += `\n  + ${ex.name}: ₹${parseFloat(ex.rate || ex.amt).toFixed(2)}`;
                });
            }
            // Append Cake Message
            if (i.message) {
                text += `\n  Msg: "${i.message}"`;
            }
            return text;
        }).join('\n');

        let cashDetailsWA = "";
        if (mode === 'Cash') {
            cashDetailsWA = `\nCash Received: ₹${cashRec.toFixed(2)}\nBalance Returned: ₹${Math.max(0, cashBal).toFixed(2)}`;
        }
        
        const msg = `https://www.thecakepoint.co.in/\n\n` +
                    `*${COMPANY_NAME}*\n` +
                    `*Address:-* ${COMPANY_ADDRESS}\n` +
                    `*Phone No:-* ${COMPANY_PHONE}\n` +
                    `*Instagram ID:-* ${COMPANY_INSTAGRAM}\n` +
                    `━━━━━━━━━━━━━━━━━━━━━━━\n` +
                    `*PAYMENT RECEIPT*\n` +
                    `━━━━━━━━━━━━━━━━━━━━━━━\n\n` +
                    `Ref Order: ${activeDueOrder.orderId}\n` +
                    `Customer: ${activeDueOrder.customerName}\n\n` +
                    `*ORDER DETAILS*\n${itemsListStr}\n\n` +
                    `*PAYMENT DETAILS*\n` +
                    `Amount Paid Now: *₹${paying.toFixed(2)}*\n` +
                    `Mode: ${mode}${cashDetailsWA}\n\n` +
                    `*DUE SUMMARY*\n` +
                    `Previously Paid: ₹${prevPaid.toFixed(2)}\n` +
                    `Previous Due: ₹${prevDue.toFixed(2)}\n\n` +
                    `Status: *${statusText}*\n\n` +
                    `*Thank you for choosing The Cake Point!*`;
        
        const url = `https://wa.me/91${activeDueOrder.customerPhone}?text=${encodeURIComponent(msg)}`;
        window.open(url, '_blank');
    }

    if (newBalance <= 0) alert("✅ Balance Paid Fully! Order moved to History.");
    else alert("✅ Payment Saved!");

    resetDueModal();
    document.getElementById('duePaymentModal').classList.add('hidden');
    renderOrdersList('active');
    renderOrdersList('passed');
}
function printDuePaymentA4(sale, originalOrder, newBalance, prevPaid, prevDue, mode, cashRec, cashBal) {
    const isCash = mode === 'Cash';
    const statusText = newBalance <= 0 ? "FULLY PAID" : "PARTIALLY PAID";
    
    const itemsRows = originalOrder.items.map(item => {
        let extrasHtml = "";
        if (item.extraCharges && item.extraCharges.length > 0) {
            extrasHtml = item.extraCharges.map(ex => 
                `<div style="font-size:12px; margin-left:10px; color:#555;">+ ${ex.name}: ₹${parseFloat(ex.rate || ex.amt).toFixed(2)}</div>`
            ).join('');
        }
        const safeTotal = parseFloat(item.total) || (parseFloat(item.price) * item.qty);

        return `
        <tr>
            <td style="padding:8px; border-bottom:1px solid #eee;">
                <b>${item.name}</b> (${item.weight})
                ${extrasHtml}
                ${item.message ? `<div style="font-size:0.85em; font-style:italic; margin-top:3px;">Msg: "${item.message}"</div>` : ''}
            </td>
            <td style="text-align:center; padding:8px; border-bottom:1px solid #eee;">${item.qty}</td>
            <td style="text-align:right; padding:8px; border-bottom:1px solid #eee;"><b>₹${safeTotal.toFixed(2)}</b></td>
        </tr>`;
    }).join('');

    const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 700px; margin: 0 auto; border: 1px solid #ddd; padding: 20px;">
        <div style="text-align:center; font-weight:bold; border-top:2px solid #000; border-bottom:2px solid #000; padding:10px 0; margin-bottom: 20px; letter-spacing:3px;">
            DUE PAYMENT RECEIPT
        </div>

        <table style="width:100%; font-size:14px; margin-bottom: 20px;">
            <tr>
                <td><b>Ref Order:</b> ${originalOrder.orderId}</td>
                <td style="text-align:right;"><b>Date:</b> ${new Date().toLocaleDateString('en-GB')}</td>
            </tr>
            <tr>
                <td><b>Customer:</b> ${originalOrder.customerName}</td>
                <td style="text-align:right;"><b>Receipt No:</b> ${sale.receiptNo}</td>
            </tr>
        </table>

        <div style="font-weight:bold; margin-bottom:5px; border-bottom:1px solid #000;">ORDER DETAILS</div>
        <table style="width:100%; border-collapse:collapse; font-size:14px; margin-bottom:20px;">
            ${itemsRows}
        </table>

        <div style="display: flex; justify-content: space-between; gap: 20px;">
            <div style="flex: 1; border: 1px solid #eee; padding: 10px;">
                <div style="font-weight:bold; text-decoration:underline; margin-bottom:5px;">PAYMENT DETAILS</div>
                <div>Amount Paid Now: <b>₹${sale.total.toFixed(2)}</b></div>
                <div>Mode: ${mode}</div>
                ${isCash ? `<div style="font-size:12px; margin-top:5px; color:#666;">Cash Rec: ₹${cashRec.toFixed(2)} | Change: ₹${Math.max(0, cashBal).toFixed(2)}</div>` : ''}
            </div>
            <div style="flex: 1; border: 1px solid #eee; padding: 10px; background: #f9f9f9;">
                <div style="font-weight:bold; text-decoration:underline; margin-bottom:5px;">DUE SUMMARY</div>
                <div style="display:flex; justify-content:space-between;"><span>Previously Paid:</span><span>₹${prevPaid.toFixed(2)}</span></div>
                <div style="display:flex; justify-content:space-between;"><span>Previous Due:</span><span>₹${prevDue.toFixed(2)}</span></div>
                <div style="display:flex; justify-content:space-between; margin-top:5px; border-top:1px solid #ccc; font-weight:bold;">
                    <span>Balance:</span><span>₹${newBalance.toFixed(2)}</span>
                </div>
            </div>
        </div>

        <div style="margin-top:25px; text-align:center; padding:15px; border: 2px solid #000;">
            <span style="font-size: 18px; font-weight: bold;">STATUS: ${statusText}</span>
        </div>

        <div style="margin-top:30px; text-align:center; font-size:14px; font-weight: bold;">
            Thank you for choosing The Cake Point!
        </div>
    </div>`;

    if (typeof printReceipt === 'function') {
        printReceipt(`Receipt_${sale.receiptNo}`, html, 'full');
    }
}
function loadConfig() {
    const stored = localStorage.getItem(CONFIG_KEY);
    if (stored) {
        try {
            const saved = JSON.parse(stored);
            currentConfig = { ...defaultConfig, ...saved };
            if (!currentConfig.deliveryTimes) currentConfig.deliveryTimes = defaultConfig.deliveryTimes;
        } catch (e) {
            currentConfig = { ...defaultConfig };
        }
    } else {
        currentConfig = { ...defaultConfig };
        saveConfig();
    }
}

function saveConfig() {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(currentConfig));
    renderBookingInputs();
}

function renderBookingInputs() {
    if (dom.chargesContainer) {
        dom.chargesContainer.innerHTML = '';
        currentConfig.extraCharges.forEach(chg => {
            const lbl = document.createElement('label');
            lbl.style.display = 'flex';
            lbl.style.gap = '6px';
            lbl.style.alignItems = 'center';
            lbl.innerHTML = `<input type="checkbox" class="charge-cb dynamic-charge-cb" data-rate="${chg.rate}" data-name="${chg.name}"><span style="flex:1; font-size:0.8rem;">${chg.name} (${chg.rate}/kg)</span><input type="number" class="tiny-input dynamic-charge-input" placeholder="0">`;
            dom.chargesContainer.appendChild(lbl);
        });
        document.querySelectorAll('.dynamic-charge-cb').forEach(cb => { cb.addEventListener('change', handleExtraChargeAutoCalc); });
        document.querySelectorAll('.dynamic-charge-input').forEach(inp => { inp.addEventListener('input', calculateBookingTotals); });
    }
    if (dom.cakeTypeInput) {
        const currentVal = dom.cakeTypeInput.value;
        dom.cakeTypeInput.innerHTML = '';
        currentConfig.cakeBaseTypes.forEach(base => {
            const opt = document.createElement('option');
            opt.value = base.name;
            opt.setAttribute('data-rate', base.rate);
            opt.textContent = base.rate > 0 ? `${base.name} Base (₹${base.rate}/kg)` : `${base.name} (Standard Price)`;
            dom.cakeTypeInput.appendChild(opt);
        });
        if (currentVal) {
            const exists = Array.from(dom.cakeTypeInput.options).some(o => o.value === currentVal);
            if (exists) dom.cakeTypeInput.value = currentVal;
        }
    }
    if (dom.dTimeList) {
        dom.dTimeList.innerHTML = '';
        currentConfig.deliveryTimes.forEach(t => {
            const opt = document.createElement('option');
            opt.value = t.name;
            dom.dTimeList.appendChild(opt);
        });
    }
}

function openConfigModal() {
    const pw = prompt("Enter Permission Password:");
    if (pw !== "WMAW") { alert("Incorrect Password"); return; }
    resetEditState();
    renderConfigTables();
    dom.configModal.classList.remove('hidden');
}

function renderConfigTables() {
    // 1. Render Extra Charges Table
    dom.configChargesBody.innerHTML = currentConfig.extraCharges.map((c) => 
        `<tr><td>${c.name}</td><td>${c.rate}</td><td>
            <button class="btn secondary-btn tiny-btn" data-action="edit" data-id="${c.id}">Edit</button> 
            <button class="btn danger-btn tiny-btn" data-action="delete" data-id="${c.id}">Del</button>
        </td></tr>`).join('');

    // 2. Render Cake Base Types Table (The part that was missing)
    if (dom.configBaseBody) {
        dom.configBaseBody.innerHTML = currentConfig.cakeBaseTypes.map((c) => 
            `<tr><td>${c.name}</td><td>${c.rate}</td><td>
                <button class="btn secondary-btn tiny-btn" data-action="edit" data-id="${c.id}">Edit</button> 
                <button class="btn danger-btn tiny-btn" data-action="delete" data-id="${c.id}">Del</button>
            </td></tr>`).join('');
    }

    // 3. Render Delivery Time Slots Table (Sorted chronologically)
    if (dom.configTimeBody) {
        const sortedTimes = [...currentConfig.deliveryTimes].sort((a, b) => {
            return convertTo24Hour(a.name) - convertTo24Hour(b.name);
        });

        dom.configTimeBody.innerHTML = sortedTimes.map((c) => 
            `<tr><td>${c.name}</td><td>
                <button class="btn secondary-btn tiny-btn" data-action="edit" data-id="${c.id}">Edit</button> 
                <button class="btn danger-btn tiny-btn" data-action="delete" data-id="${c.id}">Del</button>
            </td></tr>`).join('');
    }
}

function handleSaveConfigItem(type) {
    let nameInput, rateInput, list;
    if (type === 'extra') {
        nameInput = dom.newChargeName;
        rateInput = dom.newChargeRate;
        list = currentConfig.extraCharges;
    } else if (type === 'base') {
        nameInput = dom.newBaseName;
        rateInput = dom.newBaseRate;
        list = currentConfig.cakeBaseTypes;
    } else if (type === 'time') {
        nameInput = dom.newTimeValue;
        rateInput = null;
        list = currentConfig.deliveryTimes;
    }
 const name = nameInput.value.trim();
if (!name || name.length < 2) { 
    nameInput.focus(); 
    return; 
}
const rate = rateInput ? parseFloat(rateInput.value.replace(/[^0-9.]/g, '')) || 0 : 0;
if (type !== 'time' && (isNaN(rate) || rate < 0)) { 
    if (rateInput) rateInput.focus(); 
    return; 
}

    if (editState.id !== null && editState.type === type) {
        const itemIndex = list.findIndex(i => i.id === editState.id);
        if (itemIndex > -1) {
            list[itemIndex].name = name;
            if (type !== 'time') list[itemIndex].rate = rate;
        }
    } else {
        const newItem = { id: Date.now(), name };
        if (type !== 'time') newItem.rate = rate;
        list.push(newItem);
    }
    resetEditState();
    saveConfig();
    renderConfigTables();
}

function handleConfigTableAction(e, type) {
    const btn = e.target.closest('button');
    if (!btn) return;
    const action = btn.dataset.action;
    const id = Number(btn.dataset.id);
    let list;
    if (type === 'extra') list = currentConfig.extraCharges;
    else if (type === 'base') list = currentConfig.cakeBaseTypes;
    else if (type === 'time') list = currentConfig.deliveryTimes;
    
    if (action === 'delete') {
        // Confirmation popup removed from here
        const idx = list.findIndex(i => i.id === id);
        if (idx > -1) {
            list.splice(idx, 1);
            if (editState.id === id) resetEditState();
            saveConfig();
            renderConfigTables();
        }
    } else if (action === 'edit') {
        const item = list.find(i => i.id === id);
        if (item) startEditing(item, type);
    }
}

function startEditing(item, type) {
    editState = { type: type, id: item.id };
    if (type === 'extra') {
        dom.newChargeName.value = item.name;
        dom.newChargeRate.value = item.rate;
        dom.btnAddCharge.textContent = "Update";
        dom.btnAddCharge.classList.remove('primary-btn');
        dom.btnAddCharge.classList.add('secondary-btn');
        if (dom.btnCancelCharge) dom.btnCancelCharge.classList.remove('hidden');
    } else if (type === 'base') {
        dom.newBaseName.value = item.name;
        dom.newBaseRate.value = item.rate;
        dom.btnAddBase.textContent = "Update";
        dom.btnAddBase.classList.remove('primary-btn');
        dom.btnAddBase.classList.add('secondary-btn');
        if (dom.btnCancelBase) dom.btnCancelBase.classList.remove('hidden');
    } else if (type === 'time') {
        dom.newTimeValue.value = item.name;
        dom.btnAddTime.textContent = "Update";
        dom.btnAddTime.classList.remove('primary-btn');
        dom.btnAddTime.classList.add('secondary-btn');
        if (dom.btnCancelTime) dom.btnCancelTime.classList.remove('hidden');
    }
}

function resetEditState() {
    editState = { type: null, id: null };
    dom.newChargeName.value = "";
    dom.newChargeRate.value = "";
    dom.newBaseName.value = "";
    dom.newBaseRate.value = "";
    if (dom.newTimeValue) dom.newTimeValue.value = "";
    dom.btnAddCharge.textContent = "Add";
    dom.btnAddCharge.classList.add('primary-btn');
    dom.btnAddCharge.classList.remove('secondary-btn');
    if (dom.btnCancelCharge) dom.btnCancelCharge.classList.add('hidden');
    dom.btnAddBase.textContent = "Add";
    dom.btnAddBase.classList.add('primary-btn');
    dom.btnAddBase.classList.remove('secondary-btn');
    if (dom.btnCancelBase) dom.btnCancelBase.classList.add('hidden');
    if (dom.btnAddTime) {
        dom.btnAddTime.textContent = "Add";
        dom.btnAddTime.classList.add('primary-btn');
        dom.btnAddTime.classList.remove('secondary-btn');
    }
    if (dom.btnCancelTime) dom.btnCancelTime.classList.add('hidden');
}

function openBookingModal() {
    dom.modal.classList.remove('hidden');
    switchBookingTab('new');
    populateBookingCategories();
    populateProductDatalist("All");
    if (deliveryDatePicker) deliveryDatePicker.setDate(new Date());
    if (dom.dTime && !dom.dTime.value) dom.dTime.value = "";
    bookingState.cart = [];
    renderBookingCart();
}

function closeBookingModal() {
    dom.modal.classList.add('hidden');
    resetBookingForm();
}

function switchBookingTab(tabName) {
    dom.tabBtns.forEach(btn => {
        if (btn.getAttribute('data-bk-tab') === tabName) btn.classList.add('active');
        else btn.classList.remove('active');
    });
    dom.viewNew.classList.add('hidden');
    dom.viewActive.classList.add('hidden');
    dom.viewPassed.classList.add('hidden');
    if (tabName === 'new') dom.viewNew.classList.remove('hidden');
    else if (tabName === 'active') {
        dom.viewActive.classList.remove('hidden');
        renderOrdersList('active');
    } else if (tabName === 'passed') {
        dom.viewPassed.classList.remove('hidden');
        renderOrdersList('passed');
    }
}

function populateBookingCategories() {
    if (typeof products === 'undefined' || !Array.isArray(products)) return;
    const uniqueCats = [...new Set(products.map(p => p.category))].sort();
    const categories = ["All", ...uniqueCats];
    dom.pCategory.innerHTML = '';
    categories.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = cat === "All" ? "All Categories" : cat;
        dom.pCategory.appendChild(opt);
    });
}

function populateProductDatalist(categoryFilter = "All") {
    dom.pOptions.innerHTML = '';
    if (typeof products !== 'undefined' && Array.isArray(products)) {
        products.forEach(p => {
            if (categoryFilter !== "All" && p.category !== categoryFilter) return;
            const opt = document.createElement('option');
            const weight = p.weight || p.quantityLabel || '';
            const uniqueName = weight ? `${p.name} - ${weight}` : p.name;
            opt.value = uniqueName;
            opt.label = `₹${p.price}`;
            dom.pOptions.appendChild(opt);
        });
    }
}
/**
 * Handles visibility of the "Message on Cake" field based on category.
 * Included 'exotic' and 'special' to ensure premium cakes show this field.
 */
function handleCategoryChange() {
    const val = dom.pCategory.value.toLowerCase();
    // Logic updated to include exotic and special categories
    const isCake = val.includes('cake') || val.includes('cream') || val.includes('exotic') || val.includes('special');
    
    if (isCake) {
        dom.cakeTextGroup.style.display = 'block';
    } else {
        dom.cakeTextGroup.style.display = 'none';
    }
}

/**
 * Updates visibility for Cake Type selection (e.g., Eggless/Premium flavors).
 */
function updateCakeTypeVisibility(categoryName) {
    if (!dom.cakeTypeContainer) return;
    const cat = (categoryName || "").toLowerCase();
    // Added 'special' to the visibility list
    const shouldShow = cat.includes('exotic') || cat.includes('fresh cream') || cat.includes('special');
    
    if (shouldShow) {
        dom.cakeTypeContainer.style.display = 'block';
    } else {
        dom.cakeTypeContainer.style.display = 'none';
        if (dom.cakeTypeInput) dom.cakeTypeInput.selectedIndex = 0;
        updatePriceBasedOnWeight();
    }
}

/**
 * Standardizes weight input (kg/gm) into a numerical gram value.
 */
function parseWeightToGrams(str) {
    if (!str) return 0;
    str = str.toString().toLowerCase().replace(/\s/g, '');
    let val = parseFloat(str);
    if (isNaN(val)) return 0;
    if (str.includes('kg')) return val * 1000;
    if (str.includes('gm') || str.includes('g')) return val;
    // Assume values < 20 are in kg (e.g., "1.5" means 1.5kg)
    if (val < 20) return val * 1000;
    return val;
}

/**
 * Adjusts product price based on selected weight and flavor rate.
 */
function updatePriceBasedOnWeight() {
    const weightGrams = parseWeightToGrams(dom.weightInput.value);
    const weightKg = weightGrams / 1000;
    let typeRate = 0;
    
    if (dom.cakeTypeInput && dom.cakeTypeInput.selectedIndex >= 0) {
        const opt = dom.cakeTypeInput.options[dom.cakeTypeInput.selectedIndex];
        typeRate = parseFloat(opt.getAttribute('data-rate')) || 0;
    }
    
    const isContainerVisible = dom.cakeTypeContainer && dom.cakeTypeContainer.style.display !== 'none';
    
    // Calculate based on custom rate (e.g., Eggless rate per KG)
    if (isContainerVisible && typeRate > 0) {
        if (weightKg > 0) dom.itemPriceInput.value = Math.round(weightKg * typeRate);
        return;
    }
    
    // Fallback to ratio-based pricing if no specific type rate is selected
    if (!bookingState.selectedItemBase) return;
    const baseGrams = parseWeightToGrams(bookingState.selectedItemBase.weight || bookingState.selectedItemBase.quantityLabel);
    
    if (baseGrams > 0 && weightGrams > 0) {
        const ratio = weightGrams / baseGrams;
        const newPrice = bookingState.selectedItemBase.price * ratio;
        dom.itemPriceInput.value = Math.round(newPrice);
    }
}

/**
 * Automatically calculates charges for Shape, Design, etc., based on weight.
 * Now supports 'exotic' and 'special' categories.
 */
function handleExtraChargeAutoCalc() {
    const weightGrams = parseWeightToGrams(dom.weightInput.value);
    const weightKg = weightGrams / 1000;
    
    const currentCategory = (dom.pCategory.value || "").toLowerCase();
    
    // Updated to allow auto-calculation for Special and Exotic items
    const allowedCategories = ['butter cream', 'fresh cream', 'exotic', 'special'];
    const isChargeable = allowedCategories.some(cat => currentCategory.includes(cat));

    document.querySelectorAll('.dynamic-charge-cb').forEach(cb => {
        const rate = parseFloat(cb.getAttribute('data-rate'));
        const parent = cb.closest('label');
        const input = parent.querySelector('.dynamic-charge-input');
        
        if (input) {
            if (isChargeable && cb.checked && weightKg > 0) {
                input.value = Math.round(weightKg * rate);
            } else {
                input.value = "";
                // Visual reset if category is not eligible
                if (!isChargeable) cb.checked = false;
            }
        }
    });
    
    calculateBookingTotals();
}

/**
 * Handles logic when a product is selected from the search list.
 */
function handleProductInput() {
    const val = dom.pNameInput.value.trim();
    if (val && dom.qtyContainer) dom.qtyContainer.style.display = 'block';
    else if (dom.qtyContainer) dom.qtyContainer.style.display = 'none';
    
    if (typeof products === 'undefined' || !Array.isArray(products)) return;
    
    let product = products.find(p => {
        const weight = p.weight || p.quantityLabel || '';
        const uniqueName = weight ? `${p.name} - ${weight}` : p.name;
        return uniqueName === val;
    });
    
    if (!product) product = products.find(p => p.name.toLowerCase() === val.toLowerCase());
    
    if (product) {
        bookingState.selectedItemBase = product;
        dom.itemPriceInput.value = product.price;
        dom.weightInput.value = product.weight || product.quantityLabel || "";
        
        if (dom.cakeTypeInput) dom.cakeTypeInput.selectedIndex = 0;
        
        const cat = product.category.toLowerCase();
        
        // Trigger visibility of message section based on selected product category
        if (cat.includes('cake') || cat.includes('cream') || cat.includes('exotic') || cat.includes('special')) {
            dom.cakeTextGroup.style.display = 'block';
        } else if (dom.pCategory.value === 'All') {
            dom.cakeTextGroup.style.display = 'none';
        }
        
        updateCakeTypeVisibility(product.category);
        handleExtraChargeAutoCalc();
    }
}
function addBookingItem() {
    const name = dom.pNameInput.value.trim();
    const price = parseFloat(dom.itemPriceInput.value) || 0;
    const qty = parseInt(dom.qtyInput.value) || 1;
    const weightStr = dom.weightInput.value.trim();

    // 1. Validation Logic
    if (!name) { alert("Please select a product"); return; }
    if (price <= 0) { alert("Please enter valid price"); return; }
    if (qty < 1) { alert("Qty must be at least 1"); return; }

    let itemExtraTotal = 0;
    let appliedExtras = []; // <-- NEW: Array to hold charge details for the receipt

    document.querySelectorAll('.dynamic-charge-cb').forEach(cb => {
        if (cb.checked) {
            const parent = cb.closest('label');
            const input = parent.querySelector('.dynamic-charge-input');
            const amt = parseFloat(input.value) || 0;
            if (amt > 0) {
                itemExtraTotal += amt;
                // Save the detail so it can be shown in the cart and receipt
                appliedExtras.push({
                    name: cb.getAttribute('data-name'),
                    rate: amt
                });
            }
        }
    });

    const item = {
        category: dom.pCategory.value,
        name: name,
        weight: weightStr,
        price: price, // Base Price
        qty: qty,
        extraCharge: itemExtraTotal, 
        extraCharges: appliedExtras, // <-- NEW: Attach to item so it renders
        total: (price * qty) + itemExtraTotal, // Final item value
        message: dom.cakeText.value.trim()
    };

    // 4. Update State and UI
    bookingState.cart.push(item);

    // Clear inputs for next item
    dom.pNameInput.value = "";
    dom.weightInput.value = "";
    dom.itemPriceInput.value = "";
    dom.cakeText.value = "";
    dom.qtyInput.value = "1";
    document.querySelectorAll('.dynamic-charge-cb').forEach(cb => cb.checked = false);
    document.querySelectorAll('.dynamic-charge-input').forEach(inp => inp.value = "");

    dom.pNameInput.focus();
    if (dom.qtyContainer) dom.qtyContainer.style.display = 'none';

    renderBookingCart();
    calculateBookingTotals();
}
function renderBookingCart() {
    dom.itemsBody.innerHTML = "";
    bookingState.cart.forEach((item, idx) => {
        const tr = document.createElement('tr');
        
        // Show item-specific extra charges in the UI
        let extrasHtml = "";
        if (item.extraCharges && item.extraCharges.length > 0) {
            extrasHtml = item.extraCharges.map(ex => 
                `<div style="font-size:0.75rem; color:#d7263d;">+ ${ex.name}: ₹${parseFloat(ex.rate).toFixed(2)}</div>`
            ).join('');
        }

        tr.innerHTML = `
            <td>
                <div style="font-weight:600">${item.name}</div>
                <div style="font-size:0.75rem; color:#666">${item.category} | ${item.weight}</div>
                ${extrasHtml}
                <div style="font-size:0.75rem; font-style:italic;">"${item.message || ""}"</div>
            </td>
            <td style="text-align:center;">${item.qty}</td>
            <td style="text-align:right;">₹${parseFloat(item.total).toFixed(2)}</td>
            <td><button type="button" class="btn danger-btn tiny-btn bk-del-item" data-idx="${idx}">x</button></td>
        `;
        dom.itemsBody.appendChild(tr);
    });
}
function calculateBookingTotals() {
  // 1. Calculate the sum of all item totals (Base * Qty + Item Extras)
  let itemsTotal = bookingState.cart.reduce((sum, item) => sum + (parseFloat(item.total) || 0), 0);
  
  if (dom.basePrice) dom.basePrice.value = itemsTotal.toFixed(2);
  
  let totalBeforeDiscount = itemsTotal;

  // 2. Handle Discount Calculations
  let discVal = parseFloat(dom.discountValue.value) || 0;
  const discType = dom.discountType.value;

  if (discVal < 0) {
    alert("Discount cannot be negative!");
    dom.discountValue.value = "";
    discVal = 0;
  }

  let discountAmt = 0;
  if (discType === 'percent') {
    if (discVal > 100) {
      alert("Percentage cannot exceed 100%!");
      dom.discountValue.value = "";
      discVal = 0;
    }
    discountAmt = totalBeforeDiscount * (discVal / 100);
  } else {
    if (discVal > totalBeforeDiscount) {
      alert("Flat discount is higher than the total bill (₹" + totalBeforeDiscount.toFixed(2) + ")!");
      dom.discountValue.value = "";
      discVal = 0;
    }
    discountAmt = discVal;
  }

  // 3. Final Total Calculation
  const total = Math.max(0, totalBeforeDiscount - discountAmt);
  dom.totalAmount.textContent = total.toFixed(2);

  // 4. Advance Payment Limit Logic (0 to Total)
  let advance = parseFloat(dom.advanceAmount.value) || 0;

  // Prevent negative advance
  if (advance < 0) {
    advance = 0;
    dom.advanceAmount.value = "0.00";
  }

  // Prevent advance from exceeding total
  if (advance > total) {
    alert(`Advance cannot exceed the Total Bill (₹${total.toFixed(2)})`);
    advance = total;
    dom.advanceAmount.value = total.toFixed(2);
  }

  // 5. Calculate Balance
  const balance = Math.max(0, total - advance);
  dom.balanceAmount.textContent = balance.toFixed(2);

  return { total, advance, balance, discountAmt, itemsTotal };
}
function filterDeliveryTimesByCurrentTime() {
    if (!dom.dDate || !dom.dTimeList) return;
    const selectedDate = dom.dDate.value;
    const today = new Date().toISOString().split('T')[0];
    const allTimes = currentConfig.deliveryTimes.map(t => t.name);
    if (selectedDate !== today) { rebuildTimeOptions(allTimes); return; }
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const futureTimes = allTimes.filter(timeStr => { return convertToMinutes(timeStr) >= currentMinutes; });
    rebuildTimeOptions(futureTimes);
    if (dom.dTime.value && !futureTimes.includes(dom.dTime.value)) { dom.dTime.value = ""; }
}

function rebuildTimeOptions(timesArray) {
    dom.dTimeList.innerHTML = "";
    timesArray.forEach(t => {
        const opt = document.createElement("option");
        opt.value = t;
        dom.dTimeList.appendChild(opt);
    });
}

function convertToMinutes(timeStr) {
    const [time, period] = timeStr.split(' ');
    let [hour, minute] = time.split(':').map(Number);
    if (period === 'PM' && hour !== 12) hour += 12;
    if (period === 'AM' && hour === 12) hour = 0;
    return hour * 60 + minute;
}

function saveBooking(isWhatsapp, isPrint) {
    if (!dom.cName.value.trim()) { 
        dom.cName.focus(); 
        return; 
    }
    
    const phone = dom.cPhone.value.trim();
    if (!/^\d{10}$/.test(phone)) { 
        alert("Please enter a valid 10-digit Phone Number."); 
        dom.cPhone.focus(); 
        return; 
    }
    
    if (!dom.dDate.value) { alert("Please select a Delivery Date."); dom.dDate.focus(); return; }
    if (!dom.dTime.value.trim()) { alert("Please enter or select a Delivery Time."); dom.dTime.value = ""; return; }
    if (bookingState.cart.length === 0) { alert("Cart is empty. Please add items."); return; }
    
    const { total, advance, balance, discountAmt, itemsTotal } = calculateBookingTotals();
    
    const extras = [];
    document.querySelectorAll('.dynamic-charge-cb').forEach(cb => {
        const parent = cb.closest('label');
        const input = parent.querySelector('.dynamic-charge-input');
        const amt = parseFloat(input.value) || 0;
        const name = cb.getAttribute('data-name');
        if (amt > 0) extras.push({ name: name, amt: amt }); 
    });

    const todayISO = new Date().toISOString().split('T')[0];
    const currentCount = getCustomerOrderCount(phone);
    const nextOrder = currentCount + 1;
    const loyaltyStr = getLoyaltyBar(nextOrder);

    const bookingData = {
        orderId: generateOrderId(),
        customerName: dom.cName.value,
        customerPhone: phone,
        bookingDate: todayISO,
        bookingDateFormatted: formatDateDDMMYYYY(todayISO),
        deliveryDate: dom.dDate.value,
        deliveryDateFormatted: formatDateDDMMYYYY(dom.dDate.value),
        deliveryTime: dom.dTime.value.trim(),
        items: JSON.parse(JSON.stringify(bookingState.cart)),
        extraChargesList: extras, 
        financials: {
            subTotal: itemsTotal.toFixed(2),
            total: total.toFixed(2),
            advance: advance.toFixed(2),
            discount: discountAmt.toFixed(2),
            balance: balance.toFixed(2),
            paymentMode: dom.payMode.value
        },
        loyaltyPoints: loyaltyStr,
        orderCount: nextOrder
    };
    
    saveBookingToStorage(bookingData);
    syncBookingToExcel(bookingData);

    if (isWhatsapp) {
        const msg = buildWhatsappMessage(bookingData);
        const url = `https://wa.me/91${bookingData.customerPhone}?text=${encodeURIComponent(msg)}`;
        window.open(url, '_blank');
        closeBookingModal();
    } else if (isPrint) {
        printBookingReceipt(bookingData); // Fixed function below
        closeBookingModal();
    } else {
        alert("Order Saved Successfully!");
        closeBookingModal();
    }
}
function buildWhatsappMessage(data) {
    // 1. Loyalty Logic
    const remaining = 10 - (data.orderCount % 10 || 10);
    const loyaltySection = `*LOYALTY:* ${data.orderCount % 10 || 10} / 10
${data.orderCount % 10 === 0 ? " 10% Discount Unlocked!" : `Complete ${remaining} more orders to get 10% discount`}
Progress: ${data.loyaltyPoints}`;

    // 2. Format Products
    let productsText = data.items.map((item, index) => {
        // Calculate Product Total (Base + its specific extra charge if stored)
        const itemExtra = parseFloat(item.extraCharge) || 0;
        const itemBaseTotal = parseFloat(item.price) * parseInt(item.qty);
        const productTotal = itemBaseTotal + itemExtra;

        return `*Product ${index + 1}*
*Product:* ${item.name}
*Weight:* ${item.weight}
*Quantity:* ${item.qty}
*Base Price:* ₹${itemBaseTotal.toFixed(2)}
*Message on Cake:* "${item.message || "None"}"
${itemExtra > 0 ? `*Extra Charges:* ₹${itemExtra.toFixed(2)}\n` : ""}*Product Total:* ₹${productTotal.toFixed(2)}`;
    }).join('\n\n');

    // 3. Global Extra Charges (if any)
    let globalExtras = "";
    if (data.extraChargesList && data.extraChargesList.length > 0) {
        globalExtras = `\n*ADDITIONAL CHARGES*\n` + 
            data.extraChargesList.map(e => `${e.name}: ₹${parseFloat(e.amt).toFixed(2)}`).join('\n') + `\n`;
    }

    // 4. Final Assembly
    return `*THE CAKE POINT*
*Address:* ${COMPANY_ADDRESS}
*Phone:* ${COMPANY_PHONE}
*Instagram:* ${COMPANY_INSTAGRAM}
*Website:* https://www.thecakepoint.co.in

${loyaltySection}

━━━━━━━━━━━━━━━━━━━━━━━
*ORDER BOOKING INVOICE*
*Order No: ${data.orderId}*
━━━━━━━━━━━━━━━━━━━━━━━

Booking Date: ${data.bookingDateFormatted}
Delivery Date & Time: ${data.deliveryDateFormatted} – ${data.deliveryTime}

*CUSTOMER DETAILS*
Customer Name: ${data.customerName}
Phone Number: ${data.customerPhone}

*ORDER DETAILS*
${productsText}
${globalExtras}
*PAYMENT SUMMARY*
Sub Total: ₹${data.financials.subTotal}
Advance Paid: ₹${data.financials.advance}
Balance Amount: ₹${data.financials.balance}
Payment Mode: ${data.financials.paymentMode}

*Note*
• Balance amount to be paid at the time of delivery
• Order once confirmed cannot be cancelled

Thank you for choosing The Cake Point.
Please visit us again.`;
}
function printBookingReceipt(data) {
    const itemsRows = data.items.map((item, index) => {
        let extrasRows = "";
        if (item.extraCharges && item.extraCharges.length > 0) {
            extrasRows = item.extraCharges.map(ex => 
                `<div style="font-size:12px; margin-left:10px;">+ ${ex.name}: ₹${parseFloat(ex.rate).toFixed(2)}</div>`
            ).join('');
        }

        // Safety fallbacks to prevent 'NaN'
        const safePrice = parseFloat(item.price) || 0;
        const safeTotal = parseFloat(item.total) || 0;

        // THE FIX: Added a 4th <td> so Base and Total have their own columns
        return `
            <tr>
                <td style="padding:8px; border-bottom:1px solid #333; border-right:1px solid #333;">
                    <b>${index + 1} ${item.name}</b><br>
                    <span style="font-size:0.9em;">${item.weight}</span>
                    ${extrasRows}
                    <div style="font-size:0.85em; font-style:italic;">Msg: ${item.message || "-"}</div>
                </td>
                <td style="padding:8px; text-align:center; border-bottom:1px solid #333; border-right:1px solid #333;">${item.qty}</td>
                <td style="padding:8px; text-align:right; border-bottom:1px solid #333; border-right:1px solid #333;">₹${safePrice.toFixed(2)}</td>
                <td style="padding:8px; text-align:right; border-bottom:1px solid #333;"><b>₹${safeTotal.toFixed(2)}</b></td>
            </tr>`;
    }).join('');

    // 2. Handle Global Discount Formatting (With Fallbacks)
    const totalAmt = parseFloat(data.financials.total) || 0;
    const advanceAmt = parseFloat(data.financials.advance) || 0;
    const balanceAmt = parseFloat(data.financials.balance) || 0;
    const discAmt = parseFloat(data.financials.discount) || 0;
    const subTotalVal = totalAmt + discAmt;

    let discountRow = "";
    if (discAmt > 0) {
        let label = "Discount";
        if (data.financials.discountType === 'percent') {
            label = `Discount (${data.financials.discountValue}%)`;
        } else if (data.financials.discountType === 'flat') {
            label = "Discount (Flat)";
        }
        discountRow = `<tr><td style="padding:5px; text-align:right;">${label}:</td><td style="padding:5px; text-align:right; color:red;">-₹${discAmt.toFixed(2)}</td></tr>`;
    }

    // 3. Loyalty UI Logic
    let loyaltyHtml = "";
    if (data.loyaltyPoints) {
        const countMatch = data.loyaltyPoints.match(/(\d+)\s*\/\s*10/);
        const currentCount = countMatch ? parseInt(countMatch[1]) : 0;
        const remaining = 10 - currentCount;
        const loyaltyMsg = currentCount === 10 
            ? "🎉 Congratulations! You got 10% Loyalty Discount" 
            : `Complete ${remaining} more orders for 10% discount`;

        loyaltyHtml = `
            <tr>
                <td colspan="4" style="text-align:center; padding:10px 5px; border-top:1px dashed #000; font-family: monospace;">
                    <div style="font-weight:bold; font-size:14px;">Loyalty: ${data.loyaltyPoints}</div>
                    <div style="font-size:12px; margin-top:3px;">${loyaltyMsg}</div>
                </td>
            </tr>`;
    }

    // 4. Construct Final Print Template
    const html = `
    <table class="bill-table" style="margin-top:0; width:100%; font-size:14px;">
        <tr>
            <td style="padding:5px;"><b>Booking Date:</b> ${data.bookingDateFormatted}</td>
            <td style="padding:5px; text-align:right;"><b>Time:</b> ${new Date().toLocaleTimeString()}</td>
        </tr>
        <tr>
            <td style="padding:5px;"><b>Bill No:</b> ${data.orderId}</td>
            <td style="padding:5px; text-align:right;"><b>Customer:</b> ${data.customerName}</td>
        </tr>
        <tr style="background:#e6fffa;">
            <td style="padding:10px; border-top:1px dashed #333; border-bottom:1px dashed #333;" colspan="2">
                <b>DELIVERY DATE:</b> <span style="font-size:16px; font-weight:bold;">${data.deliveryDateFormatted}</span> @ ${data.deliveryTime}
            </td>
        </tr>
    </table>
    
    <table style="width:100%; border-collapse:collapse; margin-top:10px; border:1px solid #333;">
        <thead>
            <tr style="background:#f0f0f0; border-bottom:1px solid #333;">
                <th style="padding:8px; text-align:left; border-right:1px solid #333;">Item Description</th>
                <th style="padding:8px; text-align:center; border-right:1px solid #333; width:40px;">Qty</th>
                <th style="padding:8px; text-align:right; border-right:1px solid #333; width:80px;">Base</th>
                <th style="padding:8px; text-align:right; width:80px;">Total</th>
            </tr>
        </thead>
        <tbody>
            ${itemsRows}
            ${loyaltyHtml}
        </tbody>
    </table>

    <div style="margin-top:20px; page-break-inside: avoid;">
        <table style="width:320px; border-collapse:collapse; font-size:14px; margin-left:auto;">
            <tr><td style="padding:5px; text-align:right;">Subtotal:</td><td style="padding:5px; text-align:right;">₹${subTotalVal.toFixed(2)}</td></tr>
            ${discountRow}
            <tr style="border-top:2px solid #333; font-size:16px;"><td style="padding:8px 5px; text-align:right;"><b>Total Amount:</b></td><td style="padding:8px 5px; text-align:right;"><b>₹${totalAmt.toFixed(2)}</b></td></tr>
            <tr><td style="padding:5px; text-align:right;">Payment Mode:</td><td style="padding:5px; text-align:right;">${data.financials.paymentMode || "Cash"}</td></tr>
            <tr><td style="padding:5px; text-align:right;">Paid Amount:</td><td style="padding:5px; text-align:right;">₹${advanceAmt.toFixed(2)}</td></tr>
            <tr style="font-weight:bold; font-size:15px;"><td style="padding:5px; text-align:right;">Balance Amount:</td><td style="padding:5px; text-align:right;">₹${balanceAmt.toFixed(2)}</td></tr>
        </table>
    </div>

    <div style="margin-top:15px; text-align:left; font-size:12px;">
        <b>Note:</b>
        <ul style="margin: 5px 0 0 20px; padding:0;">
            <li>Balance amount to be paid at the time of delivery</li>
            <li>Order once confirmed cannot be cancelled</li>
        </ul>
    </div>
    
    <div style="margin-top:40px; text-align:center; font-weight:bold; font-size:14px;">
        COME BACK TO VISIT AGAIN<br>
        <span style="font-size:12px; font-weight:normal;">Thank you for choosing The Cake Point!</span>
    </div>`;
    
    if (typeof printReceipt === 'function') printReceipt(`Booking ${data.orderId}`, html, 'full');
}
function generateOrderId() {
    return 'ORD-' + Date.now().toString().slice(-6);
}

function getBookings() {
    return JSON.parse(localStorage.getItem(BOOKINGS_KEY) || "[]");
}

// Replace the saveBookingToStorage function in booking.js
function saveBookingToStorage(booking) {
    const bookings = getBookings();
    const isFullPaid = parseFloat(booking.financials.balance) <= 0;
    booking.isDelivered = false;
    booking.status = isFullPaid ? "Fully Paid" : "Advance Paid";
    bookings.push(booking);
    localStorage.setItem(BOOKINGS_KEY, JSON.stringify(bookings));
    
    // Ensure transactionAmount is the TOTAL bill including extras
    const transactionAmount = parseFloat(booking.financials.total); 
    
    const modeLabel = isFullPaid ? 
        `${booking.financials.paymentMode} (Full Paid)` : 
        `${booking.financials.paymentMode} (Advance: ₹${booking.financials.advance})`;

 const saleRecord = {
        receiptNo: booking.orderId,
        date: booking.bookingDate,
        time: new Date().toLocaleTimeString(),
        customerName: booking.customerName,
        customerPhone: booking.customerPhone,
        itemsCount: booking.items.length,
        total: transactionAmount, // Now sends the FULL bill amount to Excel
        discount: parseFloat(booking.financials.discount),
        paymentMode: modeLabel,
        isBooking: true,

        // 👇 NEW: Added missing fields for perfect history reprints
        deliveryDate: booking.deliveryDate,         
        deliveryTime: booking.deliveryTime,         
        extraChargesList: booking.extraChargesList, 
        cakeText: booking.items[0] && booking.items[0].message ? booking.items[0].message : "",  

        items: booking.items.map(i => ({
            name: i.name,
            qty: i.qty,
            price: i.price,
            amount: i.total, // Correctly includes extras
            weight: i.weight,
            // 👇 NEW: Keep item extras and messages
            message: i.message || "",             
            extraCharges: i.extraCharges || []    
        })),
        received: parseFloat(booking.financials.advance),
        balance: parseFloat(booking.financials.balance)
    };
    
    if (typeof saveSale === 'function') saveSale(saleRecord);
}
function formatDateDDMMYYYY(dateString) {
    if (!dateString) return "";
    const parts = dateString.split("-");
    if (parts.length === 3) return `${parts[2]} / ${parts[1]} / ${parts[0]}`;
    return dateString;
}

function resetBookingForm() {
    dom.form.reset();
    bookingState.cart = [];
    renderBookingCart();
    dom.totalAmount.textContent = "0.00";
    dom.balanceAmount.textContent = "0.00";
    if (dom.dAmPm) dom.dAmPm.style.display = 'none';
    if (dom.qtyInput) dom.qtyInput.value = "1";
    switchBookingTab('new');
    populateBookingCategories();
    populateProductDatalist("All");
    if (dom.qtyContainer) dom.qtyContainer.style.display = 'none';
    if (deliveryDatePicker) deliveryDatePicker.setDate(new Date());
    const lb = document.getElementById("bkLoyaltyBox");
    if(lb) lb.classList.add("hidden");
}

function checkOrderIsActive(order) {
    if (!order.deliveryDate) return false;
    const [y, m, d] = order.deliveryDate.split('-').map(Number);
    const orderDate = new Date(y, m - 1, d);
    orderDate.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isPastDate = orderDate < today;
    const isFullyPaid = parseFloat(order.financials.balance) <= 0;
    if (order.isDelivered) return false;
    if (isFullyPaid && isPastDate) return false;
    return true;
}

window.renderOrdersList = function(type) {
    let bookings = getBookings();
    const tbody = type === 'active' ? document.getElementById('activeBookingBody') : document.getElementById('passedBookingBody');
    if (!tbody) return;
    tbody.innerHTML = '';
    let filtered = bookings.filter(b => {
        const isActive = checkOrderIsActive(b);
        return type === 'active' ? isActive : !isActive;
    });
    filtered.sort((a, b) => {
        const dateA = a.deliveryDate;
        const dateB = b.deliveryDate;
        if (type === 'active') {
            if (dateA !== dateB) return dateA.localeCompare(dateB);
            return convertTo24Hour(a.deliveryTime) - convertTo24Hour(b.deliveryTime);
        } else {
            if (dateA !== dateB) return dateB.localeCompare(dateA);
            return convertTo24Hour(b.deliveryTime) - convertTo24Hour(a.deliveryTime);
        }
    });
    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; padding:20px; color:#777;">No ${type} orders found.</td></tr>`;
        return;
    }
    filtered.forEach((b, index) => {
        const tr = document.createElement('tr');
        
        let actions = `<button class="btn secondary-btn tiny-btn" data-action="print" data-id="${b.orderId}" title="Print">🖨️</button>
                       <button class="btn primary-btn tiny-btn" data-action="whatsapp" data-id="${b.orderId}" title="WhatsApp">📱</button>`;
        
        if (type === 'active') {
            actions += `<button class="btn tiny-btn" style="background:#ecc94b; color:white; border:none; margin-left:4px;" data-action="pickup-reminder" data-id="${b.orderId}" title="Send Pickup Reminder">🔔</button>
                        <button class="btn tiny-btn" style="background:#e53e3e; color:white; border:none; margin-left:4px;" data-action="delay-update" data-id="${b.orderId}" title="Send Delay Update">⏳</button>`;
            
            const balanceVal = parseFloat(b.financials.balance);
            let deliverBtn = '';
            
            if (balanceVal > 0) {
                deliverBtn = `<button class="btn tiny-btn" style="background:#718096; color:white; border:none; margin-right:4px; opacity:0.8;" data-action="deliver-check" data-id="${b.orderId}" title="Pending Due: ₹${balanceVal}">🔒</button>`;
            } else {
                deliverBtn = `<button class="btn tiny-btn" style="background:#2f855a; color:white; border:none; margin-right:4px;" data-action="deliver" data-id="${b.orderId}" title="Mark as Delivered">✅</button>`;
            }
            actions = deliverBtn + actions;
        }

        if (type === 'passed') {
            actions += `<button class="btn danger-btn tiny-btn" data-action="delete" data-id="${b.orderId}" title="Delete" style="margin-left:5px;">🗑️</button>`;
        }
        
        let itemSummary = b.items && b.items.length > 1 ? `${b.items.length} Items (See Details)` : (b.items && b.items[0] ? `${b.items[0].name} (${b.items[0].weight})` : b.productName);
        const statusBadge = b.isDelivered ? `<span style="font-size:0.8rem; color:green; font-weight:bold;">(Delivered)</span>` : ``;
        tr.innerHTML = `<td style="text-align:center;">${index + 1}</td><td>${b.orderId}</td><td>${b.bookingDateFormatted}</td><td>${b.deliveryDateFormatted}<br><span style="font-size:0.8rem; color:#555;">${b.deliveryTime}</span></td><td><div style="font-weight:600;">${b.customerName} ${statusBadge}</div><div style="font-size:0.8rem; color:#666;">${b.customerPhone}</div></td><td style="font-size:0.85rem; line-height:1.4;">${itemSummary}</td><td style="font-weight:bold;">₹${b.financials.total}</td><td style="font-weight:bold; color:${parseFloat(b.financials.balance) > 0 ? '#d7263d' : 'green'};">₹${b.financials.balance}</td><td style="display:flex; gap:5px;">${actions}</td>`;
        tbody.appendChild(tr);
    });
}

function convertTo24Hour(timeStr) {
    if (!timeStr || timeStr === "Any Time") return 9999;
    const parts = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!parts) return 0;
    let hours = parseInt(parts[1], 10);
    const minutes = parseInt(parts[2], 10);
    const modifier = parts[3].toUpperCase();
    if (hours === 12 && modifier === 'AM') hours = 0;
    if (hours !== 12 && modifier === 'PM') hours += 12;
    return (hours * 60) + minutes;
}

function handleListActions(e) {
    const btn = e.target.closest('button');
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    if (!id) return;

    if (action === 'pickup-reminder') {
        const bookings = getBookings();
        const order = bookings.find(b => b.orderId === id);
        if (!order) return;
        
        const msg = `Order Pickup Reminder\n\nCompany: ${COMPANY_NAME}\nOrder ID: ${order.orderId}\nProduct: ${order.productName}\n\nHello\nYour order is ready for pickup at our shop.\nPlease collect it at your convenience.\n\nAddress: ${COMPANY_ADDRESS}\nContact: ${COMPANY_PHONE}\n\nThank you for shopping with us!`;
        const url = `https://wa.me/91${order.customerPhone}?text=${encodeURIComponent(msg)}`;
        window.open(url, '_blank');
        return;
    }

    if (action === 'delay-update') {
        const bookings = getBookings();
        const order = bookings.find(b => b.orderId === id);
        if (!order) return;

        const msg = `Order Delay Update\n\nCompany: ${COMPANY_NAME}\nOrder ID: ${order.orderId}\nProduct: ${order.productName}\n\nHello\nWe regret to inform you that your order is slightly delayed due to unavoidable reasons.\nWe are working on it and will update you once it is ready for pickup.\n\n${COMPANY_ADDRESS}\n${COMPANY_PHONE}\n\nThank you for your patience and support.`;
        const url = `https://wa.me/91${order.customerPhone}?text=${encodeURIComponent(msg)}`;
        window.open(url, '_blank');
        return;
    }

    if (action === 'deliver-check') {
         const bookings = getBookings();
         const order = bookings.find(b => b.orderId === id);
         const due = order ? order.financials.balance : "0";
         alert(`⚠️ Payment Pending!\n\nThis order has a balance of ₹${due}.\nPlease collect the payment using "Pay Due" (top right) before marking as delivered.`);
         return;
    }
    
    if (action === 'delete') {
        const pw = prompt("Enter Permission Password to DELETE this order:");
        if (pw !== "WMAW") {
            alert("Incorrect Password. Access Denied.");
            return;
        }
        if (confirm("Are you sure you want to delete this order? This will remove it from Sales Report and Excel as well.")) {
            deleteBooking(id);
        }
        return;
    }
    
    if (action === 'deliver') {
        const bookings = getBookings();
        const order = bookings.find(b => b.orderId === id);
        if (order && parseFloat(order.financials.balance) > 0) {
            alert("Cannot deliver. Balance pending.");
            return;
        }
        if (confirm("Mark this order as Delivered? It will move to the Passed/History tab.")) {
            markOrderAsDelivered(id);
        }
        return;
    }
    
    const bookings = getBookings();
    const order = bookings.find(b => b.orderId === id);
    if (!order) return;
    if (action === 'print') printBookingReceipt(order);
    else if (action === 'whatsapp') {
        const msg = buildWhatsappMessage(order);
        const url = `https://wa.me/91${order.customerPhone}?text=${encodeURIComponent(msg)}`;
        window.open(url, '_blank');
    }
}

function markOrderAsDelivered(orderId) {
    const bookings = getBookings();
    const idx = bookings.findIndex(b => b.orderId === orderId);
    if (idx > -1) {
        bookings[idx].isDelivered = true;
        bookings[idx].status = "Delivered";
        localStorage.setItem(BOOKINGS_KEY, JSON.stringify(bookings));
        renderOrdersList('active');
        renderOrdersList('passed');
    }
}

function deleteBooking(orderId) {
    let bookings = getBookings();
    const newBookings = bookings.filter(b => b.orderId !== orderId);
    localStorage.setItem(BOOKINGS_KEY, JSON.stringify(newBookings));

    deleteBookingFromExcel(orderId);

    let sales = JSON.parse(localStorage.getItem(SALES_KEY_REF) || "[]");
    
    const newSales = sales.filter(s => {
        const isMainBill = s.receiptNo === orderId;
        const isLinkedPayment = s.items && s.items.some(i => i.name && i.name.includes(`[${orderId}]`));
        return !isMainBill && !isLinkedPayment;
    });

    localStorage.setItem(SALES_KEY_REF, JSON.stringify(newSales));
    renderOrdersList('passed');
}

function setupEnterNavigation() {
    const fieldOrder = ['bkCustomerName', 'bkCustomerPhone', 'bkDeliveryDate', 'bkDeliveryTime', 'bkCategory', 'bkProductName', 'bkWeight', 'bkItemPrice', 'bkCakeText', 'btnAddBookingItem'];
    fieldOrder.forEach((id, index) => {
        const currentElement = document.getElementById(id);
        if (currentElement) {
            currentElement.addEventListener('keydown', function(e) {
                if (e.key === "Enter") {
                    e.preventDefault();
                    const nextId = fieldOrder[index + 1];
                    if (nextId) {
                        const nextElement = document.getElementById(nextId);
                        if (nextElement) {
                            nextElement.focus();
                            if (nextElement.type === 'text' || nextElement.type === 'number' || nextElement.type === 'tel') nextElement.select();
                        }
                    }
                }
            });
        }
    });
}

function setupBookingHotkeys() {
    document.addEventListener('keydown', (e) => {
        const dueModal = document.getElementById('duePaymentModal');
        if (dueModal && !dueModal.classList.contains('hidden')) {
            if (e.key === "F2") { e.preventDefault(); document.getElementById('btnDueSave').click(); return; }
            else if (e.key === "F3") { e.preventDefault(); document.getElementById('btnDueWhatsapp').click(); return; }
            else if (e.key === "F4") { e.preventDefault(); document.getElementById('btnDuePrint').click(); return; }
            else if (e.key === "Escape") { e.preventDefault(); document.getElementById('btnCloseDuePay').click(); return; }
            return;
        }

        const bookingModal = document.getElementById('bookingModal');
        if (!bookingModal || bookingModal.classList.contains('hidden')) return;

        if (e.key === "F2") { e.preventDefault(); const btn = document.getElementById('btnSaveBooking'); if (btn) btn.click(); }
        else if (e.key === "F3") { e.preventDefault(); const btn = document.getElementById('btnWhatsAppBooking'); if (btn) btn.click(); }
        else if (e.key === "F4") { e.preventDefault(); const btn = document.getElementById('btnPrintSaveBooking'); if (btn) btn.click(); }
        else if (e.key === "Escape") { e.preventDefault(); const btn = document.getElementById('btnCloseBooking'); if (btn) btn.click(); }
    });
}

async function syncBookingToExcel(bookingData) {
    try {
        await fetch("http://127.0.0.1:8000/save-bill", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                receiptNo: bookingData.orderId,
                date: bookingData.bookingDate,
                customerName: bookingData.customerName,
                customerPhone: bookingData.customerPhone || "",
                total: parseFloat(bookingData.financials.advance),
                paymentMode: bookingData.financials.paymentMode === "Due Pay" ? "Due Pay" : "Order Booking"
            })
        });
    } catch (error) {
        console.error("Booking Excel Sync Failed:", error);
    }
}

async function deleteBookingFromExcel(orderId) {
    try {
        const response = await fetch("http://127.0.0.1:8000/delete-bill", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ receiptNo: orderId })
        });
        const data = await response.json();
        if (data.status === "error") {
            alert("⚠️ Excel Error: " + data.message);
            console.error("Backend Error:", data.message);
        } else {
            console.log(`Deleted ${orderId} from Excel`);
        }
    } catch (error) {
        console.error("Network Error:", error);
        alert("⚠️ Connection Error: Is Python running?");
    }
}
async function handleRestore(backupData) {
    if (!confirm("Are you sure? This will replace all current orders with the backup data.")) return;

    try {
        const response = await fetch("http://127.0.0.1:8000/restore-bills", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ bills: backupData })
        });

        const result = await response.json();

        if (result.status === "success") {
            // SYNC ALL STORAGE KEYS
            const dataString = JSON.stringify(backupData);
            localStorage.setItem("tcp_bookings_v1", dataString);      // Updates Bookings
            localStorage.setItem("tcp_sales_history_v1", dataString); // Updates Billing History

            alert("✅ Success! Excel and App are now updated.");
            window.location.reload(); // Force refresh to show new data
        } else {
            alert("❌ Server Error: " + result.message);
        }
    } catch (error) {
        alert("❌ Connection Error: Is the Python server running?");
    }
}
// Final Step: Initialize the system
document.addEventListener('DOMContentLoaded', initBookingSystem);