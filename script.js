/* ===============================
   THE CAKE POINT - MAIN SCRIPT
   (UPDATED WITH TRIPLE-SYNC LOGIC)
=============================== */

const ADMIN_USER = "raja";
const ADMIN_PASS = "raja";
const PRODUCTS_KEY = "tcp_products_v8"; 
const SALES_KEY = "tcp_sales_history_v1";
const BOOKING_KEY_REF = "tcp_bookings_v1"; 


// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    // Existing initialization for bookings
    if(typeof initBookingSystem === 'function') initBookingSystem();

    // 1. SETUP HISTORY FILTER LOGIC
    const periodSelect = document.getElementById('historyPeriod');
    const customContainer = document.getElementById('customDateContainer');

    if (periodSelect) {
        // Initialize Flatpickr for the custom date range input
     // Inside document.addEventListener('DOMContentLoaded', () => { ...

const fp = flatpickr("#customDateRange", {
    mode: "range",
    dateFormat: "Y-m-d",
    altInput: true,
    altFormat: "F j, Y",
    // This hook runs for every day rendered in the calendar
    onDayCreate: function(dObj, dStr, fp, dayElem) {
        // dayElem.dateObj is the date for the current cell
        const date = dayElem.dateObj;
        const day = date.getDay();
        
        // 0 is Sunday, 6 is Saturday
        if (day === 0 || day === 6) {
            dayElem.classList.add("weekend-red");
        }
    }
});
        // Toggle visibility of the calendar input
        periodSelect.addEventListener('change', (e) => {
            if (e.target.value === 'custom') {
                customContainer.classList.remove('hidden');
                customContainer.style.display = 'block';
            } else {
                customContainer.classList.add('hidden');
                customContainer.style.display = 'none';
            }
        });
    }
});

function saveBillToHistory(bill) {
  const history = JSON.parse(localStorage.getItem(SALES_KEY) || "[]");

  history.unshift({
    receiptNo: bill.receiptNo,
    date: bill.date,
    customerName: bill.customerName || "",
    customerPhone: bill.customerPhone || "",
    total: bill.total,
    paymentMode: bill.paymentMode,
    timestamp: Date.now()
  });

  localStorage.setItem(SALES_KEY, JSON.stringify(history));
}
/* ================= LOYALTY ENGINE ================= */

function getCustomerOrderCount(phone) {
  if (!phone || phone.length !== 10) return 0;
  const sales = JSON.parse(localStorage.getItem(SALES_KEY) || "[]");
  return sales.filter(s => s.customerPhone === phone && !s.isDuePayment).length;
}

function getLoyaltyProgressBar(orderNumber) {
  const progress = orderNumber % 10; 
  const displayProgress = (progress === 0 && orderNumber > 0) ? 10 : progress;
  const filled = "█".repeat(displayProgress);
  const empty = "░".repeat(10 - displayProgress);
  return `[${filled}${empty}] ${displayProgress} / 10`;
}

function showLoyaltyPopup() {
  const popup = document.createElement("div");
  popup.className = "loyalty-popup";
  popup.innerHTML = "🎉 10th Order Reward!<br>10% DISCOUNT APPLIED";
  document.body.appendChild(popup);

  if (typeof confetti === 'function') {
    confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
  }

  setTimeout(() => {
    popup.style.animation = "toastSlideOut 0.5s forwards";
    setTimeout(() => popup.remove(), 500);
  }, 3000);
}

