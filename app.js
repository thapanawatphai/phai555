// ==========================================
// จำลองฐานข้อมูล 5 ฐานตาม DFD Level 0
// D1: db_products (ข้อมูลสินค้า)
// D2: db_sales (ข้อมูลการขายและใบเสร็จ)
// D3: db_members (ข้อมูลสมาชิก)
// D4: db_purchases (ข้อมูลการสั่งซื้อและรับสินค้า)
// D5: db_employees (ข้อมูลพนักงานและสิทธิ์การใช้งาน)
// ==========================================

const defaultProducts = [
    { id: 'P001', name: 'น้ำดื่มบริสุทธิ์ ขนาด 600 มล.', price: 7, stock: 50 },
    { id: 'P002', name: 'ขนมปังแซนด์วิชไส้ครีมวานิลลา', price: 15, stock: 20 },
    { id: 'P003', name: 'กาแฟปรุงสำเร็จพร้อมดื่ม เอสเปรสโซ่', price: 18, stock: 8 },
    { id: 'P004', name: 'บะหมี่กึ่งสำเร็จรูป รสต้มยำกุ้งน้ำข้น', price: 10, stock: 35 }
];

const defaultMembers = [
    { id: 'M001', name: 'นายสมชาย ใจดี (สมาชิกทั่วไป)', phone: '0812345678', points: 120 },
    { id: 'M002', name: 'นางสาวสมหญิง รักเรียน', phone: '0898765432', points: 50 }
];

const defaultEmployees = [
    { id: 'E001', name: 'นางสาวพิมพ์ใจ ขยันงาน', username: 'cashier01', password: '1234', role: 'Cashier' },
    { id: 'E002', name: 'นายธนากร บริหารดี', username: 'manager', password: 'admin', role: 'Manager' }
];

let db_products = JSON.parse(localStorage.getItem('D1_products')) || defaultProducts;
let db_sales = JSON.parse(localStorage.getItem('D2_sales')) || [];
let db_members = JSON.parse(localStorage.getItem('D3_members')) || defaultMembers;
let db_purchases = JSON.parse(localStorage.getItem('D4_purchases')) || [];
let db_employees = JSON.parse(localStorage.getItem('D5_employees')) || defaultEmployees;

let currentUser = JSON.parse(sessionStorage.getItem('loggedInUser')) || null;
let cart = [];

// ==========================================
// ระบบ Login / Logout และการจัดการสิทธิ์
// ==========================================
function handleLogin(event) {
    event.preventDefault();
    const userInput = document.getElementById('login-username').value.trim();
    const passInput = document.getElementById('login-password').value.trim();
    const errorEl = document.getElementById('login-error');

    const foundUser = db_employees.find(e => e.username === userInput && e.password === passInput);
    if (!foundUser) {
        errorEl.classList.remove('hidden');
        return;
    }

    errorEl.classList.add('hidden');
    currentUser = foundUser;
    sessionStorage.setItem('loggedInUser', JSON.stringify(foundUser));
    document.getElementById('login-username').value = '';
    document.getElementById('login-password').value = '';
    initSession();
}

function handleLogout() {
    currentUser = null;
    cart = [];
    sessionStorage.removeItem('loggedInUser');
    document.getElementById('app-container').classList.add('hidden');
    document.getElementById('login-screen').classList.remove('hidden');
}

function initSession() {
    if (!currentUser) {
        document.getElementById('login-screen').classList.remove('hidden');
        document.getElementById('app-container').classList.add('hidden');
        return;
    }

    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('app-container').classList.remove('hidden');

    document.getElementById('current-user-name').innerText = currentUser.name;
    document.getElementById('current-user-role').innerText =
        currentUser.role === 'Manager' ? 'ผู้จัดการร้าน (Store Manager)' : 'พนักงานขาย / แคชเชียร์ (Cashier)';

    // จำกัดสิทธิ์เมนู 5.0 เฉพาะผู้จัดการร้าน
    document.querySelectorAll('.manager-only').forEach(el => {
        el.style.display = currentUser.role === 'Manager' ? 'inline-block' : 'none';
    });

    // รีเซ็ตกลับไปหน้า POS เสมอเมื่อเข้าสู่ระบบใหม่
    openTab('pos', document.querySelector('.tab-btn[data-tab="pos"]'));
}