// Use a single initialization block
document.addEventListener("DOMContentLoaded", () => {
    let loyaltyShownFor = null;
    let lastProcessedPhone = "";

    const phoneInput = document.getElementById("customerPhone");
    const nameInput = document.getElementById("customerName");
    const discountInput = document.getElementById("discountValue");
    const discountSelect = document.getElementById("discountType"); // Added to handle percent/flat

    // SAFETY CHECK: If these aren't on the current page, stop the script
    if (!phoneInput || !nameInput) return;

    // 👇 GLOBAL RESET FUNCTION: Wipes Discount and Loyalty perfectly
    window.resetLoyaltyUI = function() {
        loyaltyShownFor = null;
        lastProcessedPhone = "";
        
        if (discountInput) discountInput.value = "";
        if (discountSelect) discountSelect.value = "flat";
        
        updateLoyaltyUI(""); // Wipes the progress bar box
    };

    function updateLoyaltyUI(phone) {
        let box = document.getElementById("loyaltyProgressBox");

        if (!box) {
            box = document.createElement("div");
            box.id = "loyaltyProgressBox";
            box.className = "loyalty-message-area";
            phoneInput.parentNode.appendChild(box);
        }

        if (!phone || phone.length !== 10) {
            box.style.display = "none";
            box.innerHTML = "";
            return;
        }

        // Logic for orders
        const count = typeof getCustomerOrderCount === 'function' ? getCustomerOrderCount(phone) : 0;
        const nextOrder = count + 1;

        box.style.display = "block";
        box.style.marginTop = "5px";

        if (nextOrder % 10 === 0) {
            box.innerHTML = "✨ <strong>10th Order! 10% Discount active.</strong>";
            box.style.color = "#2c7a7b";
        } else {
            box.innerHTML = "Loyalty: " + (typeof getLoyaltyProgressBar === 'function' ? getLoyaltyProgressBar(nextOrder) : "");
            box.style.color = "#ff6a88";
        }
    }

    // --- PHONE INPUT LISTENER ---
    phoneInput.addEventListener('input', (e) => {
        const val = e.target.value.trim();

        if (val === "") {
            window.resetLoyaltyUI(); // Use the global reset!
            nameInput.value = "";
            if (typeof calculateTotals === 'function') calculateTotals();
            return;
        }

        updateLoyaltyUI(val);

        if (val.length === 10 && val !== lastProcessedPhone) {
            lastProcessedPhone = val;
            const nextOrder = (typeof getCustomerOrderCount === 'function' ? getCustomerOrderCount(val) : 0) + 1;

            if (nextOrder % 10 === 0 && loyaltyShownFor !== val) {
                loyaltyShownFor = val;
                if (typeof showLoyaltyPopup === 'function') showLoyaltyPopup();
                
                if (discountInput) discountInput.value = 10;
                if (discountSelect) discountSelect.value = "percent"; // Auto-selects %
            } else if (nextOrder % 10 !== 0) {
                if (discountInput) discountInput.value = "";
                if (discountSelect) discountSelect.value = "flat";
            }

            if (typeof calculateTotals === 'function') calculateTotals();
        }
    });

    // --- NAME INPUT LISTENER ---
    nameInput.addEventListener('input', (e) => {
        let value = e.target.value;
        const cleanedValue = value.replace(/[^a-zA-Z\s]/g, "");

        if (value !== cleanedValue) {
            e.target.value = cleanedValue;
        }

        if (e.target.value.trim() === "") {
            phoneInput.value = "";
            window.resetLoyaltyUI(); // Use the global reset!
            if (typeof calculateTotals === 'function') calculateTotals();
        }
    });

    // =========================================================
    // AUTO-CLEAR HOTFIX (Listens for Save, Print, Send, Clear)
    // =========================================================
    document.addEventListener("click", (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;

        const btnText = btn.innerText.toLowerCase();
        const btnId = (btn.id || "").toLowerCase();
        
        if (btnText.includes("save") || btnId.includes("save") ||
            btnText.includes("print") || btnId.includes("print") ||
            btnText.includes("clear") || btnId.includes("clear") ||
            btnText.includes("send") || btnId.includes("send")) {
            
            // Wait 300ms to allow the bill to save/print first
            setTimeout(() => {
                // If the main customer box was cleared by your existing code, wipe the rest!
                if (!phoneInput || phoneInput.value.trim() === "") {
                    window.resetLoyaltyUI();
                    
                    // Backup check to hide any other loyalty UI elements
                    const loyaltyBoxes = ["loyaltyDisplay", "loyaltyMessage", "loyaltyText"];
                    loyaltyBoxes.forEach(id => {
                        const el = document.getElementById(id);
                        if (el) {
                            el.innerHTML = "";
                            el.style.display = "none";
                        }
                    });

                    // Recalculate cart to guarantee total is exactly ₹0.00
                    if (typeof calculateTotals === "function") calculateTotals();
                }
            }, 300);
        }
    });
});
const defaultProducts = [
  // --- FRESH CREAM ---
  {id:101, name:"FC Vanilla Cake", weight:"500 gm", price:325, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1571115177098-24ec42ed204d?w=400"},
  {id:102, name:"FC Vanilla Cake", weight:"1 kg", price:650, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1571115177098-24ec42ed204d?w=400"},
  {id:103, name:"FC Black Forest Cake", weight:"500 gm", price:350, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1606890737304-57a1ca8a5b62?w=400"},
  {id:104, name:"FC Black Forest Cake", weight:"1 kg", price:700, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1606890737304-57a1ca8a5b62?w=400"},
  {id:105, name:"FC Choco Delight Cake", weight:"500 gm", price:375, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1624396963238-df0e48367ff7?w=400"},
  {id:106, name:"FC Choco Delight Cake", weight:"1 kg", price:750, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1624396963238-df0e48367ff7?w=400"},
  {id:107, name:"FC Choco Truffle Cake", weight:"500 gm", price:375, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1588195538326-c5b1e9f80a1b?w=400"},
  {id:108, name:"FC Choco Truffle Cake", weight:"1 kg", price:750, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1588195538326-c5b1e9f80a1b?w=400"},
  {id:109, name:"FC Chocolate Cake", weight:"500 gm", price:382, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400"},
  {id:110, name:"FC Chocolate Cake", weight:"1 kg", price:775, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400"},
  {id:111, name:"FC Mango Cake", weight:"500 gm", price:400, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1627834377411-8da5f4f09de8?w=400"},
  {id:112, name:"FC Mango Cake", weight:"1 kg", price:800, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1627834377411-8da5f4f09de8?w=400"},
  {id:113, name:"FC White Forest Cake", weight:"500 gm", price:400, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1535141192574-5d4897c12636?w=400"},
  {id:114, name:"FC White Forest Cake", weight:"1 kg", price:800, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1535141192574-5d4897c12636?w=400"},
  {id:115, name:"FC Pineapple Cake", weight:"500 gm", price:400, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1506459225024-1428097a7e18?w=400"},
  {id:116, name:"FC Pineapple Cake", weight:"1 kg", price:800, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1506459225024-1428097a7e18?w=400"},
  {id:117, name:"FC Strawberry Cake", weight:"500 gm", price:400, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1611293388250-580b08c4a145?w=400"},
  {id:118, name:"FC Strawberry Cake", weight:"1 kg", price:800, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1611293388250-580b08c4a145?w=400"},
  {id:119, name:"FC Choco Pineapple Cake", weight:"500 gm", price:425, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1596483569837-d2c676d338f0?w=400"},
  {id:120, name:"FC Choco Pineapple Cake", weight:"1 kg", price:850, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1596483569837-d2c676d338f0?w=400"},
  {id:121, name:"FC Mixed Berry Fruit Cake", weight:"500 gm", price:425, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1626803775151-61d756612f97?w=400"},
  {id:122, name:"FC Mixed Berry Fruit Cake", weight:"1 kg", price:850, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1626803775151-61d756612f97?w=400"},
  {id:123, name:"FC Choco Strawberry Cake", weight:"500 gm", price:425, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1586985289688-ca3cf47d3e6e?w=400"},
  {id:124, name:"FC Choco Strawberry Cake", weight:"1 kg", price:850, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1586985289688-ca3cf47d3e6e?w=400"},
  {id:125, name:"FC German Black Forest", weight:"500 gm", price:425, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1571115177098-24ec42ed204d?w=400"},
  {id:126, name:"FC German Black Forest", weight:"1 kg", price:850, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1571115177098-24ec42ed204d?w=400"},
  {id:127, name:"FC Choco Orange Cake", weight:"500 gm", price:425, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1558301211-0d8c8ddee6ec?w=400"},
  {id:128, name:"FC Choco Orange Cake", weight:"1 kg", price:850, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1558301211-0d8c8ddee6ec?w=400"},
  {id:129, name:"FC Strawberry Banana Cake", weight:"500 gm", price:425, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=400"},
  {id:130, name:"FC Strawberry Banana Cake", weight:"1 kg", price:850, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=400"},
  {id:131, name:"FC Litchi Cake", weight:"500 gm", price:425, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?w=400"},
  {id:132, name:"FC Litchi Cake", weight:"1 kg", price:850, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?w=400"},
  {id:133, name:"FC Black Current Cake", weight:"500 gm", price:425, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1562440499-64c9a111f713?w=400"},
  {id:134, name:"FC Black Current Cake", weight:"1 kg", price:850, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1562440499-64c9a111f713?w=400"},
  {id:135, name:"FC Butter Scotch Cake", weight:"500 gm", price:437, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1542826438-bd32f43d626f?w=400"},
  {id:136, name:"FC Butter Scotch Cake", weight:"1 kg", price:875, category:"Fresh Cream", image:"https://images.unsplash.com/photo-1542826438-bd32f43d626f?w=400"},

  // --- EXOTIC ---
  {id:201, name:"FC Rainbow Cake", weight:"500 gm", price:525, category:"Exotic", image:"https://images.unsplash.com/photo-1535254973040-607b474cb50d?w=400"},
  {id:202, name:"FC Rainbow Cake", weight:"1 kg", price:1050, category:"Exotic", image:"https://images.unsplash.com/photo-1535254973040-607b474cb50d?w=400"},
  {id:203, name:"FC Red Velvet Cake", weight:"500 gm", price:625, category:"Exotic", image:"https://images.unsplash.com/photo-1586788680434-30d32443f858?w=400"},
  {id:204, name:"FC Red Velvet Cake", weight:"1 kg", price:1250, category:"Exotic", image:"https://images.unsplash.com/photo-1586788680434-30d32443f858?w=400"},
  {id:205, name:"FC Opera Cake", weight:"500 gm", price:625, category:"Exotic", image:"https://images.unsplash.com/photo-1619530438183-f3630467554f?w=400"},
  {id:206, name:"FC Opera Cake", weight:"1 kg", price:1250, category:"Exotic", image:"https://images.unsplash.com/photo-1619530438183-f3630467554f?w=400"},
  {id:207, name:"FC Death By Chocolate", weight:"500 gm", price:625, category:"Exotic", image:"https://images.unsplash.com/photo-1583338917451-ace272013318?w=400"},
  {id:208, name:"FC Death By Chocolate", weight:"1 kg", price:1250, category:"Exotic", image:"https://images.unsplash.com/photo-1583338917451-ace272013318?w=400"},
  {id:209, name:"FC Choco Caramel Cake", weight:"500 gm", price:625, category:"Exotic", image:"https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?w=400"},
  {id:210, name:"FC Choco Caramel Cake", weight:"1 kg", price:1250, category:"Exotic", image:"https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?w=400"},
  {id:211, name:"FC Choco Mousse Cake", weight:"500 gm", price:625, category:"Exotic", image:"https://images.unsplash.com/photo-1542826438-bd32f43d626f?w=400"},
  {id:212, name:"FC Choco Mousse Cake", weight:"1 kg", price:1250, category:"Exotic", image:"https://images.unsplash.com/photo-1542826438-bd32f43d626f?w=400"},
  {id:213, name:"FC Coconut Pandan Cake", weight:"500 gm", price:625, category:"Exotic", image:"https://images.unsplash.com/photo-1519340333755-56e9c1d04579?w=400"},
  {id:214, name:"FC Coconut Pandan Cake", weight:"1 kg", price:1250, category:"Exotic", image:"https://images.unsplash.com/photo-1519340333755-56e9c1d04579?w=400"},
  {id:215, name:"FC Choco Nuts Cake", weight:"500 gm", price:625, category:"Exotic", image:"https://images.unsplash.com/photo-1558301211-0d8c8ddee6ec?w=400"},
  {id:216, name:"FC Choco Nuts Cake", weight:"1 kg", price:1250, category:"Exotic", image:"https://images.unsplash.com/photo-1558301211-0d8c8ddee6ec?w=400"},
  {id:217, name:"FC Ice Cream Cake", weight:"500 gm", price:625, category:"Exotic", image:"https://images.unsplash.com/photo-1501443762994-82bd5dace89a?w=400"},
  {id:218, name:"FC Ice Cream Cake", weight:"1 kg", price:1250, category:"Exotic", image:"https://images.unsplash.com/photo-1501443762994-82bd5dace89a?w=400"},
  {id:219, name:"FC SPL Garnish Cake", weight:"500 gm", price:625, category:"Exotic", image:"https://images.unsplash.com/photo-1535141192574-5d4897c12636?w=400"},
  {id:220, name:"FC SPL Garnish Cake", weight:"1 kg", price:1250, category:"Exotic", image:"https://images.unsplash.com/photo-1535141192574-5d4897c12636?w=400"},
  {id:221, name:"FC Strawberry Cheese", weight:"500 gm", price:625, category:"Exotic", image:"https://images.unsplash.com/photo-1611293388250-580b08c4a145?w=400"},
  {id:222, name:"FC Strawberry Cheese", weight:"1 kg", price:1250, category:"Exotic", image:"https://images.unsplash.com/photo-1611293388250-580b08c4a145?w=400"},
  {id:223, name:"FC Pista Cake", weight:"500 gm", price:625, category:"Exotic", image:"https://images.unsplash.com/photo-1614539655760-b6c2d76587c4?w=400"},
  {id:224, name:"FC Pista Cake", weight:"1 kg", price:1250, category:"Exotic", image:"https://images.unsplash.com/photo-1614539655760-b6c2d76587c4?w=400"},
  {id:225, name:"FC Rasamalai Cake", weight:"500 gm", price:625, category:"Exotic", image:"https://images.unsplash.com/photo-1632782733973-585a97576a0d?w=400"},
  {id:226, name:"FC Rasamalai Cake", weight:"1 kg", price:1250, category:"Exotic", image:"https://images.unsplash.com/photo-1632782733973-585a97576a0d?w=400"},
  {id:227, name:"FC Ferrero Rocher Cake", weight:"500 gm", price:625, category:"Exotic", image:"https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400"},
  {id:228, name:"FC Ferrero Rocher Cake", weight:"1 kg", price:1250, category:"Exotic", image:"https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400"},
  {id:229, name:"FC KitKat Cake", weight:"500 gm", price:625, category:"Exotic", image:"https://images.unsplash.com/photo-1588195538326-c5b1e9f80a1b?w=400"},
  {id:230, name:"FC KitKat Cake", weight:"1 kg", price:1250, category:"Exotic", image:"https://images.unsplash.com/photo-1588195538326-c5b1e9f80a1b?w=400"},
  {id:231, name:"FC Fondant Cake", weight:"500 gm", price:650, category:"Exotic", image:"https://images.unsplash.com/photo-1562440499-64c9a111f713?w=400"},
  {id:232, name:"FC Fondant Cake", weight:"1 kg", price:1300, category:"Exotic", image:"https://images.unsplash.com/photo-1562440499-64c9a111f713?w=400"},
  {id:233, name:"FC Red Velvet Fondant", weight:"1 kg", price:1500, category:"Exotic", image:"https://images.unsplash.com/photo-1616031036640-5b1219662e0e?w=400"},
  {id:234, name:"FC Rainbow Fondant", weight:"1 kg", price:1500, category:"Exotic", image:"https://images.unsplash.com/photo-1535254973040-607b474cb50d?w=400"},

  // --- BUTTER CREAM ---
  {id:301, name:"BC Strawberry Cake", weight:"500 gm", price:275, category:"Butter Cream", image:"https://images.unsplash.com/photo-1611293388250-580b08c4a145?w=400"},
  {id:302, name:"BC Strawberry Cake", weight:"1 kg", price:550, category:"Butter Cream", image:"https://images.unsplash.com/photo-1611293388250-580b08c4a145?w=400"},
  {id:303, name:"BC Vanilla Cake", weight:"500 gm", price:275, category:"Butter Cream", image:"https://images.unsplash.com/photo-1571115177098-24ec42ed204d?w=400"},
  {id:304, name:"BC Vanilla Cake", weight:"1 kg", price:550, category:"Butter Cream", image:"https://images.unsplash.com/photo-1571115177098-24ec42ed204d?w=400"},
  {id:305, name:"BC Pineapple Cake", weight:"500 gm", price:275, category:"Butter Cream", image:"https://images.unsplash.com/photo-1535141192574-5d4897c12636?w=400"},
  {id:306, name:"BC Pineapple Cake", weight:"1 kg", price:550, category:"Butter Cream", image:"https://images.unsplash.com/photo-1535141192574-5d4897c12636?w=400"},
  {id:307, name:"BC Mango Cake", weight:"500 gm", price:275, category:"Butter Cream", image:"https://images.unsplash.com/photo-1627834377411-8da5f4f09de8?w=400"},
  {id:308, name:"BC Mango Cake", weight:"1 kg", price:550, category:"Butter Cream", image:"https://images.unsplash.com/photo-1627834377411-8da5f4f09de8?w=400"},
  {id:309, name:"BC Orange Cake", weight:"500 gm", price:275, category:"Butter Cream", image:"https://images.unsplash.com/photo-1558301211-0d8c8ddee6ec?w=400"},
  {id:310, name:"BC Orange Cake", weight:"1 kg", price:550, category:"Butter Cream", image:"https://images.unsplash.com/photo-1558301211-0d8c8ddee6ec?w=400"},
  {id:311, name:"BC Choco Vanilla", weight:"500 gm", price:300, category:"Butter Cream", image:"https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400"},
  {id:312, name:"BC Choco Vanilla", weight:"1 kg", price:600, category:"Butter Cream", image:"https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400"},
  {id:313, name:"BC Chocolate Cake", weight:"500 gm", price:300, category:"Butter Cream", image:"https://images.unsplash.com/photo-1606313564200-e75d5e30476d?w=400"},
  {id:314, name:"BC Chocolate Cake", weight:"1 kg", price:600, category:"Butter Cream", image:"https://images.unsplash.com/photo-1606313564200-e75d5e30476d?w=400"},
  {id:315, name:"BC Butterscotch", weight:"500 gm", price:300, category:"Butter Cream", image:"https://images.unsplash.com/photo-1542826438-bd32f43d626f?w=400"},
  {id:316, name:"BC Butterscotch", weight:"1 kg", price:600, category:"Butter Cream", image:"https://images.unsplash.com/photo-1542826438-bd32f43d626f?w=400"},
  {id:317, name:"BC White Forest", weight:"500 gm", price:300, category:"Butter Cream", image:"https://images.unsplash.com/photo-1516054575922-f0b8eead1aab?w=400"},
  {id:318, name:"BC White Forest", weight:"1 kg", price:600, category:"Butter Cream", image:"https://images.unsplash.com/photo-1516054575922-f0b8eead1aab?w=400"},

  // --- SPECIAL ---
  {id:401, name:"FC Berry's Delight", weight:"500 gm", price:450, category:"Special", image:"https://images.unsplash.com/photo-1626803775151-61d756612f97?w=400"},
  {id:402, name:"FC Berry's Delight", weight:"1 kg", price:900, category:"Special", image:"https://images.unsplash.com/photo-1626803775151-61d756612f97?w=400"},
  {id:403, name:"FC Irish Coffee Cake", weight:"500 gm", price:462, category:"Special", image:"https://images.unsplash.com/photo-1535141192574-5d4897c12636?w=400"},
  {id:404, name:"FC Irish Coffee Cake", weight:"1 kg", price:925, category:"Special", image:"https://images.unsplash.com/photo-1535141192574-5d4897c12636?w=400"},
  {id:405, name:"FC Blueberry Cake", weight:"500 gm", price:462, category:"Special", image:"https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?w=400"},
  {id:406, name:"FC Blueberry Cake", weight:"1 kg", price:925, category:"Special", image:"https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?w=400"},
  {id:407, name:"FC Choco Fudge Cake", weight:"500 gm", price:487, category:"Special", image:"https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400"},
  {id:408, name:"FC Choco Fudge Cake", weight:"1 kg", price:975, category:"Special", image:"https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400"},

  // --- COOKIES ---
  {id:501, name:"Butter Cookies", weight:"100 g", price:60, category:"Cookies", image:"https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=400"},
  {id:502, name:"Chocolate Cookies", weight:"100 g", price:70, category:"Cookies", image:"https://images.unsplash.com/photo-1499636138143-bd649043ea80?w=400"},
  {id:503, name:"Almond Cookies", weight:"100 g", price:100, category:"Cookies", image:"https://images.unsplash.com/photo-1505118380757-91f5f5632de0?w=400"},
  {id:504, name:"Cashew Cookies", weight:"100 g", price:90, category:"Cookies", image:"https://images.unsplash.com/photo-1557089706-e8d976077717?w=400"},
  {id:505, name:"Oats Cookies", weight:"100 g", price:80, category:"Cookies", image:"https://images.unsplash.com/photo-1621236378699-8597faf6a176?w=400"},
  {id:506, name:"Wheat Cookies", weight:"100 g", price:70, category:"Cookies", image:"https://images.unsplash.com/photo-1598808503746-f34c53b9323e?w=400"},
  {id:507, name:"Coconut Cookies", weight:"100 g", price:75, category:"Cookies", image:"https://images.unsplash.com/photo-1623945934661-8422731c3b12?w=400"},
  {id:508, name:"Honey Cookies", weight:"100 g", price:80, category:"Cookies", image:"https://images.unsplash.com/photo-1590080875515-8a3a8dc5735e?w=400"},
  {id:509, name:"Multigrain Cookies", weight:"100 g", price:85, category:"Cookies", image:"https://images.unsplash.com/photo-1618386348332-9cb77353f86e?w=400"},
  {id:510, name:"Ragi Cookies", weight:"100 g", price:75, category:"Cookies", image:"https://images.unsplash.com/photo-1557310717-d6bea9f36682?w=400"},
  {id:511, name:"Chocolate Chip Cookies", weight:"100 g", price:90, category:"Cookies", image:"https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=400"},
  {id:512, name:"Digestive Cookies", weight:"100 g", price:85, category:"Cookies", image:"https://images.unsplash.com/photo-1602663491496-73f07481dbea?w=400"},
  {id:513, name:"Dry Fruit Cookies", weight:"100 g", price:120, category:"Cookies", image:"https://images.unsplash.com/photo-1557089706-e8d976077717?w=400"},
  {id:514, name:"Peanut Cookies", weight:"100 g", price:70, category:"Cookies", image:"https://images.unsplash.com/photo-1623945934661-8422731c3b12?w=400"},
  {id:515, name:"Premium Butter Cookies", weight:"200 g", price:150, category:"Cookies", image:"https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=400"},

  // --- BAKERY ---
  {id:601, name:"Butter Croissant", weight:"1 pc", price:60, category:"Bakery", image:"https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400"},
  {id:602, name:"Chocolate Croissant", weight:"1 pc", price:70, category:"Bakery", image:"https://images.unsplash.com/photo-1509365465985-25d11c17e812?w=400"},
  {id:603, name:"Cheese Croissant", weight:"1 pc", price:75, category:"Bakery", image:"https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400"},
  {id:604, name:"Almond Croissant", weight:"1 pc", price:90, category:"Bakery", image:"https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400"},
  {id:605, name:"Honey Butter Croissant", weight:"1 pc", price:70, category:"Bakery", image:"https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400"},
  {id:606, name:"Strawberry Croissant", weight:"1 pc", price:80, category:"Bakery", image:"https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400"},
  {id:607, name:"Blueberry Croissant", weight:"1 pc", price:80, category:"Bakery", image:"https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400"},
  {id:608, name:"Nutella Croissant", weight:"1 pc", price:120, category:"Bakery", image:"https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400"},
  {id:609, name:"Garlic Butter Croissant", weight:"1 pc", price:70, category:"Bakery", image:"https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400"},
  {id:610, name:"Cheese Corn Croissant", weight:"1 pc", price:80, category:"Bakery", image:"https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400"},
  {id:611, name:"Choco Almond Croissant", weight:"1 pc", price:100, category:"Bakery", image:"https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400"},
  {id:612, name:"Mini Croissant Pack", weight:"6 pcs", price:180, category:"Bakery", image:"https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400"},
  {id:613, name:"Premium Croissant Combo", weight:"8 pcs", price:300, category:"Bakery", image:"https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400"},
  {id:614, name:"Vanilla Muffin", weight:"1 pc", price:50, category:"Bakery", image:"https://images.unsplash.com/photo-1607958996333-41aef7caefaa?w=400"},
  {id:615, name:"Choco Chip Muffin", weight:"1 pc", price:60, category:"Bakery", image:"https://images.unsplash.com/photo-1607958996333-41aef7caefaa?w=400"},

  // --- PUFF ---
  {id:701, name:"Veg Puff", weight:"1 pc", price:30, category:"Puff", image:"https://images.unsplash.com/photo-1626071476964-b3e2303c733c?w=400"},
  {id:702, name:"Paneer Puff", weight:"1 pc", price:40, category:"Puff", image:"https://images.unsplash.com/photo-1626071476964-b3e2303c733c?w=400"},
  {id:703, name:"Chicken Puff", weight:"1 pc", price:50, category:"Puff", image:"https://images.unsplash.com/photo-1626071476964-b3e2303c733c?w=400"},

  // --- SANDWICH ---
  {id:704, name:"Veg Grilled Sandwich", weight:"1 plate", price:70, category:"Sandwich", image:"https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=400"},
  {id:705, name:"Paneer Tikka Sandwich", weight:"1 plate", price:90, category:"Sandwich", image:"https://images.unsplash.com/photo-1550547660-d9450f859349?w=400"},

  // --- BUN ---
  {id:706, name:"Cheese Corn Bun", weight:"1 pc", price:40, category:"Bun", image:"https://images.unsplash.com/photo-1589367920969-ab8e050bbb04?w=400"},

  // --- CAKE (Dry/Tea) ---
  {id:707, name:"Walnut Brownie", weight:"1 pc", price:90, category:"Cake", image:"https://images.unsplash.com/photo-1614707267537-b85aaf00c4b7?w=400"},
  {id:708, name:"Choco Lava Cake", weight:"1 pc", price:120, category:"Cake", image:"https://images.unsplash.com/photo-1624353365286-3f8d62daad51?w=400"},
  {id:709, name:"Banana Tea Cake (Sm)", weight:"1 loaf", price:300, category:"Cake", image:"https://images.unsplash.com/photo-1534353473418-4cfa6c56fd38?w=400"},
  {id:710, name:"Banana Tea Cake (Lg)", weight:"1 loaf", price:500, category:"Cake", image:"https://images.unsplash.com/photo-1534353473418-4cfa6c56fd38?w=400"}
];

let products = [];

function getProductImage(category) {
    if(category === "Fresh Cream") return "https://images.unsplash.com/photo-1571115177098-24ec42ed204d?w=400";
    if(category === "Exotic") return "https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?w=400";
    if(category === "Butter Cream") return "https://images.unsplash.com/photo-1627834377411-8da5f4f09de8?w=400";
    if(category === "Special") return "https://images.unsplash.com/photo-1535141192574-5d4897c12636?w=400";
    if(category === "Cookies") return "https://images.unsplash.com/photo-1499636138143-bd649043ea80?w=400";
    if(category === "Bakery") return "https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400";
    if(category === "Snacks") return "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=400";
    if(category === "Puff") return "https://images.unsplash.com/photo-1626071476964-b3e2303c733c?w=400";
    if(category === "Sandwich") return "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=400";
    if(category === "Bun") return "https://images.unsplash.com/photo-1589367920969-ab8e050bbb04?w=400";
    if(category === "Cake") return "https://images.unsplash.com/photo-1614707267537-b85aaf00c4b7?w=400";
    return "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400";
}

function readImageFile(fileInput, callback){
  const file = fileInput.files[0];
  if(!file){
    callback("");
    return;
  }

  const reader = new FileReader();
  reader.onload = function(e){
    callback(e.target.result);
  };
  reader.readAsDataURL(file);
}
/* ================= BACKUP & SYNC RESTORE ================= */
function backupData() {

    const backup = {
        bookings: JSON.parse(localStorage.getItem("tcp_bookings_v1") || "[]"),
        sales: JSON.parse(localStorage.getItem("tcp_sales_history_v1") || "[]")
    };

    const blob = new Blob(
        [JSON.stringify(backup)],
        { type: "application/json" }
    );

    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "CakePoint_Backup.json";
    a.click();
}
 
/* ================= BACKUP & SYNC RESTORE ================= */
async function restoreData(event) {

    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = async function(e) {

        const backup = JSON.parse(e.target.result);

        const currentBookings =
            JSON.parse(localStorage.getItem("tcp_bookings_v1") || "[]");

        const currentSales =
            JSON.parse(localStorage.getItem("tcp_sales_history_v1") || "[]");

        const backupBookings = backup.bookings || [];
        const backupSales = backup.sales || [];

        // MERGE BOOKINGS (Old Backup FIRST, Current SECOND)
        const bookingMap = new Map();

        // 1. Put old backup data in first
        backupBookings.forEach(b => bookingMap.set(b.orderId, b));
        
        // 2. Put current data in second (keeps current data at the top!)
        currentBookings.forEach(b => bookingMap.set(b.orderId, b));

        const mergedBookings = Array.from(bookingMap.values());

        // MERGE SALES (Old Backup FIRST, Current SECOND)
        const salesMap = new Map();

        // 1. Put old backup data in first
        backupSales.forEach(s => salesMap.set(s.receiptNo, s));
        
        // 2. Put current data in second (keeps current data at the top!)
        currentSales.forEach(s => salesMap.set(s.receiptNo, s));

        const mergedSales = Array.from(salesMap.values());

        // SAVE MERGED DATA
        localStorage.setItem(
            "tcp_bookings_v1",
            JSON.stringify(mergedBookings)
        );

        localStorage.setItem(
            "tcp_sales_history_v1",
            JSON.stringify(mergedSales)
        );

        // Sync Excel
        try {
            await fetch("http://127.0.0.1:8000/restore-bills", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({ bills: mergedSales })
            });
        } catch(err) {
            console.warn("Excel sync failed during restore. Is the Python server running?", err);
        }

        alert("Restore merged successfully!");

        location.reload();

    };

    reader.readAsText(file);
}

function allowOnlyNumbers(input) {
  input.addEventListener("input", () => {
    input.value = input.value.replace(/\D/g, "").slice(0, 10);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const billPhone = document.getElementById("customerPhone");
  if (billPhone) allowOnlyNumbers(billPhone);
});
function getSavedCustomers() {
  const sales = JSON.parse(localStorage.getItem("tcp_sales_history_v1") || "[]");
  const map = new Map();

  sales.forEach(s => {
    const phone = (s.customerPhone || "").trim();
    const name = (s.customerName || "").trim();
    if (phone.length === 10) map.set(phone, name);
  });

  return Array.from(map, ([phone, name]) => ({ phone, name }));
}

function populateCustomerDatalists() {
  const customers = getSavedCustomers();
  const nameList = document.getElementById("customerNameList");
  const phoneList = document.getElementById("customerPhoneList");

  if (!nameList || !phoneList) return;

  nameList.innerHTML = customers.map(c => `<option value="${c.name}">`).join("");
  phoneList.innerHTML = customers.map(c => `<option value="${c.phone}">`).join("");
}
document.addEventListener("DOMContentLoaded", () => {
  populateCustomerDatalists();

  const nameInput = document.getElementById("customerName");
  const phoneInput = document.getElementById("customerPhone");

  nameInput.addEventListener("change", () => {
    const customers = getSavedCustomers();
    const match = customers.find(c => c.name === nameInput.value);
    if (match) phoneInput.value = match.phone;
  });

  phoneInput.addEventListener("input", () => {
    const customers = getSavedCustomers();
    const match = customers.find(c => c.phone === phoneInput.value);
    if (match) nameInput.value = match.name;
  });
});

function renderCategoryFilters() {
    const container = document.getElementById("categoryFilters");
    if (!container) return;

    const uniqueCats = [...new Set(products.map(p => p.category))];
    const categories = ["All", ...uniqueCats];

    container.innerHTML = categories.map(cat => 
        `<button class="btn ghost-btn tiny-btn ${cat === 'All' ? 'active' : ''}" data-filter="${cat}">${cat}</button>`
    ).join('');
    
    const datalist = document.getElementById("categoryList");
    if(datalist) {
        const options = categories.filter(c => c !== "All");
        datalist.innerHTML = options.map(cat => `<option value="${cat}">`).join('');
    }
}

function loadProductsFromStorage() {
  const stored = localStorage.getItem(PRODUCTS_KEY);
  if (stored) { 
      try { products = JSON.parse(stored); } catch (e) { products = defaultProducts; }
      if (!Array.isArray(products) || products.length === 0) products = defaultProducts;
  } else {
      products = defaultProducts.map(p => ({ ...p, image: p.image || getProductImage(p.category) }));
      saveProductsToStorage();
  }
  renderCategoryFilters(); 
}
function saveProductsToStorage() 
{
 localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products)); 
renderCategoryFilters();
 }

function getTodayDateString() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function saveSale(saleData) {
  const sales = JSON.parse(localStorage.getItem(SALES_KEY) || "[]");
  sales.push(saleData);
  localStorage.setItem(SALES_KEY, JSON.stringify(sales));
}
function getSalesData() { return JSON.parse(localStorage.getItem(SALES_KEY) || "[]"); }

/* ================= TRIPLE SYNC DELETE LOGIC ================= */

function deleteSale(receiptNo) {
  // 1. Sync: Remove from Bill History (Sales History & Reports)
  const sales = getSalesData();
  const updatedSales = sales.filter((s) => s.receiptNo !== receiptNo);
  localStorage.setItem(SALES_KEY, JSON.stringify(updatedSales));

  // 2. Sync: Remove from Passed Orders (Bookings)
  const storedBookings = localStorage.getItem(BOOKING_KEY_REF);
  if (storedBookings) {
      try {
          const bookings = JSON.parse(storedBookings);
          // Filter out the matching ID from passed orders
          const updatedBookings = bookings.filter(b => b.orderId !== receiptNo && b.receiptNo !== receiptNo);
          
          localStorage.setItem(BOOKING_KEY_REF, JSON.stringify(updatedBookings));
          
          // Refresh booking UI if the function exists
          if(typeof renderOrdersList === 'function') {
              renderOrdersList('active');
              renderOrdersList('passed');
          }
      } catch(e) { console.error("Error syncing delete:", e); }
  }

  // 3. Sync: Remove from Excel Backend
  deleteFromExcelBackend(receiptNo);
  
  // *** AUDIO: DELETE SOUND ***
  playSound('delete');
  console.log(`Sync Delete: Removed ${receiptNo} from History, Bookings, and Excel.`);
}


function findSale(receiptNo) { return getSalesData().find((s) => s.receiptNo === receiptNo); }
function escapeHtml(str) { return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[m])); }

function printReceipt(title, bodyHtml, format = '58mm') {
  const frame = document.getElementById("printFrame");
  const doc = frame.contentWindow.document;
  
  let styles = "";
  
  if (format === 'full') {
      styles = `
          @page { margin: 15mm; }
          body { font-family: Arial, sans-serif; padding: 20px; color: #111; margin: 0; }
          .page-border { position: fixed; left: 0; top: 0; width: 100%; height: 100%; border: 2px solid #000; pointer-events: none; box-sizing: border-box; }
          .print-center { text-align: center; }
          .print-logo { width: 120px; height: auto; display: block; margin: 0 auto 10px; }
          .header-info { font-size: 12px; color: #444; margin-bottom: 15px; line-height: 1.5; }
          .company-name { font-size: 1.3em; font-weight: 800; display:block; margin-bottom: 4px; }
          table { width: 100%; border-collapse: collapse; margin-top: 15px; }
          th, td { border: 1px solid #333; padding: 8px; text-align: left; font-size: 12px; }
          th { background: #f0f0f0; font-weight: bold; }
          .summary-stats { display: flex; gap: 15px; margin-bottom: 20px; justify-content: center; flex-wrap: wrap; }
          .stat-box { border: 1px solid #999; padding: 12px; text-align: center; min-width: 100px; border-radius: 4px; flex: 1; }
          .stat-box span { display: block; font-size: 0.8rem; color: #555; margin-bottom: 5px; }
          .stat-box strong { display: block; font-size: 1.1rem; color: #000; }
          .bill-table { width: 100%; border-collapse: collapse; text-align: left; margin-top:0; } 
          .bill-table td { border:none; padding:4px 0; }
      `;
  } else {
      const widthVal = format === '80mm' ? '78mm' : '58mm';
      const fontSize = format === '80mm' ? '14px' : '12px';
      
      styles = `
          @page { margin: 0; }
          body { 
              font-family: 'Courier New', monospace; 
              color: #000; 
              width: ${widthVal}; 
              margin: 0 auto; 
              padding: 4mm 2mm; 
              font-size: ${fontSize}; 
              text-align: center; 
              border: 1px solid #000; 
          }
          .print-center { text-align: center; display: flex; flex-direction: column; align-items: center; }
          .print-logo { width: 40mm; height: auto; display: block; margin: 0 auto 4px; }
          .header-info { font-size: 0.9em; line-height: 1.35; margin-bottom: 8px; font-weight: 500; }
          .company-name { font-size: 1.2em; font-weight: 800; margin-bottom: 2px; display: block; }
          .bill-table { width: 100%; border-collapse: collapse; text-align: left; font-size: 0.95em; }
          .bill-table th { border-bottom: 1px dashed #000; padding: 2px 0; }
          .bill-table td { padding: 3px 0; }
      `;
  }

  doc.open();
  doc.write(`<html><head><title>${escapeHtml(title)}</title><style>html{box-sizing:border-box} ${styles}</style></head><body>${format === 'full' ? '<div class="page-border"></div>' : ''}<div class="print-center"><img src="logo.jpg" class="print-logo" /><div class="header-info"><span class="company-name">THE CAKE POINT</span>Anna Nagar, Chennai - 600040<br>Ph: 9884099748<br>Instagram: @thecakepoint_india</div></div>${format === 'full' ? '<hr style="border-top:1px solid #000; margin-bottom:20px;">' : ''}${bodyHtml}</body></html>`);
  doc.close();
  setTimeout(() => { frame.contentWindow.focus(); frame.contentWindow.print(); }, 500);
}

function buildBillHtml(sale) {
  const itemsRows = sale.items.map(it => 
    `<tr>
       <td style="padding:8px; border-right:1px solid #333;">${it.name} <span style="font-size:0.9em; color:#666;">${it.weight ? '('+it.weight+')' : ''}</span></td>
       <td style="padding:8px; text-align:center; border-right:1px solid #333;">${it.qty}</td>
       <td style="padding:8px; text-align:right; border-right:1px solid #333;">${Number(it.price).toFixed(2)}</td>
       <td style="padding:8px; text-align:right;">${Number(it.amount).toFixed(2)}</td>
     </tr>`
  ).join("");

  const total = Number(sale.total) || 0;
  const discount = Number(sale.discount) || 0;
  const subtotal = Number(sale.subtotal) || (total + discount);
  const paid = (sale.received !== undefined && sale.received !== null) ? Number(sale.received) : total;
  const balance = (sale.balance !== undefined && sale.balance !== null) ? Number(sale.balance) : 0;
  
  let discountLabel = "Discount";
  if (sale.discountType === "percent" && sale.discountValue > 0) {
      discountLabel = `Discount (${sale.discountValue}%)`;
  } else if (sale.discountType === "flat") {
      discountLabel = "Discount (Flat)";
  }
  
  // --- VISUAL LOYALTY BAR LOGIC ---
  let loyaltyPointsDisplay = sale.loyaltyPoints;

  // Recalculate if missing from the saved record
  if (!loyaltyPointsDisplay && sale.customerPhone) {
      const count = getCustomerOrderCount(sale.customerPhone);
      loyaltyPointsDisplay = getLoyaltyProgressBar(count);
  }

  let loyaltySection = "";
  if (loyaltyPointsDisplay) {
      // Extract the number from the string (e.g., "[███░░░░░░░] 3 / 10")
      const countMatch = loyaltyPointsDisplay.match(/(\d+)\s*\/\s*10/);
      const currentCount = countMatch ? parseInt(countMatch[1]) : 0;
      const remaining = 10 - currentCount;
      
      const loyaltyMsg = currentCount === 10 
          ? "🎉 Congratulations! You got 10% Loyalty Discount" 
          : `Complete ${remaining} more orders to get 10% discount`;

      loyaltySection = `
        <div style="margin-top:20px; border-top:1px dashed #000; padding:10px 0; text-align:center; font-family: 'Courier New', monospace;">
            <div style="font-weight:bold; font-size:14px;">Loyalty: ${loyaltyPointsDisplay}</div>
            <div style="font-size:12px; margin-top:4px;">${loyaltyMsg}</div>
        </div>`;
  }

  return `
    <table class="bill-table" style="margin-top:0; width:100%; font-size:14px;">
      <tr>
         <td style="padding:5px;"><b>Date:</b> ${sale.date}</td>
         <td style="padding:5px; text-align:right;"><b>Time:</b> ${sale.time}</td>
      </tr>
      <tr>
         <td style="padding:5px;"><b>Bill No:</b> ${sale.receiptNo}</td>
         <td style="padding:5px; text-align:right;"><b>Customer:</b> ${sale.customerName}</td>
      </tr>
    </table>

    <table style="width:100%; border-collapse:collapse; margin-top:20px; border:1px solid #333;">
       <thead>
          <tr style="background:#f0f0f0; border-bottom:1px solid #333;">
             <th style="padding:8px; text-align:left; border-right:1px solid #333;">Item</th>
             <th style="padding:8px; text-align:center; border-right:1px solid #333; width:60px;">Qty</th>
             <th style="padding:8px; text-align:right; border-right:1px solid #333; width:100px;">Price</th>
             <th style="padding:8px; text-align:right; width:100px;">Total</th>
          </tr>
       </thead>
       <tbody>
          ${itemsRows}
       </tbody>
    </table>

    <div style="margin-top:20px; display:flex; justify-content:flex-end;">
       <table style="width:300px; border-collapse:collapse; font-size:14px;">
          ${discount > 0 ? `<tr><td style="padding:5px; text-align:right;">Subtotal:</td><td style="padding:5px; text-align:right;">₹${subtotal.toFixed(2)}</td></tr>
          <tr><td style="padding:5px; text-align:right;">${discountLabel}:</td><td style="padding:5px; text-align:right; color:red;">-₹${discount.toFixed(2)}</td></tr>` : ''}
          
          <tr style="border-top:2px solid #333; font-size:16px;">
             <td style="padding:8px 5px; text-align:right;"><b>Total Amount:</b></td>
             <td style="padding:8px 5px; text-align:right;"><b>₹${total.toFixed(2)}</b></td>
          </tr>
          
          <tr><td style="padding:5px; text-align:right;">Payment Mode:</td><td style="padding:5px; text-align:right;">${sale.paymentMode}</td></tr>
          <tr><td style="padding:5px; text-align:right;">Paid Amount:</td><td style="padding:5px; text-align:right;">₹${paid.toFixed(2)}</td></tr>
          <tr><td style="padding:5px; text-align:right;">Balance Amount:</td><td style="padding:5px; text-align:right;">₹${balance.toFixed(2)}</td></tr>
       </table>
    </div>

    ${loyaltySection}
    
    <div style="margin-top:20px; text-align:center; font-weight:bold; font-size:14px;">
         COME BACK TO VISIT AGAIN<br>
         <span style="font-size:12px; font-weight:normal;">Thank you for choosing The Cake Point!</span>
    </div>
  `;
}
function buildBillTextFromSale(sale) {
    const isDuePayment = sale.receiptNo.startsWith("PAY-");
    
    // --- 1. CORE CALCULATIONS ---
    const total = Number(sale.total) || 0;
    const received = (sale.received !== undefined && sale.received !== null) ? Number(sale.received) : total; 
    const balance = Number(sale.balance) || 0;
    const discount = Number(sale.discount) || 0;
    const subtotal = Number(sale.subtotal) || (total + discount);
    
    // Format Date to DD / MM / YYYY
    let dateStr = sale.date;
    try {
        const parts = sale.date.split('-'); 
        if (parts.length === 3) {
            dateStr = `${parts[2]} / ${parts[1]} / ${parts[0]}`;
        }
    } catch(e) {}

    // --- 2. DYNAMIC LOYALTY LOGIC ---
    let loyaltyPointsDisplay = sale.loyaltyPoints;
    if (!loyaltyPointsDisplay && sale.customerPhone) {
        const count = typeof getCustomerOrderCount === 'function' ? getCustomerOrderCount(sale.customerPhone) : 0;
        if(typeof getLoyaltyProgressBar === 'function') loyaltyPointsDisplay = getLoyaltyProgressBar(count);
    }

    let loyaltyLine = "";
    if (loyaltyPointsDisplay || sale.customerPhone) {
        const countMatch = String(loyaltyPointsDisplay).match(/(\d+)\s*\/\s*10/);
        let currentCount = countMatch ? parseInt(countMatch[1]) : 0;
        
        // If older record lacks the format, calculate directly
        if (currentCount === 0 && sale.customerPhone) {
             const count = typeof getCustomerOrderCount === 'function' ? getCustomerOrderCount(sale.customerPhone) : 1;
             currentCount = count % 10;
             if(currentCount === 0 && count > 0) currentCount = 10;
        }
        
        const remaining = 10 - currentCount;
        const filled = "█".repeat(currentCount);
        const empty = "░".repeat(remaining);
        const progressBar = `[${filled}${empty}]`;
        
        const loyaltyMsg = currentCount === 10 
            ? "🎉 Congratulations! You got 10% Loyalty Discount" 
            : `Complete ${remaining} more orders to get 10% discount`;
            
        // Matches the beautiful layout format exactly
        loyaltyLine = `*LOYALTY:* ${currentCount} / 10\n${loyaltyMsg}\nProgress: ${progressBar} ${currentCount} / 10\n\n`;
    }

    // --- 3. GENERATE HEADER CONTENT ---
    let header = `*THE CAKE POINT*\n` +
                 `*Address:* Anna Nagar, Chennai - 600040\n` +
                 `*Phone:* 98840 99748\n` +
                 `*Instagram:* @thecakepoint_india\n` +
                 `*Website:* https://www.thecakepoint.co.in\n\n`;
    
    if (loyaltyLine) header += loyaltyLine;
    
    if (isDuePayment) {
        // ==========================================
        //         DUE PAYMENT FORMAT
        // ==========================================
        const orderIdMatch = sale.items[0] && sale.items[0].name.match(/\[(.*?)\]/);
        const refOrderId = orderIdMatch ? orderIdMatch[1].trim() : "N/A";
        
        const bookings = JSON.parse(localStorage.getItem("tcp_bookings_v1") || "[]");
        const originalBooking = bookings.find(b => b.orderId === refOrderId);
        
        const currentBalance = originalBooking ? Number(originalBooking.financials.balance) : 0;
        const prevDue = currentBalance + total;
        const totalOrderValue = originalBooking ? Number(originalBooking.financials.total) : total;
        const prevPaid = totalOrderValue - prevDue;

        const itemsDetails = (originalBooking ? originalBooking.items : sale.items).map((item, index) => {
            const basePrice = parseFloat(item.price) || 0;
            const safeTotal = parseFloat(item.total) || parseFloat(item.amount) || (basePrice * item.qty);
            const extraTotal = item.extraCharges ? item.extraCharges.reduce((sum, ex) => sum + parseFloat(ex.rate || ex.amt), 0) : 0;
            
            let text = `*Product ${index + 1}*\n*Product:* ${item.name}\n*Weight:* ${item.weight || "-"}\n*Quantity:* ${item.qty}\n*Base Price:* ₹${basePrice.toFixed(2)}`;
            
            if (item.message) text += `\n*Message on Cake:* "${item.message}"`;
            if (extraTotal > 0) text += `\n*Extra Charges:* ₹${extraTotal.toFixed(2)}`;
            text += `\n*Product Total:* ₹${safeTotal.toFixed(2)}`;
            
            return text;
        }).join('\n\n');

        let modeStr = (sale.paymentMode || "").replace("Due Clear", "").replace("(", "").replace(")", "").trim();
        let cashDetailsText = "";
        if (modeStr.toLowerCase().includes("cash")) {
            cashDetailsText = `\nCash Received: ₹${received.toFixed(2)}\nBalance Returned: ₹${balance.toFixed(2)}`;
        }

        return `*THE CAKE POINT*\n*Address:* Anna Nagar, Chennai - 600040\n*Phone:* 98840 99748\n*Instagram:* @thecakepoint_india\n*Website:* https://www.thecakepoint.co.in\n\n━━━━━━━━━━━━━━━━━━━━━━━\n*DUE PAYMENT RECEIPT*\n*Ref Order: ${refOrderId}*\n━━━━━━━━━━━━━━━━━━━━━━━\n\n*Date:* ${dateStr}\n\n*CUSTOMER DETAILS*\nCustomer Name: ${sale.customerName || "Walk-in"}\n\n*ORDER DETAILS*\n${itemsDetails}\n\n*PAYMENT DETAILS*\nAmount Paid Now: ₹${total.toFixed(2)}\nMode: ${modeStr}${cashDetailsText}\n\n*DUE SUMMARY*\nPreviously Paid: ₹${prevPaid.toFixed(2)}\nPrevious Due: ₹${prevDue.toFixed(2)}\nStatus: *${currentBalance <= 0 ? "FULLY PAID" : "PARTIALLY PAID"}*\n\nThank you for choosing The Cake Point.\nPlease visit us again.`;
    
    } else {
        // ==========================================
        //         STANDARD INVOICE FORMAT
        // ==========================================
        const bookings = JSON.parse(localStorage.getItem("tcp_bookings_v1") || "[]");
        const originalOrder = bookings.find(b => b.orderId === sale.receiptNo);
        const itemsSource = originalOrder ? originalOrder.items : sale.items;

        let itemsList = itemsSource.map((item, index) => {
            const basePrice = parseFloat(item.price) || 0;
            const safeTotal = parseFloat(item.amount) || parseFloat(item.total) || (basePrice * item.qty);
            const extraTotal = item.extraCharges ? item.extraCharges.reduce((sum, ex) => sum + parseFloat(ex.rate || ex.amt), 0) : 0;
            
            let text = `*Product ${index + 1}*\n*Product:* ${item.name}\n*Weight:* ${item.weight || "-"}\n*Quantity:* ${item.qty}\n*Base Price:* ₹${basePrice.toFixed(2)}`;
            
            if (item.message) text += `\n*Message on Cake:* "${item.message}"`;
            if (extraTotal > 0) text += `\n*Extra Charges:* ₹${extraTotal.toFixed(2)}`;
            
            // Fallback for older data that didn't store extras perfectly
            if (!originalOrder && sale.extraChargesList && sale.extraChargesList.length > 0 && index === 0 && extraTotal === 0) {
                 let oldExtTotal = sale.extraChargesList.reduce((sum, ex) => sum + parseFloat(ex.amt || ex.rate), 0);
                 if (oldExtTotal > 0) text += `\n*Extra Charges:* ₹${oldExtTotal.toFixed(2)}`;
            }
            if (!originalOrder && sale.cakeText && index === 0 && !item.message) {
                 text += `\n*Message on Cake:* "${sale.cakeText}"`;
            }

            text += `\n*Product Total:* ₹${safeTotal.toFixed(2)}`;
            return text;
        }).join('\n\n');

        let paymentSummary = `Sub Total: ₹${subtotal.toFixed(2)}`;
        if(discount > 0) {
            let discLabel = sale.discountType === 'percent' ? `Discount (${sale.discountValue}%)` : `Discount (Flat)`;
            paymentSummary += `\n${discLabel}: -₹${discount.toFixed(2)}`;
        }
        paymentSummary += `\nPaid Amount: ₹${received.toFixed(2)}\nBalance Amount: ₹${balance.toFixed(2)}\nPayment Mode: ${sale.paymentMode || 'Cash'}`;

        return `${header}━━━━━━━━━━━━━━━━━━━━━━━\n*INVOICE*\n*Bill No: ${sale.receiptNo}*\n━━━━━━━━━━━━━━━━━━━━━━━\n\n*Date:* ${dateStr}\n\n*CUSTOMER DETAILS*\nCustomer Name: ${sale.customerName || "Walk-in"}\n\n*ORDER DETAILS*\n${itemsList}\n\n*PAYMENT SUMMARY*\n${paymentSummary}\n\n*Note*\n• Order once confirmed cannot be cancelled\n\nThank you for choosing The Cake Point.\nPlease visit us again.`;
    }
}
function initTheme() {
    const themeBtn = document.getElementById("themeToggleBtn");
    const body = document.body;
    
    const currentTheme = localStorage.getItem("tcp_theme");
    if (currentTheme === "dark") {
        body.classList.add("dark-mode");
        if(themeBtn) themeBtn.textContent = "☀️";
    }

    if (themeBtn) {
        themeBtn.addEventListener("click", () => {
            body.classList.toggle("dark-mode");
            const isDark = body.classList.contains("dark-mode");
            themeBtn.textContent = isDark ? "☀️" : "🌙";
            localStorage.setItem("tcp_theme", isDark ? "dark" : "light");
        });
    }
}

function resetPaymentModeToCash() {

    const paymentSelect = document.getElementById("paymentMode");
    const balanceSection = document.getElementById("balanceSection");

    if (paymentSelect) {
        paymentSelect.value = "Cash";
    }

    if (balanceSection) {
        balanceSection.classList.remove("hidden");
    }
}


// --- SOUND TOGGLE HANDLER ---
function initSoundToggle() {
    const btn = document.getElementById("soundToggleBtn");
    if(btn) {
        btn.addEventListener("click", () => {
            soundEnabled = !soundEnabled;
            btn.textContent = soundEnabled ? "🔊" : "🔇";
        });
    }
}

(function initLoginPage() {
  const loginForm = document.getElementById("loginForm");
  if (!loginForm) return;
  initTheme();
  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (document.getElementById("loginUsername").value.trim() === ADMIN_USER && document.getElementById("loginPassword").value.trim() === ADMIN_PASS) {
      sessionStorage.setItem("tcp_logged_in", "1");
      window.location.href = "index.html";
    } else { alert("Invalid admin name or password."); playSound('error'); }
  });
})();

function checkAdminPermission() {
    const pw = prompt("Enter Permission Password to modify products:");
    if (pw === "WMAW") return true;
    alert("Incorrect Password. Access Denied.");
    playSound('error');
    return false;
}

(function initBillingPage() {
  const cartBody = document.getElementById("cartBody");
  if (!cartBody) return;
  if (sessionStorage.getItem("tcp_logged_in") !== "1") { window.location.href = "login.html"; return; }
  
  initTheme();
  initSoundToggle();
  loadProductsFromStorage();
  
  const productSearch = document.getElementById("productSearch");
  const subtotalAmount = document.getElementById("subtotalAmount");
  const discountAmount = document.getElementById("discountAmount");
  const totalAmount = document.getElementById("totalAmount");
  const discountValue = document.getElementById("discountValue");
  const discountType = document.getElementById("discountType");
  const paymentMode = document.getElementById("paymentMode");
const balanceSection = document.getElementById("balanceSection");

if (paymentMode) {
    paymentMode.addEventListener("change", function () {

        if (this.value === "Cash") {
            balanceSection.classList.remove("hidden");
        } else {
            balanceSection.classList.add("hidden");
        }

    });
}

  const cashReceived = document.getElementById("cashReceived");
  const returnBalance = document.getElementById("returnBalance");
  const printBillBtn = document.getElementById("printBillBtn");
  const sendWhatsAppBtn = document.getElementById("sendWhatsAppBtn");
  const saveBillBtn = document.getElementById("saveBillBtn"); 
  const clearCartBtn = document.getElementById("clearCartBtn");
  const customerName = document.getElementById("customerName");
  const customerPhone = document.getElementById("customerPhone");
  const managerMenuBtn = document.getElementById("managerMenuBtn");
  const logoutBtn = document.getElementById("logoutBtn");

  const managerModal = document.getElementById("managerModal");
  const managerLoginForm = document.getElementById("managerLoginForm");
  const managerPanel = document.getElementById("managerPanel");
  const managerProductBody = document.getElementById("managerProductBody");
  const addProductForm = document.getElementById("addProductForm");
  const editProductForm = document.getElementById("editProductForm");
  const cancelEditBtn = document.getElementById("cancelEditBtn");
  const historyBody = document.getElementById("historyBody");
  const printAllBillsBtn = document.getElementById("printAllBillsBtn");
  const deleteAllBillsBtn = document.getElementById("deleteAllBillsBtn");
  
  const reportPeriod = document.getElementById("reportPeriod");
  const generateReportBtn = document.getElementById("generateReportBtn");
  const printReportBtn = document.getElementById("printReportBtn");
  const whatsappReportBtn = document.getElementById("whatsappReportBtn");
  const reportResults = document.getElementById("reportResults");
  const reportTableBody = document.getElementById("reportTableBody");
  
  const statTotalSales = document.getElementById("statTotalSales");
  const statTotalOrders = document.getElementById("statTotalOrders");
  const statAvgOrder = document.getElementById("statAvgOrder");
  const statCash = document.getElementById("statCash");
  const statCard = document.getElementById("statCard");
  const statOnline = document.getElementById("statOnline");

  const customDateRange = document.getElementById("customDateRange");
  const reportStartDate = document.getElementById("reportStartDate");
  const reportEndDate = document.getElementById("reportEndDate");

  let cart = [];
  let lastReceiptNumber = Date.now(); 
  let currentFilter = "All";
  paymentMode.value = "Cash";
  balanceSection.classList.remove("hidden");
  const billingFields = ['customerName', 'customerPhone', 'productSearch'];
  billingFields.forEach((id, index) => {
      const el = document.getElementById(id);
      if(el) {
          el.addEventListener('keydown', (e) => {
              if (e.key === "Enter") {
                  e.preventDefault();
                  const nextId = billingFields[index + 1];
                  if(nextId) {
                      const nextEl = document.getElementById(nextId);
                      if(nextEl) {
                          nextEl.focus();
                          if(nextEl.type === 'text' || nextEl.type === 'tel' || nextEl.type === 'number') {
                              nextEl.select();
                          }
                      }
                  }
              }
          });
      }
  });

  function setupBillingHotkeys() {
      document.addEventListener('keydown', (e) => {
          const bookingModal = document.getElementById('bookingModal');
          if (bookingModal && !bookingModal.classList.contains('hidden')) return;

          const managerModal = document.getElementById('managerModal');
          if (managerModal && !managerModal.classList.contains('hidden')) {
              if (e.key === "Escape") closeManagerModal();
              return;
          }

          if (e.key === "F2") { e.preventDefault(); saveBillBtn.click(); } 
          else if (e.key === "F3") { e.preventDefault(); sendWhatsAppBtn.click(); } 
          else if (e.key === "F4") { e.preventDefault(); printBillBtn.click(); } 
          else if (e.key === "F8") { e.preventDefault(); const btnOpen = document.getElementById('btnOpenBooking'); if(btnOpen) btnOpen.click(); }
          else if (e.key === "Escape") { e.preventDefault(); if (cart.length > 0) clearCartBtn.click(); }
          else if (e.key === "F6") {
    e.preventDefault();
    managerMenuBtn.click();

    setTimeout(() => {
        const historyTabBtn = document.querySelector('.tab-btn[data-tab="history"]');
        if (historyTabBtn) historyTabBtn.click();
    }, 200);
}
else if (e.key === "F7") {
    e.preventDefault();
    managerMenuBtn.click();

    setTimeout(() => {
        const reportTabBtn = document.querySelector('.tab-btn[data-tab="reports"]');
        if (reportTabBtn) reportTabBtn.click();
    }, 200);
}
else if (e.key === "F8") {
    e.preventDefault();
    const btnOpen = document.getElementById('btnOpenBooking');
    if (btnOpen) btnOpen.click();

    setTimeout(() => {
        const passedTab = document.querySelector('[data-bk-tab="passed"]');
        if (passedTab) passedTab.click();
    }, 300);
}
else if (e.key === "F10") {
    e.preventDefault();

    // Open Manager Menu
    managerMenuBtn.click();

    setTimeout(() => {
        // Open Sales Report tab
        const reportTabBtn = document.querySelector('.tab-btn[data-tab="reports"]');
        if (reportTabBtn) reportTabBtn.click();

        setTimeout(() => {
            // Set dropdown to Today
            const periodSelect = document.getElementById("reportPeriod");
            if (periodSelect) periodSelect.value = "today";

            // Click Generate
            const genBtn = document.getElementById("generateReportBtn");
            if (genBtn) genBtn.click();
        }, 200);

    }, 200);
}
else if (e.key === "F11") {
    e.preventDefault();

    // Open Manager Menu
    managerMenuBtn.click();

    setTimeout(() => {
        // Open Sales Report tab
        const reportTabBtn = document.querySelector('.tab-btn[data-tab="reports"]');
        if (reportTabBtn) reportTabBtn.click();

        setTimeout(() => {
            // Select "This Month"
            const periodSelect = document.getElementById("reportPeriod");
            if (periodSelect) periodSelect.value = "month";

            // Generate report
            const genBtn = document.getElementById("generateReportBtn");
            if (genBtn) genBtn.click();
        }, 200);

    }, 200);
}

      });
  }
  setupBillingHotkeys();

  function initFilters() {
      const filterContainer = document.getElementById("categoryFilters");
      if(!filterContainer) return;
      filterContainer.addEventListener("click", (e) => {
          const btn = e.target.closest(".btn");
          if(btn && btn.dataset.filter) {
              document.querySelectorAll("#categoryFilters .btn").forEach(b => b.classList.remove("active"));
              btn.classList.add("active");
              currentFilter = btn.dataset.filter;
              renderProductGrid(document.getElementById("productSearch").value);
          }
      });
  }

  function renderProductGrid(filterText = "") {
      const container = document.getElementById("productList");
      if (!container) return;
      const text = filterText.trim().toLowerCase();
      container.innerHTML = "";
      const activeCategory = currentFilter || "All";
      
      const filtered = products.filter((p) => {
          const matchesSearch = p.name.toLowerCase().includes(text);
          const matchesCategory = activeCategory === "All" || p.category === activeCategory;
          return matchesSearch && matchesCategory;
      });

      filtered.forEach((p, index) => {
          const card = document.createElement("div");
          card.className = "product-card";
          card.style.animationDelay = `${index * 0.05}s`;

          card.innerHTML = `<img class="product-image" src="${p.image}" loading="lazy" /><div class="product-name">${p.name}</div><div class="product-meta">${p.weight || p.quantityLabel || ""}</div><div class="product-price">₹${p.price}</div>`;
          
          card.addEventListener("click", () => { 
             addToCart(p);
             const imgElement = card.querySelector(".product-image");
             runFlyingAnimation(imgElement); 
          });

          container.appendChild(card);
      });
  }
  initFilters();
  renderProductGrid();
  productSearch.addEventListener("input", (e) => renderProductGrid(e.target.value));

  paymentMode.addEventListener("change", () => {
    if (paymentMode.value === "Cash") { balanceSection.classList.remove("hidden"); cashReceived.value = ""; } 
    else { balanceSection.classList.add("hidden"); }
    calculateTotals();
  });
  function addToCart(product) {
    const existing = cart.find((c) => c.id === product.id);
    if (existing) { existing.qty += 1; } 
    else { cart.push({ id: product.id, name: product.name, weight: product.weight || product.quantityLabel || "", price: product.price, qty: 1 }); }
    
    // *** AUDIO: POP SOUND ***
    playSound('pop');
    
    renderCart();
  }
  window.addToCart = addToCart; // Exposed for Voice control

  function changeQty(id, delta) {
    const item = cart.find((c) => c.id === id);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) { cart = cart.filter((c) => c.id !== id); playSound('delete'); }
    else { playSound('pop'); }
    renderCart();
  }
  function removeFromCart(id) { 
      cart = cart.filter((c) => c.id !== id); 
      renderCart(); 
      playSound('delete');
  }
function calculateTotals() {
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  let value = Number(discountValue.value) || 0;

  // --- ALERT & CLEAR LOGIC ---
  if (value < 0) {
    alert("Negative values are not allowed! Please enter a positive number.");
    discountValue.value = ""; // Clears the text box
    value = 0;
  }

  let discount = 0;
  if (discountType.value === "percent") {
    if (value > 100) {
      alert("Percentage discount cannot be more than 100%!");
      discountValue.value = ""; // Clears the text box
      value = 0;
    }
    discount = subtotal * (value / 100);
  } else if (discountType.value === "flat") {
    if (value > subtotal) {
      alert("Flat discount cannot exceed the subtotal amount (₹" + subtotal.toFixed(2) + ")!");
      discountValue.value = ""; // Clears the text box
      value = 0;
    }
    discount = value;
  }

  const total = subtotal - discount;
  let balanceReturn = 0;

  if (paymentMode.value === "Cash") {
    balanceReturn = (Number(cashReceived.value) || 0) - total;
    returnBalance.textContent = "₹" + Math.max(0, balanceReturn).toFixed(2);
  } else {
    returnBalance.textContent = "₹0.00";
  }

  subtotalAmount.textContent = subtotal.toFixed(2);
  discountAmount.textContent = discount.toFixed(2);
  totalAmount.textContent = total.toFixed(2);

  return { subtotal, discount, total };
}
  function renderCart() {
    cartBody.innerHTML = "";
    cart.forEach((item) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td><div>${item.name}</div><div style="font-size:0.7rem;color:#777">${item.weight}</div></td><td><div class="qty-controls"><button type="button" data-qty-minus="${item.id}">-</button><span>${item.qty}</span><button type="button" data-qty-plus="${item.id}">+</button></div></td><td>${item.price.toFixed(2)}</td><td>${(item.price * item.qty).toFixed(2)}</td><td><button class="btn danger-btn tiny-btn" data-remove="${item.id}">&times;</button></td>`;
      cartBody.appendChild(tr);
    });
    calculateTotals();
  }
  cartBody.addEventListener("click", (e) => {
    const minusId = e.target.getAttribute("data-qty-minus"), plusId = e.target.getAttribute("data-qty-plus"), removeId = e.target.getAttribute("data-remove");
    if (minusId) changeQty(Number(minusId), -1); if (plusId) changeQty(Number(plusId), 1); if (removeId) removeFromCart(Number(removeId));
  });
  discountValue.addEventListener("input", calculateTotals);
  discountType.addEventListener("change", calculateTotals);
  cashReceived.addEventListener("input", calculateTotals);
 clearCartBtn.addEventListener("click", () => {
    if (confirm("Clear complete bill?")) {
        resetBillingState();      // 💥 FULL RESET
        
        // --- FIXED: CLEAR EVERYTHING ---
        discountValue.value = "";  // Clear input
        discountType.value = "percent"; // Reset to default
        paymentMode.value = "Cash"; // Reset to default
        balanceSection.classList.remove("hidden"); // Ensure cash fields are visible if needed
        
        subtotalAmount.textContent = "0";
        discountAmount.textContent = "0";
        totalAmount.textContent = "0";
        updateLoyaltyUI(""); // Hide loyalty box
        
        playSound('delete');
    }
    resetPaymentModeToCash();

});

  function generateReceiptNumber() { lastReceiptNumber += 1; return "TCP-" + lastReceiptNumber.toString().slice(-7); }
  
function validateBillingForm() {

    if (cart.length === 0) {
        alert("Cart is empty.");
        playSound('error');
        return false;
    }

    const phone = customerPhone.value.trim();
    if (!/^\d{10}$/.test(phone)) {
        alert("Please enter a valid 10-digit Phone Number to proceed.");
        playSound('error');
        customerPhone.focus();
        return false;
    }

    // ✅ NEW: Cash Validation
    if (paymentMode.value === "Cash") {
        const total = calculateTotals().total;
        const received = Number(cashReceived.value);

        if (!cashReceived.value || received <= 0) {
            alert("Please enter Cash Received amount.");
            playSound('error');
            cashReceived.focus();
            return false;
        }

        if (received < total) {
            alert("Cash received cannot be less than Total amount.");
            playSound('error');
            cashReceived.focus();
            return false;
        }
    }

    return true;
}

  // --- UPDATED RESET FUNCTION ---
  function resetBillingState() { 
      cart = []; 
      renderCart(); 
      customerName.value = ""; 
      customerPhone.value = ""; 
      cashReceived.value = ""; 
      returnBalance.textContent = "₹0"; 
      productSearch.value = ""; 
      renderProductGrid(); 
      
      // FIXED: Also reset loyalty box
      updateLoyaltyUI(""); 
  }
  
  saveBillBtn.addEventListener("click", () => { 
      if (!validateBillingForm()) return; 
      
      // --- NEW: Calculate Loyalty Before Saving ---
      const phone = customerPhone.value.trim();
      const currentCount = getCustomerOrderCount(phone);
      const nextOrder = currentCount + 1;
      const loyaltyStr = getLoyaltyProgressBar(nextOrder);

      const billData = {
          receiptNo: generateReceiptNumber(),
          date: getTodayDateString(),
          time: new Date().toLocaleTimeString(),
          customerName: customerName.value.trim() || "Customer",
          customerPhone: phone,
          items: cart.map(i => ({...i, amount: i.price * i.qty})),
          itemsCount: cart.length,
          subtotal: calculateTotals().subtotal,
          discount: calculateTotals().discount,
          total: calculateTotals().total,
          paymentMode: paymentMode.value,
          received: paymentMode.value === "Cash" ? (Number(cashReceived.value) || 0) : calculateTotals().total,
          balance: paymentMode.value === "Cash" ? ((Number(cashReceived.value) || 0) - calculateTotals().total) : 0,
          
          // --- SAVE DISCOUNT INFO ---
          discountType: discountType.value,
          discountValue: Number(discountValue.value) || 0,
          
          // --- SAVE LOYALTY INFO ---
          loyaltyPoints: loyaltyStr
      };

      saveSale(billData);
      sendToExcelBackend(billData); 
      
      if(typeof confetti === 'function') {
         confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 }, colors: ['#ff6a88', '#fad0c4', '#fff'] });
      }
      
      // *** AUDIO: KA-CHING! ***
      playSound('success');

      showAnimatedToast("Bill Saved Successfully!", "success");

      resetBillingState(); 
      resetPaymentModeToCash();

  });
  
  printBillBtn.addEventListener("click", () => { 
      if (!validateBillingForm()) return; 
      
      const { subtotal, discount, total } = calculateTotals();
      
      // --- NEW: Calculate Loyalty Before Saving ---
      const phone = customerPhone.value.trim();
      const currentCount = getCustomerOrderCount(phone);
      const nextOrder = currentCount + 1;
      const loyaltyStr = getLoyaltyProgressBar(nextOrder);

      const billData = {
          receiptNo: generateReceiptNumber(),
          date: getTodayDateString(),
          time: new Date().toLocaleTimeString(),
          customerName: customerName.value.trim() || "Customer",
          customerPhone: phone,
          items: cart.map(i => ({...i, amount: i.price * i.qty})),
          subtotal, discount, total,
          paymentMode: paymentMode.value,
          received: paymentMode.value === "Cash" ? (Number(cashReceived.value) || 0) : total,
          balance: paymentMode.value === "Cash" ? ((Number(cashReceived.value) || 0) - total) : 0,
          
          // --- SAVE DISCOUNT INFO ---
          discountType: discountType.value,
          discountValue: Number(discountValue.value) || 0,

          // --- SAVE LOYALTY INFO ---
          loyaltyPoints: loyaltyStr
      };

      saveSale(billData);
      sendToExcelBackend(billData); 
      
      // *** AUDIO: SUCCESS ***
      playSound('success');

      const html = buildBillHtml(billData); 
      printReceipt(`Receipt ${billData.receiptNo}`, html, 'full'); 
      showAnimatedToast("Bill Saved & Printing...", "success");
      resetBillingState(); 
      resetPaymentModeToCash();

  });

  // *** FIXED WHATSAPP BUTTON LOGIC ***
  sendWhatsAppBtn.addEventListener("click", () => { 
      if (!validateBillingForm()) return; 
      
      const { subtotal, discount, total } = calculateTotals();

      // FIXED: Calculate Received & Balance based on Payment Mode
      const receivedAmount = paymentMode.value === "Cash" ? (Number(cashReceived.value) || 0) : total;
      const balanceAmount = paymentMode.value === "Cash" ? (receivedAmount - total) : 0;

      // --- NEW: Calculate Loyalty Before Saving ---
      const phone = customerPhone.value.trim();
      const currentCount = getCustomerOrderCount(phone);
      const nextOrder = currentCount + 1;
      const loyaltyStr = getLoyaltyProgressBar(nextOrder);

      const billData = {
          receiptNo: generateReceiptNumber(),
          date: getTodayDateString(),
          customerName: customerName.value.trim() || "Customer",
          customerPhone: phone,
          items: cart.map(i => ({...i, amount: i.price * i.qty})),
          total, 
          // Use calculated values instead of hardcoding
          received: receivedAmount, 
          balance: balanceAmount,
          subtotal, // Save Subtotal
          discount, // Save Discount
          paymentMode: paymentMode.value,

          // --- SAVE DISCOUNT INFO ---
          discountType: discountType.value,
          discountValue: Number(discountValue.value) || 0,

          // --- SAVE LOYALTY INFO ---
          loyaltyPoints: loyaltyStr
      };
      
      saveSale(billData); 
      sendToExcelBackend(billData); 
      
      // *** AUDIO: SUCCESS ***
      playSound('success');

      const msg = buildBillTextFromSale(billData);
      window.open(`https://wa.me/91${phone}?text=${encodeURIComponent(msg)}`, "_blank"); 
      showAnimatedToast("Redirecting to WhatsApp...", "success");
      resetBillingState();
      resetPaymentModeToCash();

  });
  
  function resetManagerToLogin() {
    managerLoginForm.reset(); 
    managerLoginForm.classList.remove("hidden"); 
    managerPanel.classList.add("hidden");
    const modalContent = document.querySelector("#managerModal .modal-content");
    if(modalContent) modalContent.classList.add("login-mode");
    if(modalContent) modalContent.style.maxWidth = "400px";

    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.add("hidden"));
    const firstTabBtn = document.querySelector('.tab-btn[data-tab="products"]');
    if (firstTabBtn) firstTabBtn.classList.add("active");
    const productsTab = document.getElementById("tab-products");
    if (productsTab) productsTab.classList.remove("hidden");
  }
  
  function closeManagerModal() { 
      managerModal.classList.add("hidden"); 
      resetManagerToLogin(); 
  }
  
  managerMenuBtn.addEventListener("click", () => { 
      managerModal.classList.remove("hidden"); 
      resetManagerToLogin(); 
  });
  
  managerModal.addEventListener("click", (e) => { 
      if (e.target.dataset.closeManager !== undefined || e.target === managerModal) closeManagerModal(); 
  });
  
  managerLoginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (document.getElementById("managerUser").value.trim() === ADMIN_USER && document.getElementById("managerPass").value.trim() === ADMIN_PASS) {
      managerLoginForm.classList.add("hidden"); 
      managerPanel.classList.remove("hidden"); 
      const modalContent = document.querySelector("#managerModal .modal-content");
      if(modalContent) {
          modalContent.classList.remove("login-mode");
          modalContent.style.maxWidth = "1200px"; 
      }
      renderManagerTable();
    } else { alert("Invalid admin credentials."); playSound('error'); }
  });
  
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach(c => c.classList.add("hidden"));
      e.target.classList.add("active");
      const tabId = e.target.getAttribute("data-tab");
      if (tabId === "products") { document.getElementById("tab-products").classList.remove("hidden"); renderManagerTable(); }
      else if (tabId === "history") { document.getElementById("tab-history").classList.remove("hidden"); renderHistoryTable(); }
      else if (tabId === "reports") { document.getElementById("tab-reports").classList.remove("hidden"); reportResults.classList.add("hidden"); }
    });
  });

  const table = managerProductBody.closest('table') || managerProductBody.parentElement; 
  if (table && !document.getElementById("managerSearchInput")) {
      const searchDiv = document.createElement("div");
      searchDiv.style.marginBottom = "10px";
      searchDiv.style.display = "flex";
      searchDiv.style.gap = "10px";
      searchDiv.innerHTML = `
        <input type="text" id="managerSearchInput" placeholder="Search products (Name or ID)..." style="flex:1; padding:8px; border:1px solid #ccc; border-radius:4px; font-size:14px;">
      `;
      table.parentElement.insertBefore(searchDiv, table);
      const managerSearch = document.getElementById("managerSearchInput");
      managerSearch.addEventListener("input", (e) => renderManagerTable(e.target.value));
  }

  function renderManagerTable(filter = "") {
    managerProductBody.innerHTML = "";
    const term = filter.toLowerCase();
    const filteredProducts = products.filter(p => 
        String(p.name).toLowerCase().includes(term) || 
        String(p.id).includes(term)
    );

    if (filteredProducts.length === 0) {
         managerProductBody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:15px; color:#777;">No products found matching "${filter}"</td></tr>`;
         return;
    }

    filteredProducts.forEach((p) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${p.id}</td><td>${p.name}</td><td>${p.price}</td><td><button class="btn primary-btn tiny-btn" data-edit-product="${p.id}">Edit</button> <button class="btn danger-btn tiny-btn" data-delete-product="${p.id}">Del</button></td>`;
      managerProductBody.appendChild(tr);
    });
  }

/* ===============================
   START EDIT
================================ */

function startEdit(productId){

  const product = products.find(p => p.id === productId);
  if(!product) return;

  document.getElementById("editProductId").value = product.id;
  document.getElementById("editProductName").value = product.name;
  document.getElementById("editProductCategory").value = product.category || "";
  document.getElementById("editProductWeight").value =
    product.weight || product.quantityLabel || "";
  document.getElementById("editProductPrice").value = product.price;

  document.getElementById("editProductImage").value = "";

  addProductForm.classList.add("hidden");
  editProductForm.classList.remove("hidden");

}


/* ===============================
   DELETE PHOTO
================================ */

document.getElementById("deletePhotoBtn").addEventListener("click", () => {

  const id = Number(document.getElementById("editProductId").value);
  const productIndex = products.findIndex(p => p.id === id);

  if(productIndex === -1) return;

  products[productIndex].image = "";

  saveProductsToStorage();

  showAnimatedToast("🗑 Photo removed!", "success");

});


/* ===============================
   CANCEL EDIT
================================ */

function cancelEdit(){

  editProductForm.classList.add("hidden");
  addProductForm.classList.remove("hidden");

  editProductForm.reset();

}

cancelEditBtn.addEventListener("click", cancelEdit);



/* ===============================
   DELETE PRODUCT
================================ */

managerProductBody.addEventListener("click", async (e) => {

  const editId = e.target.getAttribute("data-edit-product");
  const deleteId = e.target.getAttribute("data-delete-product");

  if(editId){

    if(checkAdminPermission()){
      startEdit(Number(editId));
    }

  }

  if(deleteId){

    if(!checkAdminPermission()) return;

    const id = Number(deleteId);

    if(!confirm(`Delete product ID ${id}?`)) return;

    try{

      await fetch(`http://127.0.0.1:8000/delete-product/${id}`,{
        method:"DELETE"
      });

    }catch(err){

      console.warn("SQL delete failed",err);

    }

    products = products.filter(p => p.id !== id);

    saveProductsToStorage();

    renderManagerTable("");

    renderProductGrid("");

    playSound("delete");

    showAnimatedToast("🗑 Product deleted!", "success");

  }

});


/* ===============================
   EDIT PRODUCT SUBMIT
================================ */

editProductForm.addEventListener("submit", async (e) => {

  e.preventDefault();

  const id = Number(document.getElementById("editProductId").value);

  const productIndex = products.findIndex(p => p.id === id);

  if(productIndex === -1) return;

  const imgInput = document.getElementById("editProductImage");

  function updateProduct(imageData){

    const updatedProduct = {

      name: document.getElementById("editProductName").value.trim(),
      category: document.getElementById("editProductCategory").value.trim(),
      weight: document.getElementById("editProductWeight").value.trim(),
      price: Number(document.getElementById("editProductPrice").value),
      image: imageData !== null ? imageData : products[productIndex].image

    };

    /* -------- SQL UPDATE -------- */

    fetch(`http://127.0.0.1:8000/update-product/${id}`,{
      method:"PUT",
      headers:{
        "Content-Type":"application/json"
      },
      body:JSON.stringify(updatedProduct)
    }).catch(err => console.warn("SQL update failed",err));

    /* -------- LOCAL UPDATE -------- */

    products[productIndex] = {

      ...products[productIndex],
      ...updatedProduct

    };

    saveProductsToStorage();

    renderManagerTable("");

    renderProductGrid("");

    cancelEdit();

    showAnimatedToast("✅ Product updated!", "success");

  }

  /* IMAGE PROCESS */

  if(imgInput.files && imgInput.files[0]){

    const reader = new FileReader();

    reader.onload = function(event){

      updateProduct(event.target.result);

    };

    reader.readAsDataURL(imgInput.files[0]);

  }
  else{

    updateProduct(null);

  }

});


/* ===============================
   ADD PRODUCT
================================ */

addProductForm.addEventListener("submit", async (e) => {

  if(!checkAdminPermission()){
    e.preventDefault();
    return;
  }

  e.preventDefault();

  const imgInput = document.getElementById("newProductImage");

  function saveProduct(imageData){

    const newProduct = {

      name: document.getElementById("newProductName").value.trim(),
      category: document.getElementById("newProductCategory").value.trim(),
      weight: document.getElementById("newProductWeight").value.trim(),
      price: Number(document.getElementById("newProductPrice").value),
      image: imageData || ""

    };

    fetch("http://127.0.0.1:8000/add-product",{

      method:"POST",

      headers:{
        "Content-Type":"application/json"
      },

      body:JSON.stringify(newProduct)

    })
    .then(res => res.json())
    .then(data => {

      newProduct.id = data.id;

      products.push(newProduct);

      saveProductsToStorage();

      renderManagerTable("");

      renderProductGrid("");

      addProductForm.reset();

      showAnimatedToast("✅ Product added successfully!", "success");

    })
    .catch(err => {

      console.warn("SQL server not running",err);

      newProduct.id = products.reduce((max,p)=>Math.max(max,p.id),0)+1;

      products.push(newProduct);

      saveProductsToStorage();

      renderManagerTable("");

      renderProductGrid("");

      addProductForm.reset();

    });

  }

  if(imgInput.files && imgInput.files[0]){

    const reader = new FileReader();

    reader.onload = function(event){

      saveProduct(event.target.result);

    };

    reader.readAsDataURL(imgInput.files[0]);

  }
  else{

    saveProduct(null);

  }

});
function renderHistoryTable() {
    const sales = getSalesData().slice().reverse();
    historyBody.innerHTML = "";
    
    if (sales.length === 0) { 
        historyBody.innerHTML = `<tr><td colspan="9" style="text-align:center; padding: 20px;">No bills found</td></tr>`; 
        return; 
    }

    sales.forEach((sale, index) => {
      const tr = document.createElement("tr");
      
      const dateStr = escapeHtml(sale.date || "");
      const timeStr = escapeHtml(sale.time || "");
      const orderId = escapeHtml(sale.receiptNo || "");
      const custName = escapeHtml(sale.customerName || "Customer");
      const custPhone = escapeHtml(sale.customerPhone || "-");
      const itemsCount = Number(sale.itemsCount || 0);
      const totalAmt = Number(sale.total || 0).toFixed(2);
      const payMode = escapeHtml(sale.paymentMode || "-");

      tr.innerHTML = `
        <td style="padding: 10px; text-align: center;">${index + 1}</td>
        <td style="padding: 10px; white-space: nowrap;">${dateStr}</td>
        <td style="padding: 10px; white-space: nowrap;">${timeStr}</td>
        <td style="padding: 10px; font-weight: bold;">${orderId}</td>
        <td style="padding: 10px;">
            <div style="font-weight:600;">${custName}</div>
            <div style="font-size:0.75rem; color:#666;">${custPhone}</div>
        </td>
        <td style="padding: 10px; text-align: center;">${itemsCount}</td>
        <td style="padding: 10px; font-weight: bold;">${totalAmt}</td>
        <td style="padding: 10px;">${payMode}</td>
        <td style="padding: 10px;">
            <div style="display: flex; gap: 5px; align-items: center; justify-content: center;">
    <button class="btn primary-btn tiny-btn" data-hprint="${orderId}" title="Print Receipt" style="background-color: #2196f3;">🖨️</button>
    
    <button class="btn success-btn tiny-btn" data-hwa="${orderId}" title="Send WhatsApp" style="background-color: #25D366; border-color: #25D366;">💬</button>
    
    <button class="btn danger-btn tiny-btn" data-hdel="${orderId}" title="Delete">🗑️</button>
</div>
        </td>`;
      historyBody.appendChild(tr);
    });
}

historyBody.addEventListener("click", (e) => {
    const ridPrint = e.target.getAttribute("data-hprint"),
          ridWa = e.target.getAttribute("data-hwa"),
          ridDel = e.target.getAttribute("data-hdel");

    if (ridPrint) { 
        const sale = findSale(ridPrint); 
        if (!sale) return; 
        
        let html = "";

    // --- NEW: DUE PAYMENT REPRINT FORMAT (FOR "PAY-" IDs) ---
        if (sale.receiptNo.startsWith("PAY-")) {
            const orderIdMatch = sale.items[0].name.match(/\[(.*?)\]/);
            const refOrderId = orderIdMatch ? orderIdMatch[1].trim() : "N/A";
            const amountPaidNow = Number(sale.total) || 0;

            const bookings = JSON.parse(localStorage.getItem("tcp_bookings_v1") || "[]");
            const originalOrder = bookings.find(b => b.orderId === refOrderId);

            let newBalance = 0;
            let prevPaid = 0;
            let prevDue = 0;
            let itemsRows = `<tr><td style="padding:8px; border-bottom:1px solid #eee;">Due Payment for Order ${refOrderId}</td><td style="text-align:center; padding:8px; border-bottom:1px solid #eee;">1</td><td style="text-align:right; padding:8px; border-bottom:1px solid #eee;">₹${amountPaidNow.toFixed(2)}</td></tr>`;

            if (originalOrder) {
                newBalance = parseFloat(originalOrder.financials.balance) || 0;
                const totalAdvance = parseFloat(originalOrder.financials.advance) || 0;
                prevPaid = totalAdvance - amountPaidNow;
                prevDue = newBalance + amountPaidNow;
                
                itemsRows = originalOrder.items.map(item => {
                    let extrasHtml = "";
                    if (item.extraCharges && item.extraCharges.length > 0) {
                        extrasHtml = item.extraCharges.map(ex => 
                            `<div style="font-size:12px; color:#555; margin-left:10px;">+ ${ex.name}: ₹${parseFloat(ex.rate || ex.amt).toFixed(2)}</div>`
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
            }

            let mode = "Unknown";
            const modeMatch = sale.paymentMode.match(/\((.*?)\)/);
            if (modeMatch) mode = modeMatch[1];
            else mode = sale.paymentMode.replace("Due Clear ", "").replace("(", "").replace(")", "").trim();

            const cashRec = Number(sale.received) || amountPaidNow;
            const cashBal = Number(sale.balance) || 0;
            const isCash = mode === 'Cash';
            const statusText = newBalance <= 0 ? "FULLY PAID" : "PARTIALLY PAID";

            html = `
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 700px; margin: 0 auto; border: 1px solid #ddd; padding: 20px;">
                <div style="text-align:center; font-weight:bold; border-top:2px solid #000; border-bottom:2px solid #000; padding:10px 0; margin-bottom: 20px; letter-spacing:3px;">
                    DUE PAYMENT RECEIPT
                </div>

                <table style="width:100%; font-size:14px; margin-bottom: 20px;">
                    <tr>
                        <td><b>Ref Order:</b> ${refOrderId}</td>
                        <td style="text-align:right;"><b>Date:</b> ${sale.date}</td>
                    </tr>
                    <tr>
                        <td><b>Customer:</b> ${sale.customerName}</td>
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
                        <div>Amount Paid Now: <b>₹${amountPaidNow.toFixed(2)}</b></div>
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
        }
        // --- BOOKING REPRINT FORMAT ---
 // --- BOOKING REPRINT FORMAT ---
        else if (sale.deliveryDate || sale.isBooking) {
            
            // 👇 NEW: Try to fetch the original rich booking data for a perfect reprint
            const bookings = JSON.parse(localStorage.getItem("tcp_bookings_v1") || "[]");
            const originalBooking = bookings.find(b => b.orderId === sale.receiptNo);
            
            if (originalBooking && typeof printBookingReceipt === 'function') {
                printBookingReceipt(originalBooking); // Use the flawless booking format
                return; // Stop here
            }

            // --- Fallback for older saved data ---
            const total = Number(sale.total) || 0;
            const discount = Number(sale.discount) || 0;
            const shape = Number(sale.shapeCharge) || 0;
            
            let received = total;
            let balance = 0;
            if(sale.received !== undefined) {
                 received = Number(sale.received);
                 balance = Number(sale.balance);
            } else if ((sale.paymentMode || "").toLowerCase() === "cash") {
                 received = total;
                 balance = 0;
            }

            // Loyalty logic for Booking
            let loyaltyPointsDisplay = sale.loyaltyPoints;
            if (!loyaltyPointsDisplay && sale.customerPhone) {
                const count = getCustomerOrderCount(sale.customerPhone);
                loyaltyPointsDisplay = getLoyaltyProgressBar(count);
            }

            let loyaltySection = "";
            if (loyaltyPointsDisplay) {
                const countMatch = loyaltyPointsDisplay.match(/(\d+)\s*\/\s*10/);
                const currentCount = countMatch ? parseInt(countMatch[1]) : 0;
                const remaining = 10 - currentCount;
                const loyaltyMsg = currentCount === 10 
                    ? "🎉 Congratulations! You got 10% Loyalty Discount" 
                    : `Complete ${remaining} more orders to get 10% discount`;

                loyaltySection = `
                    <tr>
                        <td colspan="4" style="text-align:center; padding:10px 5px; border-top:1px dashed #000; font-family: monospace;">
                            <div style="font-weight:bold; font-size:14px;">Loyalty: ${loyaltyPointsDisplay}</div>
                            <div style="font-size:12px; margin-top:3px;">${loyaltyMsg}</div>
                        </td>
                    </tr>`;
            }

            const displayTotal = received + balance;
            let extrasHtml = "";
            if(sale.extraChargesList && sale.extraChargesList.length > 0) {
                extrasHtml = `<div style="margin-top:5px; font-size:12px;"><b>Extra Charges:</b> ` + 
                             sale.extraChargesList.map(ex => `${ex.name} (₹${ex.amt})`).join(', ') + 
                             `</div>`;
            }

            html = `
               <table class="bill-table" style="margin-top:0; width:100%; font-size:14px;">
                 <tr>
                    <td style="padding:5px;"><b>Booking Date:</b> ${sale.date}</td>
                    <td style="padding:5px; text-align:right;"><b>Time:</b> ${sale.time}</td>
                 </tr>
                 <tr>
                    <td style="padding:5px;"><b>Bill No:</b> ${sale.receiptNo}</td>
                    <td style="padding:5px; text-align:right;"><b>Customer:</b> ${sale.customerName || "Walk-in"}</td>
                 </tr>
                 <tr style="background:#e6fffa;">
                    <td style="padding:10px; border-top:1px dashed #333; border-bottom:1px dashed #333;" colspan="2">
                       <b>DELIVERY DATE:</b> <span style="font-size:16px; font-weight:bold;">${sale.deliveryDate}</span> @ ${sale.deliveryTime}
                    </td>
                 </tr>
               </table>

               <table style="width:100%; border-collapse:collapse; margin-top:20px; border:1px solid #333;">
                  <thead>
                     <tr style="background:#f0f0f0; border-bottom:1px solid #333;">
                        <th style="padding:8px; text-align:left; border-right:1px solid #333;">Item Description</th>
                        <th style="padding:8px; text-align:center; border-right:1px solid #333; width:60px;">Qty</th>
                        <th style="padding:8px; text-align:right; border-right:1px solid #333; width:100px;">Price</th>
                        <th style="padding:8px; text-align:right; width:100px;">Total</th>
                     </tr>
                  </thead>
                  <tbody>
                     <tr>
                        <td style="padding:8px; border-right:1px solid #333;">
                           <b>${sale.productName || (sale.items && sale.items[0] ? sale.items[0].name : 'Product')}</b><br>
                           <span style="font-size:0.9em; color:#555;">Category: ${sale.category || '-'} | Weight: ${sale.weight || (sale.items && sale.items[0] ? sale.items[0].weight : '-')}</span>
                        </td>
                        <td style="padding:8px; text-align:center; border-right:1px solid #333;">1</td>
                        <td style="padding:8px; text-align:right; border-right:1px solid #333;">${displayTotal.toFixed(2)}</td>
                        <td style="padding:8px; text-align:right;">${displayTotal.toFixed(2)}</td>
                     </tr>
                     ${loyaltySection} 
                  </tbody>
               </table>

               <div style="margin-top:20px; display:flex; justify-content:flex-end;">
                  <table style="width:300px; border-collapse:collapse; font-size:14px;">
                     ${shape > 0 ? `<tr><td style="padding:5px; text-align:right;">Shape Charge:</td><td style="padding:5px; text-align:right;">+₹${shape.toFixed(2)}</td></tr>` : ''}
                     ${discount > 0 ? `<tr><td style="padding:5px; text-align:right;">Discount:</td><td style="padding:5px; text-align:right; color:red;">-₹${discount.toFixed(2)}</td></tr>` : ''}
                     
                     <tr style="border-top:2px solid #333; font-size:16px;">
                        <td style="padding:8px 5px; text-align:right;"><b>Total Amount:</b></td>
                        <td style="padding:8px 5px; text-align:right;"><b>₹${displayTotal.toFixed(2)}</b></td>
                     </tr>
                     
                     <tr><td style="padding:5px; text-align:right;">Payment Mode:</td><td style="padding:5px; text-align:right;">${sale.paymentMode || 'Cash'}</td></tr>
                     <tr><td style="padding:5px; text-align:right;">Paid Amount:</td><td style="padding:5px; text-align:right;">₹${received.toFixed(2)}</td></tr>
                     <tr><td style="padding:5px; text-align:right;">Balance Amount:</td><td style="padding:5px; text-align:right;">₹${balance.toFixed(2)}</td></tr>
                  </table>
               </div>
               
               <div style="margin-top:10px; border:1px solid #ddd; padding:10px; border-radius:4px; text-align:left;">
                  ${sale.cakeText ? `<div style="margin-bottom:5px;"><b>Message on Cake:</b> "${sale.cakeText}"</div>` : ''}
                  ${extrasHtml}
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
               </div>
            `;
        } 
        // --- STANDARD BILL FORMAT ---
        else {
            html = buildBillHtml(sale); 
        }

        printReceipt(`Receipt ${sale.receiptNo}`, html, 'full'); 
    }

    if (ridWa) {
        const sale = findSale(ridWa);
        if (!sale) return;
        const phone = String(sale.customerPhone || "").trim();
        window.open(`https://wa.me/91${phone}?text=${encodeURIComponent(buildBillTextFromSale(sale))}`, "_blank");
    }

    if (ridDel) {
        const pw = prompt("Enter Permission Password to DELETE:");
        if (pw !== "WMAW") { alert("Incorrect Password."); return; }
        if (!confirm(`Delete bill ${ridDel}?`)) return;
        deleteSale(ridDel);
        renderHistoryTable();
    }
});
 

  if (printAllBillsBtn) {
    printAllBillsBtn.addEventListener("click", () => {
      const sales = getSalesData().slice().reverse();
      if (!sales.length) { alert("No bills found."); return; }
      
      const overall = sales.reduce((sum, s) => sum + (Number(s.total) || 0), 0);
      const totalOrders = sales.length;

      const rows = sales.map((s, index) => 
        `<tr>
           <td>${index + 1}</td> 
           <td>${escapeHtml(s.date || "")}</td>
           <td>${escapeHtml(s.time || "")}</td>
           <td>${escapeHtml(s.receiptNo || "")}</td>
           <td>${escapeHtml(s.customerName || "Customer")}</td>
           <td>${escapeHtml(s.customerPhone || "-")}</td>
           <td>${Number(s.itemsCount || 0)}</td>
           <td>${Number(s.total || 0).toFixed(2)}</td>
        </tr>`
      ).join("");

      const html = `
        <div style="text-align:center; font-weight:bold; margin-bottom:10px;">BILL HISTORY REPORT</div>
        <table>
           <thead>
              <tr>
                 <th>S.No</th> 
                 <th>Date</th>
                 <th>Time</th>
                 <th>Order ID</th>
                 <th>Customer</th>
                 <th>Phone</th>
                 <th>Items</th>
                 <th>Total</th>
              </tr>
           </thead>
           <tbody>${rows}</tbody>
        </table>
        <div style="text-align:right; margin-top:10px; font-weight:700;">
           Total Orders: ${totalOrders} <br>
           Overall Total: ₹${overall.toFixed(2)}
        </div>`;
      
      printReceipt("Bill History", html, 'full');
    });
  }

  if (deleteAllBillsBtn) { 
    deleteAllBillsBtn.addEventListener("click", async () => { 
        const pw = prompt("Enter Permission Password to DELETE ALL bills:");
        if (pw !== "WMAW") { alert("Incorrect Password. Access Denied."); playSound('error'); return; }
        
        if (!confirm("⚠️ CRITICAL WARNING: This will delete ALL bills from the Browser AND the Excel file permanently.\n\nAre you sure?")) return; 
        
        try {
            const response = await fetch("http://127.0.0.1:8000/delete-all-bills", {
                method: "POST"
            });
            const data = await response.json();
            
            if (data.status === "error") {
                alert("❌ Excel Error: " + data.message);
                playSound('error');
                return;
            }
        } catch (error) {
            console.error(error);
            alert("❌ Network Error: Is the Python server running?");
            playSound('error');
            return;
        }

        localStorage.removeItem(SALES_KEY); 
        localStorage.removeItem(BOOKING_KEY_REF); // Clear Passed Orders too
        renderHistoryTable(); 
        playSound('delete');
        alert("✅ Success: All bills deleted from Browser and Excel.");
    }); 
  }
  
  if(customDateRange) customDateRange.style.display = 'none';

  if(reportPeriod) {
    reportPeriod.addEventListener("change", () => { 
        if (reportPeriod.value === "custom") {
            customDateRange.classList.remove("hidden");
            customDateRange.style.display = "flex"; 
        } else {
            customDateRange.classList.add("hidden");
            customDateRange.style.display = "none";
        }
    });
  }

  if(generateReportBtn) {
    generateReportBtn.addEventListener("click", () => {
        try {
            const allSales = getSalesData();
            let filteredSales = [];
            
            const today = getTodayDateString(); 
            const cutoffDate = new Date();
    
            if (reportPeriod.value === "custom") {
                const start = reportStartDate.value;
                const end = reportEndDate.value;
                if (!start || !end) { alert("Please select both Start and End dates"); return; }
                filteredSales = allSales.filter(s => s.date >= start && s.date <= end);
            } else if (reportPeriod.value === "today") {
                filteredSales = allSales.filter(s => s.date === today);
            } else if (reportPeriod.value === "month") {
                const currentParts = today.split("-");
                const curYear = currentParts[0];
                const curMonth = currentParts[1];
    
                filteredSales = allSales.filter(s => {
                    if(!s.date) return false;
                    const sParts = s.date.split("-");
                    return sParts[0] === curYear && sParts[1] === curMonth;
                });
            } else if (reportPeriod.value === "3m") {
                cutoffDate.setMonth(cutoffDate.getMonth() - 3);
                const cutoffStr = cutoffDate.toISOString().split("T")[0];
                filteredSales = allSales.filter(s => s.date >= cutoffStr);
            } else if (reportPeriod.value === "6m") {
                cutoffDate.setMonth(cutoffDate.getMonth() - 6);
                const cutoffStr = cutoffDate.toISOString().split("T")[0];
                filteredSales = allSales.filter(s => s.date >= cutoffStr);
            } else if (reportPeriod.value === "year") {
                cutoffDate.setFullYear(cutoffDate.getFullYear() - 1);
                const cutoffStr = cutoffDate.toISOString().split("T")[0];
                filteredSales = allSales.filter(s => s.date >= cutoffStr);
            }
    
            const totalSales = filteredSales.reduce((sum, s) => sum + (Number(s.total)||0), 0);
            const totalOrders = filteredSales.length;
            const avgOrder = totalOrders ? totalSales / totalOrders : 0;
    
            let tCash = 0, tCard = 0, tOnline = 0;
            filteredSales.forEach(s => {
                const mode = (s.paymentMode || "").toLowerCase();
                const total = Number(s.total) || 0;
                
                if(mode.includes("cash")) {
                    tCash += total;
                } else if(mode.includes("card")) {
                    tCard += total;
                } else {
                    tOnline += total;
                }
            });
    
            if(statTotalSales) statTotalSales.textContent = "₹" + totalSales.toFixed(2);
            if(statTotalOrders) statTotalOrders.textContent = totalOrders;
            if(statAvgOrder) statAvgOrder.textContent = "₹" + avgOrder.toFixed(2);
            
            if(statCash) statCash.textContent = "₹" + tCash.toFixed(2);
            if(statCard) statCard.textContent = "₹" + tCard.toFixed(2);
            if(statOnline) statOnline.textContent = "₹" + tOnline.toFixed(2);
    
            const salesByDate = {};
            filteredSales.forEach(s => { 
                if (!salesByDate[s.date]) salesByDate[s.date] = { sales: 0, orders: 0 }; 
                salesByDate[s.date].sales += (Number(s.total)||0); 
                salesByDate[s.date].orders += 1; 
            });
    
            if(reportTableBody) {
                const reportTable = reportTableBody.parentElement;
                if(reportTable) {
                    const headRow = reportTable.querySelector("thead tr");
                    if(headRow && headRow.children.length === 3) {
                        const th = document.createElement("th");
                        th.innerText = "S.No";
                        headRow.insertBefore(th, headRow.children[0]);
                    }
                }
    
                reportTableBody.innerHTML = "";

const sortedDates = Object.keys(salesByDate).sort((a, b) => new Date(b) - new Date(a));

sortedDates.forEach((date, index) => {
    const data = salesByDate[date];

    const tr = document.createElement("tr");
    tr.innerHTML = `
        <td>${index + 1}</td>
        <td>${date}</td>
        <td>${data.orders}</td>
        <td>${data.sales.toFixed(2)}</td>
    `;
    reportTableBody.appendChild(tr);
});

            }
           if (!filteredSales || filteredSales.length === 0) {
    if (reportResults) reportResults.classList.add("hidden");

    if (paymentChartInstance) {
        paymentChartInstance.destroy();
        paymentChartInstance = null;
    }
    if (productsChartInstance) {
        productsChartInstance.destroy();
        productsChartInstance = null;
    }

    const lowCanvas = document.getElementById("lowProductsChart");
    const noSalesCanvas = document.getElementById("noSalesProductsChart");
    if (lowCanvas) lowCanvas.getContext("2d").clearRect(0, 0, lowCanvas.width, lowCanvas.height);
    if (noSalesCanvas) noSalesCanvas.getContext("2d").clearRect(0, 0, noSalesCanvas.width, noSalesCanvas.height);

    alert("No sales found for selected period.");
    return;
}

            if(reportResults) reportResults.classList.remove("hidden");
const reportCharts = document.getElementById("reportCharts");
if (reportCharts) reportCharts.classList.remove("hidden");
renderSalesCharts(filteredSales);
renderTopProductsChart(filteredSales);
renderLowSellingChart(filteredSales);
renderNoSalesChart();



        } catch (err) {
            console.error("Report Error:", err);
            alert("Error generating report: " + err.message);
        }
    });
  }

  if(printReportBtn) {
    printReportBtn.addEventListener("click", () => {
        try {
            const tSales = statTotalSales ? statTotalSales.textContent : "0";
            const tOrders = statTotalOrders ? statTotalOrders.textContent : "0";
            const tAvg = statAvgOrder ? statAvgOrder.textContent : "0";
            const tCashStr = statCash ? statCash.textContent : "0";
            const tCardStr = statCard ? statCard.textContent : "0";
            const tOnlineStr = statOnline ? statOnline.textContent : "0";
            const tableHtml = reportTableBody ? reportTableBody.innerHTML : "";
    
            const html = `
            <div class="summary-stats">
                <div class="stat-box"><span>Total Sales</span><strong>${tSales}</strong></div>
                <div class="stat-box"><span>Orders</span><strong>${tOrders}</strong></div>
                <div class="stat-box"><span>Avg Order</span><strong>${tAvg}</strong></div>
            </div>
            <h5 style="text-align:center; margin:10px 0 5px; text-transform:uppercase;">Payment Breakdown</h5>
            <div class="summary-stats">
                <div class="stat-box"><span>Cash</span><strong>${tCashStr}</strong></div>
                <div class="stat-box"><span>Card</span><strong>${tCardStr}</strong></div>
                <div class="stat-box"><span>Online/UPI</span><strong>${tOnlineStr}</strong></div>
            </div>
            <table><thead><tr><th>S.No</th><th>Date</th><th>Orders</th><th>Sales</th></tr></thead><tbody>${tableHtml}</tbody></table>
            `;
            printReceipt("Sales Report", html, 'full');
        } catch(err) {
            alert("Print Error: " + err.message);
        }
    });
  }
  
 if (whatsappReportBtn) {
    whatsappReportBtn.addEventListener("click", () => {
        const period = reportPeriod.value;
        const tSales = statTotalSales ? statTotalSales.textContent : "₹0.00";
        const tOrders = statTotalOrders ? statTotalOrders.textContent : "0";
        const tCash = statCash ? statCash.textContent : "₹0.00";
        const tCard = statCard ? statCard.textContent : "₹0.00";
        const tOnline = statOnline ? statOnline.textContent : "₹0.00";

        // --- Logic to determine the Date Range String ---
        let rangeLabel = "";
        const now = new Date();
        const todayStr = now.toISOString().split('T')[0];

        if (period === "today") {
            rangeLabel = `Date: ${todayStr}`;
        } else if (period === "custom") {
            const start = document.getElementById("reportStartDate")?.value || "";
            const end = document.getElementById("reportEndDate")?.value || "";
            rangeLabel = `Period: ${start} to ${end}`;
        } else {
            // For month, 3m, 6m, 1y
            // We calculate the start date based on the logic used in generateReportBtn
            let startDate = "";
            if (period === "month") {
                startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
            } else if (period === "3m") {
                let d = new Date(); d.setMonth(d.getMonth() - 3);
                startDate = d.toISOString().split('T')[0];
            } else if (period === "6m") {
                let d = new Date(); d.setMonth(d.getMonth() - 6);
                startDate = d.toISOString().split('T')[0];
            } else if (period === "year") {
                let d = new Date(); d.setFullYear(d.getFullYear() - 1);
                startDate = d.toISOString().split('T')[0];
            }
            rangeLabel = `Period: ${startDate} to ${todayStr}`;
        }

        const msg = `*THE CAKE POINT - SALES REPORT*
━━━━━━━━━━━━━━━━━━━━━━━
*${rangeLabel}*

 *Total Sales:* ${tSales}
 *Total Orders:* ${tOrders}

-----------------------
 *Cash:* ${tCash}
 *Card:* ${tCard}
 *Online:* ${tOnline}
━━━━━━━━━━━━━━━━━━━━━━━`;

        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
    });
}


  if(logoutBtn) {
      logoutBtn.addEventListener("click", () => { sessionStorage.removeItem("tcp_logged_in"); window.location.href = "login.html"; });
  }
  let paymentChartInstance = null;

function renderSalesCharts(filteredSales) {
    const ctx = document.getElementById('paymentModeChart').getContext('2d');
    
    let modes = { Cash: 0, Online: 0, Card: 0 };
    filteredSales.forEach(s => {
        const mode = s.paymentMode || "Other";
        if (mode.includes("Cash")) modes.Cash += Number(s.total);
        else if (mode.includes("Card")) modes.Card += Number(s.total);
        else modes.Online += Number(s.total);
    });

    if (paymentChartInstance) paymentChartInstance.destroy();

    paymentChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Cash', 'Online', 'Card'],
            datasets: [{
                data: [modes.Cash, modes.Online, modes.Card],
                backgroundColor: ['#48bb78', '#4299e1', '#ed8936']
            }]
        },
        options: {
            responsive: true,
            plugins: {
                title: { display: true, text: 'Revenue by Payment Mode' }
            }
        }
    });
}
let productsChartInstance = null;
function renderTopProductsChart(filteredSales) {
    const topEl = document.getElementById('topSellingProduct');
    
    if (!filteredSales || filteredSales.length === 0) {
        if (topEl) topEl.innerText = "—";
        return;
    }

    const canvas = document.getElementById('topProductsChart');
    if (!canvas) return;

    const productMap = {};

    // Aggregate product quantities correctly
// Inside the filteredSales.forEach loop in both functions:
filteredSales.forEach(sale => {
    const items = sale.items || [];
    items.forEach(item => {
        const name = item.name || "Unknown";
        
        // ⭐ NEW: SKIP "Due Payment" entries so they don't show in Top/Less selling
        if (name.includes("Due Payment")) return; 

        const qty = Number(item.qty) || 1;
        productMap[name] = (productMap[name] || 0) + qty;
    });
});

    const sortedProducts = Object.entries(productMap)
        .sort((a, b) => b[1] - a[1]);

    // ✅ Update Dashboard Card: Top Selling
    if (topEl && sortedProducts.length > 0) {
        topEl.innerText = `${sortedProducts[0][0]} (${sortedProducts[0][1]})`;
    }

    const top10 = sortedProducts.slice(0, 10);
    const labels = top10.map(p => p[0]);
    const data = top10.map(p => p[1]);

    if (window.productsChartInstance) window.productsChartInstance.destroy();

    window.productsChartInstance = new Chart(canvas, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Qty Sold',
                data: data,
                backgroundColor: '#ff6a88'
            }]
        },
        options: {
            responsive: true,
            plugins: {
                title: { display: true, text: 'Top 10 Selling Products' },
                legend: { display: false }
            },
            scales: { y: { beginAtZero: true } }
        }
    });
}

function renderLowSellingChart(filteredSales) {
    const lessEl = document.getElementById('lessSellingProduct');
    const canvas = document.getElementById('lowProductsChart');
    
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    if (window.lowProductsChartInstance) {
        window.lowProductsChartInstance.destroy();
        window.lowProductsChartInstance = null;
    }

    if (!filteredSales || filteredSales.length === 0) {
        if (lessEl) lessEl.innerText = "—";
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
    }

    const productCounts = {};
    filteredSales.forEach(sale => {
        const items = sale.items || [];
        items.forEach(item => {
            const name = item.name || "Unknown";
            
            // ⭐ FIX: Skip "Due Payment" so it doesn't show in analytics
            if (name.includes("Due Payment")) return;

            const qty = Number(item.qty) || 0;
            if (qty > 0) {
                productCounts[name] = (productCounts[name] || 0) + qty;
            }
        });
    });

    const sortedLow = Object.entries(productCounts)
        .sort((a, b) => a[1] - b[1]);

    if (lessEl && sortedLow.length > 0) {
        lessEl.innerText = `${sortedLow[0][0]} (${sortedLow[0][1]})`;
    }

    const low5 = sortedLow.slice(0, 5);
    const labels = low5.map(p => p[0]);
    const data = low5.map(p => p[1]);

    window.lowProductsChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Low Selling Products',
                data: data,
                backgroundColor: '#a0aec0'
            }]
        },
        options: {
            plugins: { title: { display: true, text: '5 Low Selling Products' } },
            scales: { y: { beginAtZero: true } }
        }
    });
}
function renderNoSalesChart() {
    const canvas = document.getElementById('noSalesProductsChart');
    if (!canvas) return;

    const soldProducts = {};
    const allSales = getSalesData();

    allSales.forEach(sale => {
        if (!sale.items) return;
        sale.items.forEach(item => {
            soldProducts[item.name] = true;
        });
    });

    const allProducts = JSON.parse(localStorage.getItem(PRODUCTS_KEY) || "[]");

    const noSales = allProducts.filter(p => !soldProducts[p.name]).slice(0, 10);

    const labels = noSales.map(p => p.name);
    const data = labels.map(() => 0);

    new Chart(canvas, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'No Sales (0 Sold)',
                data: data,
                backgroundColor: '#fed7d7'
            }]
        },
        options: {
            plugins: { title: { display: true, text: 'No Sales Products' } },
            scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }
        }
    });
}

  // --- NEW: VOICE RECOGNITION BLOCK ---
  const voiceBtn = document.createElement('button');
  voiceBtn.id = 'voiceBtn';
  voiceBtn.className = 'btn secondary-btn tiny-btn';
  voiceBtn.style.marginLeft = '10px';
  voiceBtn.innerHTML = '🎙️ Voice';
  voiceBtn.title = "Say 'Add [Product Name]'";
  
  const searchContainer = document.querySelector('.cart-header');
  if (searchContainer) searchContainer.appendChild(voiceBtn);

  if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
      recognition.continuous = false;
      recognition.lang = 'en-IN';

      voiceBtn.onclick = () => {
          recognition.start();
          showAnimatedToast("Listening...", "success");
          voiceBtn.style.background = "#ff6a88";
          voiceBtn.style.color = "#fff";
      };

      recognition.onresult = (event) => {
          const command = event.results[0][0].transcript.toLowerCase();
          console.log("Voice Command:", command);
          voiceBtn.style.background = "";
          voiceBtn.style.color = "";

          const cleanName = command.replace(/add|please|item|give me|i want/g, "").trim();

          const found = products.find(p => cleanName.includes(p.name.toLowerCase()) || p.name.toLowerCase().includes(cleanName));

          if (found) {
              window.addToCart(found);
              showAnimatedToast(`Added ${found.name}`, "success");
          } else {
              showAnimatedToast("Could not find '" + cleanName + "'", "error");
          }
      };

      recognition.onerror = () => {
          voiceBtn.style.background = "";
          voiceBtn.style.color = "";
          showAnimatedToast("Voice error. Try again.", "error");
      };
      
      recognition.onend = () => {
          voiceBtn.style.background = "";
          voiceBtn.style.color = "";
      };
  } else {
      voiceBtn.style.display = 'none';
  }

})();

async function sendToExcelBackend(billData) {
    try {
        await fetch("http://127.0.0.1:8000/save-bill", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                receiptNo: billData.receiptNo,
                date: billData.date,
                customerName: billData.customerName,
                customerPhone: billData.customerPhone || "",
                total: parseFloat(billData.total),
                paymentMode: billData.paymentMode
            })
        });
    } catch (error) {
        console.error("Excel Sync Failed:", error);
    }
}

async function deleteFromExcelBackend(receiptNo) {
    try {
        const response = await fetch("http://127.0.0.1:8000/delete-bill", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ receiptNo: receiptNo })
        });
        
        const data = await response.json();
        
        if (data.status === "error") {
            alert("⚠️ Excel Error: " + data.message);
            console.error(data.message);
        } else {
            console.log("Deleted from Excel successfully");
        }
    } catch (error) {
        console.error("Network Error:", error);
        alert("⚠️ Connection Error: Is the Python server running?");
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if(typeof flatpickr !== 'undefined') {
        const reportStart = document.getElementById('reportStartDate');
        const reportEnd = document.getElementById('reportEndDate');
        
        const config = {
            dateFormat: "Y-m-d",
            disableMobile: "true",
            onDayCreate: function(dObj, dStr, fp, dayElem) {
                if (dayElem.classList.contains("prevMonthDay") || dayElem.classList.contains("nextMonthDay")) {
                    dayElem.style.visibility = "hidden";
                }
                
                if (dayElem.dateObj.getDay() === 0 || dayElem.dateObj.getDay() === 6) {
                    dayElem.classList.add("weekend-highlight");
                }
            }
        };

        if(reportStart) flatpickr(reportStart, config);
        if(reportEnd) flatpickr(reportEnd, config);
    }
});