// ==========================================
// ระบบ Marquee ข้อความยาวเกินช่อง
// ==========================================
function marqueeCell(text) {
    return `<div class="marquee-wrap"><span class="marquee-text">${text}</span></div>`;
}

function applySmartMarquee() {
    requestAnimationFrame(() => {
        document.querySelectorAll('.marquee-wrap').forEach(wrap => {
            const span = wrap.querySelector('.marquee-text');
            if (!span) return;
            span.classList.remove('is-overflow');
            const diff = span.scrollWidth - wrap.clientWidth;
            if (diff > 2) {
                span.classList.add('is-overflow');
                span.style.setProperty('--scroll-dist', `-${diff + 8}px`);
            }
        });
    });
}

window.addEventListener('resize', applySmartMarquee);

function saveDatabases() {
    localStorage.setItem('D1_products', JSON.stringify(db_products));
    localStorage.setItem('D2_sales', JSON.stringify(db_sales));
    localStorage.setItem('D3_members', JSON.stringify(db_members));
    localStorage.setItem('D4_purchases', JSON.stringify(db_purchases));
    localStorage.setItem('D5_employees', JSON.stringify(db_employees));
    renderAll();
}

function openTab(tabId, btnElement) {
    if (tabId === 'reports' && currentUser?.role !== 'Manager') {
        return alert('เฉพาะผู้จัดการร้านเท่านั้นที่สามารถเข้าดูรายงานสรุปได้');
    }
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    if (btnElement) btnElement.classList.add('active');
    renderAll();
}

// --- Process 1.0: ขายสินค้า ---
function addToCart(productId) {
    const product = db_products.find(p => p.id === productId);
    if (!product || product.stock <= 0) return alert('สินค้าหมดสต็อก!');

    const existing = cart.find(item => item.id === productId);
    if (existing) {
        if (existing.qty + 1 > product.stock) return alert('สินค้าในคลังไม่พอ!');
        existing.qty++;
    } else {
        cart.push({ id: product.id, name: product.name, price: product.price, qty: 1 });
    }
    renderCart();
}

function removeFromCart(index) {
    cart.splice(index, 1);
    renderCart();
}

function renderCart() {
    const tbody = document.getElementById('cart-items');
    tbody.innerHTML = '';
    let subtotal = 0;

    cart.forEach((item, index) => {
        const total = item.price * item.qty;
        subtotal += total;
        tbody.innerHTML += `
            <tr>
                <td style="width: 46%;">${marqueeCell(item.name)}</td>
                <td style="width: 18%;">${item.qty}</td>
                <td style="width: 22%;">${total} ฿</td>
                <td style="width: 14%;"><button class="btn-sm" onclick="removeFromCart(${index})">ลบ</button></td>
            </tr>`;
    });

    const phone = document.getElementById('pos-member-phone').value.trim();
    const member = db_members.find(m => m.phone === phone);
    const discount = member ? Math.floor(subtotal * 0.05) : 0;
    const netTotal = subtotal - discount;

    document.getElementById('cart-subtotal').innerText = subtotal;
    document.getElementById('cart-discount').innerText = discount;
    document.getElementById('cart-total').innerText = netTotal;
    applySmartMarquee();
}

document.getElementById('pos-member-phone').addEventListener('input', renderCart);