function runFlyingAnimation(sourceImg) {
    const cartTarget = document.querySelector(".cart-container");
    if (!cartTarget || !sourceImg) return;

    const flyImg = sourceImg.cloneNode();
    
    const startRect = sourceImg.getBoundingClientRect();
    const endRect = cartTarget.getBoundingClientRect();

    flyImg.style.position = "fixed";
    flyImg.style.left = startRect.left + "px";
    flyImg.style.top = startRect.top + "px";
    flyImg.style.width = startRect.width + "px";
    flyImg.style.height = startRect.height + "px";
    flyImg.style.zIndex = "9999";
    flyImg.style.borderRadius = "10px";
    flyImg.style.pointerEvents = "none";
    flyImg.style.transition = "all 0.6s cubic-bezier(0.2, 1, 0.3, 1)"; 

    document.body.appendChild(flyImg);

    requestAnimationFrame(() => {
        flyImg.style.left = (endRect.left + endRect.width / 2 - 25) + "px"; 
        flyImg.style.top = (endRect.top + endRect.height / 2 - 25) + "px";  
        flyImg.style.width = "50px"; 
        flyImg.style.height = "50px";
        flyImg.style.opacity = "0.7";
        flyImg.style.transform = "rotate(360deg)"; 
    });

    setTimeout(() => {
        flyImg.remove();
        cartTarget.classList.add("cart-shake");
        setTimeout(() => cartTarget.classList.remove("cart-shake"), 300);
    }, 600); 
}

function showAnimatedToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `custom-toast ${type === "error" ? "error" : ""}`;
    
    const icon = type === "error" ? "⚠️" : "✅";
    
    toast.innerHTML = `
        <span class="custom-toast-icon">${icon}</span>
        <span class="custom-toast-text">${message}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = "toastSlideOut 0.3s forwards";
        setTimeout(() => {
            if(toast.parentElement) toast.remove();
        }, 300);
    }, 3000);
}
/* ================= HISTORY FILTER & PRINT ENGINE ================= */

function printFilteredHistory() {

    const period = document.getElementById('historyPeriod').value;
    const history = JSON.parse(localStorage.getItem(SALES_KEY) || "[]");

    const now = new Date();
    let startDate = new Date();
    let endDate = new Date();

    if (period === 'today') {
        startDate.setHours(0,0,0,0);
    }

    else if (period === 'month') {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    else if (period === '3m') {
        startDate.setMonth(now.getMonth()-3);
    }

    else if (period === '6m') {
        startDate.setMonth(now.getMonth()-6);
    }

    else if (period === '1y') {
        startDate.setFullYear(now.getFullYear()-1);
    }

    else if (period === 'custom') {

        const picker = document.getElementById('customDateRange')._flatpickr;
        const range = picker.selectedDates;

        if(range.length < 2){
            alert("Please select start and end date");
            return;
        }

        startDate = range[0];
        endDate = range[1];
        endDate.setHours(23,59,59,999);
    }

    const filtered = history.filter(item => {

        const itemDate = new Date(item.date);

        if(period === "custom"){
            return itemDate >= startDate && itemDate <= endDate;
        }

        return itemDate >= startDate;
    });

    if(filtered.length === 0){
        alert("No records found for selected period");
        return;
    }

    generateHistoryPrintReport(filtered,period);
}



function printFilteredReport() {

    const period = document.getElementById('historyPeriod').value;
  const searchInput = document.getElementById('historySearch');
const searchTerm = searchInput ? searchInput.value.toLowerCase() : "";

    const history = JSON.parse(localStorage.getItem("tcp_sales_history_v1") || "[]");

    const now = new Date();
    let startDate = new Date();
    let endDate = new Date();

    if (period === 'today') {
        startDate.setHours(0,0,0,0);
    }

    else if (period === 'month') {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    else if (period === '3m') {
        startDate.setMonth(now.getMonth()-3);
    }

    else if (period === '6m') {
        startDate.setMonth(now.getMonth()-6);
    }

    else if (period === '1y') {
        startDate.setFullYear(now.getFullYear()-1);
    }

    else if (period === 'custom') {

        const picker = document.getElementById('customDateRange')._flatpickr;
        const range = picker.selectedDates;

        if(range.length < 2){
            alert("Please select start and end date");
            return;
        }

        startDate = range[0];
        endDate = range[1];
        endDate.setHours(23,59,59,999);
    }


    /* ---------- FILTER DATA ---------- */

    let filteredBills = history.filter(item => {

        const itemDate = new Date(item.date);

        let isInDateRange = false;

        if(period === "all"){
            isInDateRange = true;
        }

        else if(period === "custom"){
            isInDateRange = itemDate >= startDate && itemDate <= endDate;
        }

        else{
            isInDateRange = itemDate >= startDate;
        }

        const name = (item.customerName || "").toLowerCase();
        const receipt = (item.receiptNo || "").toLowerCase();

        const matchesSearch =
            name.includes(searchTerm) ||
            receipt.includes(searchTerm);

        return isInDateRange && matchesSearch;
    });


    filteredBills = filteredBills.reverse();

    if(filteredBills.length === 0){
        alert("No records found for selected filters");
        return;
    }


    /* ---------- BUILD TABLE ---------- */

    let rows = "";
    let totalAmount = 0;

    filteredBills.forEach((bill,i)=>{

        totalAmount += Number(bill.total);

        rows += `
        <tr>
            <td>${i+1}</td>
            <td>${bill.date}</td>
            <td>${bill.receiptNo}</td>
            <td>${bill.customerName || ""}</td>
            <td>${bill.customerPhone || ""}</td>
            <td>₹${Number(bill.total).toFixed(2)}</td>
        </tr>`;
    });



    /* ---------- PRINT WINDOW ---------- */

    const win = window.open('', '', 'width=900,height=700');

    const htmlContent = `

<html>
<head>

<title>Filtered Report</title>

<style>

@page { size:A4; margin:12mm; }

body{
font-family:Arial;
margin:0;
padding:0 10mm;
}

.page-border{
position:fixed;
top:0;
left:0;
right:0;
bottom:0;
border:3px solid black;
z-index:-1;
}

table{
width:100%;
border-collapse:collapse;
}

thead{display:table-header-group;}
tfoot{display:table-footer-group;}

tr{page-break-inside:avoid;}

th,td{
border:1px solid black;
padding:8px 6px;
text-align:center;
}

.real-header th{
border-top:2px solid black;
background:#f9f9f9;
}

.header-content{
text-align:center;
padding-top:15mm;
}

.footer-content{
text-align:right;
padding-bottom:15mm;
font-size:16px;
margin-top:20px;
}

</style>

</head>

<body>

<div class="page-border"></div>

<div class="header-content">

<img src="logo.jpg" width="120"><br>

<h2>THE CAKE POINT</h2>

Anna Nagar, Chennai - 600040<br>
Ph: 9884099748<br>
Instagram: @thecakepoint_india

<hr>

<h3>BILL HISTORY REPORT (${period.toUpperCase()})</h3>

</div>


<table>

<thead>

<tr class="real-header">
<th>S.No</th>
<th>Date</th>
<th>Order ID</th>
<th>Customer</th>
<th>Phone</th>
<th>Total</th>
</tr>