function checkout() {
    if (cart.length === 0) return alert('กรุณาเลือกสินค้าก่อนชำระเงิน');
    const netTotal = parseFloat(document.getElementById('cart-total').innerText);
    const cash = parseFloat(document.getElementById('cash-received').value);

    if (isNaN(cash) || cash < netTotal) return alert('จำนวนเงินสดไม่เพียงพอ!');

    const change = cash - netTotal;
    const phone = document.getElementById('pos-member-phone').value.trim();
    const member = db_members.find(m => m.phone === phone);

    cart.forEach(item => {
        const prod = db_products.find(p => p.id === item.id);
        if (prod) prod.stock -= item.qty;
    });

    let earnedPoints = 0;
    if (member) {
        earnedPoints = Math.floor(netTotal / 10);
        member.points += earnedPoints;
    }

    const receiptId = 'INV-' + Date.now().toString().slice(-6);
    const saleRecord = {
        id: receiptId,
        date: new Date().toLocaleString('th-TH'),
        cashierName: currentUser ? currentUser.name : 'ไม่ระบุ',
        memberName: member ? member.name : 'ลูกค้าทั่วไป',
        items: cart.map(c => `${c.name} x${c.qty}`).join(', '),
        total: netTotal
    };
    db_sales.unshift(saleRecord);

    const receiptDiv = document.getElementById('receipt-output');
    receiptDiv.classList.remove('hidden');
    receiptDiv.innerText = `=== ใบเสร็จรับเงิน (${receiptId}) ===
วันที่: ${saleRecord.date}
พนักงานขาย: ${saleRecord.cashierName}
ลูกค้า: ${saleRecord.memberName}
----------------------------------
${cart.map(c => `${c.name} (${c.qty} x ${c.price}) = ${c.qty * c.price} บ.`).join('\n')}
----------------------------------
ยอดสุทธิ: ${netTotal} บาท
รับเงินสด: ${cash} บาท | เงินทอน: ${change} บาท
${member ? `ได้รับแต้มสะสม: +${earnedPoints} แต้ม (รวม ${member.points} แต้ม)` : ''}
ขอบคุณที่ใช้บริการ`;

    cart = [];
    document.getElementById('cash-received').value = '';
    saveDatabases();
}

// --- Process 2.0: จัดการคลังสินค้า (D1) ---
function addProduct() {
    const id = document.getElementById('prod-id').value.trim();
    const name = document.getElementById('prod-name').value.trim();
    const price = parseFloat(document.getElementById('prod-price').value);
    const stock = parseInt(document.getElementById('prod-stock').value);

    if (!id || !name || isNaN(price) || isNaN(stock)) return alert('กรุณากรอกข้อมูลให้ครบ');
    if (db_products.some(p => p.id === id)) return alert('รหัสสินค้านี้มีอยู่แล้ว');

    db_products.push({ id, name, price, stock });
    document.getElementById('prod-id').value = '';
    document.getElementById('prod-name').value = '';
    document.getElementById('prod-price').value = '';
    document.getElementById('prod-stock').value = '';
    saveDatabases();
}

// --- Process 3.0: สมาชิก (D3) ---
function addMember() {
    const name = document.getElementById('mem-name').value.trim();
    const phone = document.getElementById('mem-phone').value.trim();
    if (!name || !phone) return alert('กรุณากรอกชื่อและเบอร์โทร');

    const id = 'M' + String(db_members.length + 1).padStart(3, '0');
    db_members.push({ id, name, phone, points: 0 });
    document.getElementById('mem-name').value = '';
    document.getElementById('mem-phone').value = '';
    saveDatabases();
}

// --- Process 4.0: สั่งซื้อและรับสินค้า (D4) ---
function createPO() {
    const prodId = document.getElementById('po-product').value;
    const supplier = document.getElementById('po-supplier').value.trim();
    const qty = parseInt(document.getElementById('po-qty').value);

    if (!prodId || !supplier || isNaN(qty) || qty <= 0) return alert('กรุณากรอกข้อมูลสั่งซื้อให้ครบ');

    const prod = db_products.find(p => p.id === prodId);
    prod.stock += qty;

    const poId = 'PO-' + Date.now().toString().slice(-5);
    db_purchases.unshift({
        id: poId,
        date: new Date().toLocaleDateString('th-TH'),
        supplier: supplier,
        productName: prod.name,
        qty: qty
    });

    document.getElementById('po-supplier').value = '';
    document.getElementById('po-qty').value = '';
    alert(`บันทึกใบสั่งซื้อ ${poId} และเพิ่มสต็อก ${prod.name} จำนวน ${qty} ชิ้นเรียบร้อย`);
    saveDatabases();
}

// --- จัดการพนักงาน (D5 - เฉพาะผู้จัดการ) ---
function addEmployee() {
    const name = document.getElementById('emp-name').value.trim();
    const username = document.getElementById('emp-user').value.trim();
    const password = document.getElementById('emp-pass').value.trim();
    const role = document.getElementById('emp-role').value;

    if (!name || !username || !password) return alert('กรุณากรอกข้อมูลพนักงานให้ครบ');
    if (db_employees.some(e => e.username === username)) return alert('Username นี้มีผู้ใช้งานแล้ว');

    const id = 'E' + String(db_employees.length + 1).padStart(3, '0');
    db_employees.push({ id, name, username, password, role });

    document.getElementById('emp-name').value = '';
    document.getElementById('emp-user').value = '';
    document.getElementById('emp-pass').value = '';
    saveDatabases();
}