</thead>

<tbody>

${rows}

</tbody>

</table>


<div class="footer-content">

<hr>

<strong>Total Orders :</strong> ${filteredBills.length}<br>

<strong>Overall Total :</strong> ₹${totalAmount.toLocaleString('en-IN',{minimumFractionDigits:2})}

</div>

</body>

</html>
`;

    win.document.write(htmlContent);
    win.document.close();

    win.onload = function(){
        win.focus();
        win.print();
    };

}
// ==========================================
// SOUND ENGINE (Synthesizer)
// ==========================================
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let soundEnabled = true;

function playSound(type) {
    if (!soundEnabled) return;
    if (audioCtx.state === 'suspended') audioCtx.resume(); 

    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    const now = audioCtx.currentTime;

    if (type === 'pop') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(1200, now + 0.1);
        gainNode.gain.setValueAtTime(0.3, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
    } 
    else if (type === 'success') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(1200, now);
        osc.frequency.setValueAtTime(1600, now + 0.1);
        gainNode.gain.setValueAtTime(0.1, now);
        gainNode.gain.linearRampToValueAtTime(0.1, now + 0.1);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
        osc.start(now);
        osc.stop(now + 0.5);
    }
   else if (type === 'delete') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, now); 
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.05); 
        gainNode.gain.setValueAtTime(0.3, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
        osc.start(now);
        osc.stop(now + 0.05);
    }
    else if (type === 'error') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(100, now);
        gainNode.gain.setValueAtTime(0.2, now);
        gainNode.gain.linearRampToValueAtTime(0.01, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
    }
}