function deleteEmployee(empId) {
    if (empId === currentUser?.id) return alert('ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้');
    if (confirm('ยืนยันการลบบัญชีพนักงานนี้หรือไม่?')) {
        db_employees = db_employees.filter(e => e.id !== empId);
        saveDatabases();
    }
}

// --- แสดงผลข้อมูลทั้งหมด ---
function renderAll() {
    // 1. หน้า POS
    const posList = document.getElementById('pos-product-list');
    posList.innerHTML = db_products.map(p => `
        <div class="product-item" onclick="addToCart('${p.id}')">
            <h4>${marqueeCell(p.name)}</h4>
            <p>ราคา: <strong>${p.price} บ.</strong></p>
            <p>คงเหลือ: ${p.stock} ชิ้น</p>
        </div>`).join('');
    renderCart();

    // 2. หน้าคลังสินค้า (D1)
    const invTable = document.getElementById('inventory-table');
    invTable.innerHTML = db_products.map(p => `
        <tr>
            <td>${p.id}</td>
            <td>${marqueeCell(p.name)}</td>
            <td>${p.price} บาท</td>
            <td>${p.stock}</td>
            <td>${p.stock < 10 ? '<span class="badge-low">ใกล้หมด</span>' : '<span class="badge-ok">ปกติ</span>'}</td>
        </tr>`).join('');

    // 3. หน้าสมาชิก (D3)
    const memTable = document.getElementById('member-table');
    memTable.innerHTML = db_members.map(m => `
        <tr>
            <td>${m.id}</td>
            <td>${marqueeCell(m.name)}</td>
            <td>${m.phone}</td>
            <td>${m.points} แต้ม</td>
        </tr>`).join('');

    // 4. หน้าสั่งซื้อ (D4)
    const poSelect = document.getElementById('po-product');
    poSelect.innerHTML = db_products.map(p => `<option value="${p.id}">${p.id} - ${p.name} (เหลือ ${p.stock})</option>`).join('');

    const poTable = document.getElementById('po-table');
    poTable.innerHTML = db_purchases.map(po => `
        <tr>
            <td>${po.id}</td>
            <td>${po.date}</td>
            <td>${marqueeCell(po.supplier)}</td>
            <td>${marqueeCell(po.productName)}</td>
            <td>+${po.qty}</td>
        </tr>`).join('');

    // 5. หน้ารายงาน (D2) และพนักงาน (D5)
    const totalSales = db_sales.reduce((sum, s) => sum + s.total, 0);
    const lowStockCount = db_products.filter(p => p.stock < 10).length;
    document.getElementById('rep-total-sales').innerText = totalSales.toLocaleString() + ' บาท';
    document.getElementById('rep-total-bills').innerText = db_sales.length + ' บิล';
    document.getElementById('rep-low-stock').innerText = lowStockCount + ' รายการ';

    const salesTable = document.getElementById('sales-table');
    salesTable.innerHTML = db_sales.map(s => `
        <tr>
            <td>${s.id}</td>
            <td>${marqueeCell(s.date)}</td>
            <td>${marqueeCell(s.cashierName || '-')}</td>
            <td>${marqueeCell(s.memberName)}</td>
            <td>${marqueeCell(s.items)}</td>
            <td>${s.total} บาท</td>
        </tr>`).join('');

    const empTable = document.getElementById('employee-table');
    if (empTable) {
        empTable.innerHTML = db_employees.map(e => `
            <tr>
                <td>${e.id}</td>
                <td>${marqueeCell(e.name)}</td>
                <td>${e.username}</td>
                <td>${e.role === 'Manager' ? 'ผู้จัดการร้าน' : 'แคชเชียร์'}</td>
                <td><button class="btn-sm" onclick="deleteEmployee('${e.id}')">ลบ</button></td>
            </tr>`).join('');
    }

    applySmartMarquee();
}

function resetDatabase() {
    if (confirm('ต้องการล้างข้อมูลทั้งหมดและกลับเป็นค่าเริ่มต้นหรือไม่?')) {
        localStorage.clear();
        sessionStorage.clear();
        location.reload();
    }
}

initSession();