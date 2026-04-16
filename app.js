// ============================================================
// AUTO FACU & MARI - CONTROL DE GASTOS 50/50
// Firebase-powered shared expense tracker
// ============================================================

// Firebase Configuration - reusing existing project with separate path
const firebaseConfig = {
    apiKey: "AIzaSyDyGDJ3psBqOvx_Hrq7acHboxxT53iEzU8",
    authDomain: "obra-bayon-pff.firebaseapp.com",
    databaseURL: "https://obra-bayon-pff-default-rtdb.firebaseio.com",
    projectId: "obra-bayon-pff",
    storageBucket: "obra-bayon-pff.firebasestorage.app",
    messagingSenderId: "45558782521",
    appId: "1:45558782521:web:d5da8b239f9f1148e28be8"
};

// ============================================================
// STATE
// ============================================================
let entries = [];
let sortField = 'fecha';
let sortAsc = false;
let db = null;
let firebaseReady = false;

// ============================================================
// CATEGORY DEFINITIONS
// ============================================================
const CATEGORIES = {
    'compra': { label: 'Compra', icon: '🚗', color: 'compra' },
    'sellado': { label: 'Sellado', icon: '📄', color: 'sellado' },
    'cuota-prestamo': { label: 'Cuota Préstamo', icon: '🏦', color: 'cuota-prestamo' },
    'cuota-tarjeta': { label: 'Cuota Tarjeta', icon: '💳', color: 'cuota-tarjeta' },
    'patente': { label: 'Patente', icon: '🏛️', color: 'patente' },
    'seguro': { label: 'Seguro', icon: '🛡️', color: 'seguro' },
    'combustible': { label: 'Combustible', icon: '⛽', color: 'combustible' },
    'mantenimiento': { label: 'Mantenimiento', icon: '🔧', color: 'mantenimiento' },
    'transferencia': { label: 'Transferencia', icon: '🔄', color: 'transferencia' },
    'otro': { label: 'Otro', icon: '📋', color: 'otro' }
};

// ============================================================
// INITIALIZATION
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    initFirebase();
});

function initFirebase() {
    if (!firebaseConfig.databaseURL) {
        console.log('Firebase not configured. Using local data.');
        loadLocalData();
        updateSyncStatus(false);
        return;
    }
    
    try {
        // Check if already initialized
        if (!firebase.apps.length) {
            firebase.initializeApp(firebaseConfig);
        }
        db = firebase.database();
        firebaseReady = true;
        
        // Listen for entries under /auto/ path
        db.ref('auto/entries').on('value', (snapshot) => {
            const data = snapshot.val();
            if (data) {
                entries = Object.keys(data).map(key => ({
                    _key: key,
                    ...data[key]
                }));
            } else {
                // First time: seed with initial data
                seedFirebase();
                return;
            }
            renderAll();
            updateSyncStatus(true);
        });
        
        db.ref('.info/connected').on('value', (snap) => {
            updateSyncStatus(snap.val() === true);
        });
        
    } catch (e) {
        console.error('Firebase error:', e);
        loadLocalData();
        updateSyncStatus(false);
    }
}

function seedFirebase() {
    if (!db || !INITIAL_DATA) return;
    
    const batch = {};
    INITIAL_DATA.forEach(entry => {
        const key = 'a_' + String(entry.id).padStart(4, '0');
        batch[key] = {
            id: entry.id,
            fecha: entry.fecha,
            descripcion: entry.descripcion,
            quienPago: entry.quienPago,
            monto: entry.monto,
            categoria: entry.categoria,
            notas: entry.notas || ''
        };
    });
    
    // Also save installment plans config
    db.ref('auto/installments').set(INSTALLMENT_PLANS);
    
    db.ref('auto/entries').set(batch).then(() => {
        console.log('Firebase seeded with', Object.keys(batch).length, 'entries');
    });
}

function loadLocalData() {
    if (typeof INITIAL_DATA !== 'undefined') {
        entries = INITIAL_DATA.map(e => ({...e}));
    }
    
    const stored = localStorage.getItem('auto_extra_entries');
    if (stored) {
        entries = entries.concat(JSON.parse(stored));
    }
    
    renderAll();
}

function updateSyncStatus(connected) {
    const el = document.getElementById('lastSync');
    const dot = el.querySelector('.sync-dot');
    const text = el.querySelector('span:last-child');
    
    if (connected) {
        dot.classList.add('connected');
        text.textContent = 'En vivo';
    } else if (firebaseConfig.databaseURL) {
        dot.classList.remove('connected');
        text.textContent = 'Sin conexión';
    } else {
        dot.classList.remove('connected');
        text.textContent = 'Modo local';
    }
}

// ============================================================
// RENDERING
// ============================================================
function renderAll() {
    renderBalanceCards();
    renderInstallments();
    renderTable();
    renderBreakdown();
}

function renderBalanceCards() {
    const totals = calculateTotals();
    const container = document.getElementById('balanceCards');
    const totalBadge = document.getElementById('totalBadge');
    
    totalBadge.textContent = `Total Gastos: $${formatNumber(totals.totalGastos)}`;
    
    const people = [
        { key: 'Facu', label: 'Facundo', cssClass: 'facu', initials: 'F' },
        { key: 'Mari', label: 'Mariana', cssClass: 'mari', initials: 'M' }
    ];
    
    container.innerHTML = people.map(p => {
        const saldo = totals.saldo[p.key];
        const isPositive = saldo > 0;
        const isNeutral = Math.abs(saldo) < 100;
        const statusClass = isNeutral ? 'neutral' : (isPositive ? 'positive' : 'negative');
        const statusText = isNeutral ? 'Al día' : (isPositive ? 'A favor' : 'Debe');
        
        let debtInfo = '';
        if (saldo < -100) {
            const otherPerson = p.key === 'Facu' ? 'Mariana' : 'Facundo';
            debtInfo = `
                <div class="detail-item" style="grid-column: 1 / -1; margin-top: 8px;">
                    <span class="detail-label" style="color: var(--accent-red);">Debe pagarle a ${otherPerson}</span>
                    <span class="detail-value" style="color: var(--accent-red); font-size: 16px;">$${formatNumber(Math.abs(saldo))}</span>
                </div>`;
        } else if (saldo > 100) {
            const otherPerson = p.key === 'Facu' ? 'Mariana' : 'Facundo';
            debtInfo = `
                <div class="detail-item" style="grid-column: 1 / -1; margin-top: 8px;">
                    <span class="detail-label" style="color: var(--accent-green);">${otherPerson} le debe</span>
                    <span class="detail-value" style="color: var(--accent-green); font-size: 16px;">$${formatNumber(saldo)}</span>
                </div>`;
        }
        
        return `
        <div class="balance-card ${p.cssClass}">
            <div class="card-header">
                <div class="card-person">
                    <div class="person-avatar ${p.cssClass}">${p.initials}</div>
                    <div>
                        <div class="person-name">${p.label}</div>
                        <div class="person-share">50% del auto</div>
                    </div>
                </div>
                <span class="card-status ${statusClass}">${statusText}</span>
            </div>
            <div class="card-balance">
                <div class="balance-amount ${isPositive ? 'positive' : 'negative'}">
                    ${isPositive ? '+' : ''}$${formatNumber(saldo)}
                </div>
                <div class="balance-label">Saldo actual</div>
            </div>
            <div class="card-details">
                <div class="detail-item">
                    <span class="detail-label">Debe pagar (50%)</span>
                    <span class="detail-value">$${formatNumber(totals.debePagar[p.key])}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Pagos directos</span>
                    <span class="detail-value">$${formatNumber(totals.pagadoPor[p.key])}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Transferencias</span>
                    <span class="detail-value" style="color: var(--accent-cyan);">+$${formatNumber(totals.transfersSent[p.key])} / -$${formatNumber(totals.transfersReceived[p.key])}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Contribución neta</span>
                    <span class="detail-value" style="font-size: 15px;">$${formatNumber(totals.contribucion[p.key])}</span>
                </div>
                ${debtInfo}
            </div>
        </div>`;
    }).join('');
}

function renderInstallments() {
    const container = document.getElementById('installmentCards');
    
    const plans = [
        { key: 'prestamo', icon: '🏦' },
        { key: 'tarjeta-monica', icon: '💳' },
        { key: 'tarjeta-eli', icon: '💳' }
    ];
    
    container.innerHTML = plans.map(plan => {
        const config = INSTALLMENT_PLANS[plan.key];
        if (!config) return '';
        
        // Count paid installments from entries
        const paidCuotas = entries.filter(e => {
            if (plan.key === 'prestamo') return e.categoria === 'cuota-prestamo';
            if (plan.key === 'tarjeta-monica') return e.categoria === 'cuota-tarjeta' && (e.descripcion || '').toLowerCase().includes('mónica');
            if (plan.key === 'tarjeta-eli') return e.categoria === 'cuota-tarjeta' && (e.descripcion || '').toLowerCase().includes('eli');
            return false;
        });
        
        const paid = paidCuotas.length;
        const total = config.cuotas;
        const remaining = total - paid;
        const progress = (paid / total) * 100;
        const isComplete = remaining <= 0;
        
        const totalPaid = paidCuotas.reduce((sum, e) => sum + (e.monto || 0), 0);
        const totalRemaining = config.totalOriginal - totalPaid;
        
        return `
        <div class="installment-card">
            <div class="installment-header">
                <span class="installment-title">${plan.icon} ${config.nombre}</span>
                <span class="installment-badge ${isComplete ? 'completed' : 'active'}">
                    ${isComplete ? 'Completado ✓' : `${remaining} cuotas restantes`}
                </span>
            </div>
            <div class="installment-amounts">
                <span class="installment-total">Total: $${formatNumber(config.totalOriginal)}</span>
                <span class="installment-cuota">~$${formatNumber(config.cuotaBase)}/cuota</span>
            </div>
            <div class="progress-bar-container">
                <div class="progress-bar" style="width: ${progress}%"></div>
            </div>
            <div class="installment-footer">
                <span>Pagado: ${paid}/${total} cuotas ($${formatNumber(totalPaid)})</span>
                <span>Resta: $${formatNumber(Math.max(0, totalRemaining))}</span>
            </div>
        </div>`;
    }).join('');
}

function renderTable() {
    const filtered = getFilteredEntries();
    const sorted = sortEntries(filtered);
    const tbody = document.getElementById('entriesBody');
    const count = document.getElementById('entryCount');
    
    count.textContent = `${filtered.length} de ${entries.length} registros`;
    
    tbody.innerHTML = sorted.map(e => {
        const personClass = (e.quienPago || '').toLowerCase();
        const cat = CATEGORIES[e.categoria] || CATEGORIES['otro'];
        
        return `
        <tr>
            <td>${formatDate(e.fecha)}</td>
            <td>${escapeHtml(e.descripcion)}</td>
            <td><span class="person-tag ${personClass}">${e.quienPago}</span></td>
            <td class="right" style="font-weight: 600; font-variant-numeric: tabular-nums;">$${formatNumber(e.monto)}</td>
            <td><span class="category-tag ${cat.color}">${cat.icon} ${cat.label}</span></td>
            <td>
                <button class="action-btn" onclick="editEntry('${e._key || e.id}')" title="Editar">✏️</button>
                <button class="action-btn delete" onclick="confirmDelete('${e._key || e.id}')" title="Eliminar">🗑️</button>
            </td>
        </tr>`;
    }).join('');
}

function renderBreakdown() {
    const totals = calculateTotals();
    const container = document.getElementById('breakdownCards');
    
    // Group by category
    const byCategory = {};
    for (const e of entries) {
        const cat = e.categoria || 'otro';
        if (!byCategory[cat]) byCategory[cat] = { count: 0, total: 0 };
        byCategory[cat].count++;
        byCategory[cat].total += e.monto || 0;
    }
    
    // Group by person
    const byPerson = { Facu: { count: 0, total: 0 }, Mari: { count: 0, total: 0 } };
    for (const e of entries) {
        const p = e.quienPago;
        if (byPerson[p]) {
            byPerson[p].count++;
            byPerson[p].total += e.monto || 0;
        }
    }
    
    container.innerHTML = `
    <div class="breakdown-card">
        <h4>📊 Resumen General</h4>
        <div class="breakdown-item">
            <span class="label">Total acumulado</span>
            <span class="value">$${formatNumber(totals.totalGastos)}</span>
        </div>
        <div class="breakdown-item">
            <span class="label">Precio del vehículo</span>
            <span class="value">$43.553.054</span>
        </div>
        <div class="breakdown-item">
            <span class="label">Registros totales</span>
            <span class="value">${entries.length}</span>
        </div>
        <div class="breakdown-item">
            <span class="label">Rango de fechas</span>
            <span class="value">${getDateRange()}</span>
        </div>
    </div>
    
    <div class="breakdown-card">
        <h4>📂 Por Categoría</h4>
        ${Object.entries(byCategory).map(([cat, s]) => {
            const catDef = CATEGORIES[cat] || CATEGORIES['otro'];
            return `
            <div class="breakdown-item">
                <span class="label">${catDef.icon} ${catDef.label} (${s.count})</span>
                <span class="value">$${formatNumber(s.total)}</span>
            </div>`;
        }).join('')}
    </div>
    
    <div class="breakdown-card">
        <h4>👥 Por Persona</h4>
        ${Object.entries(byPerson).map(([person, s]) => `
            <div class="breakdown-item">
                <span class="label"><span class="person-tag ${person.toLowerCase()}">${person}</span> (${s.count} pagos)</span>
                <span class="value">$${formatNumber(s.total)}</span>
            </div>
        `).join('')}
        <div class="breakdown-item" style="border-top: 1px solid var(--border-light); padding-top: 12px; margin-top: 4px;">
            <span class="label" style="font-weight: 600;">Diferencia</span>
            <span class="value" style="color: ${Math.abs(totals.saldo.Facu) < 100 ? 'var(--accent-green)' : 'var(--accent-amber)'}">
                $${formatNumber(Math.abs(totals.saldo.Facu))} ${totals.saldo.Facu > 0 ? '(Facu a favor)' : '(Mari a favor)'}
            </span>
        </div>
    </div>`;
}

// ============================================================
// CALCULATIONS
// ============================================================
function calculateTotals() {
    let totalGastos = 0;
    const pagadoPor = { Facu: 0, Mari: 0 };
    const transfersSent = { Facu: 0, Mari: 0 };
    const transfersReceived = { Facu: 0, Mari: 0 };
    
    for (const e of entries) {
        const monto = e.monto || 0;
        const person = e.quienPago;
        
        if (e.categoria === 'transferencia') {
            // Transfers don't add to total expenses
            // They adjust who has contributed what
            if (transfersSent[person] !== undefined) transfersSent[person] += monto;
            const dest = e.destinatario;
            if (dest && transfersReceived[dest] !== undefined) transfersReceived[dest] += monto;
        } else {
            // Regular expense
            totalGastos += monto;
            if (pagadoPor[person] !== undefined) pagadoPor[person] += monto;
        }
    }
    
    const debePagar = {
        Facu: totalGastos * 0.50,
        Mari: totalGastos * 0.50
    };
    
    // Contribution = what you paid for expenses + what you transferred to the other person - what you received
    const contribucion = {
        Facu: pagadoPor.Facu + transfersSent.Facu - transfersReceived.Facu,
        Mari: pagadoPor.Mari + transfersSent.Mari - transfersReceived.Mari
    };
    
    const saldo = {
        Facu: contribucion.Facu - debePagar.Facu,
        Mari: contribucion.Mari - debePagar.Mari
    };
    
    return { totalGastos, pagadoPor, debePagar, saldo, contribucion, transfersSent, transfersReceived };
}

// ============================================================
// FILTERS & SORTING
// ============================================================
function getFilteredEntries() {
    const search = (document.getElementById('filterSearch')?.value || '').toLowerCase();
    const person = document.getElementById('filterPerson')?.value || '';
    const category = document.getElementById('filterCategory')?.value || '';
    const dateFrom = document.getElementById('filterDateFrom')?.value || '';
    const dateTo = document.getElementById('filterDateTo')?.value || '';
    
    return entries.filter(e => {
        if (search && !(e.descripcion || '').toLowerCase().includes(search)) return false;
        if (person && e.quienPago !== person) return false;
        if (category && e.categoria !== category) return false;
        if (dateFrom && e.fecha < dateFrom) return false;
        if (dateTo && e.fecha > dateTo) return false;
        return true;
    });
}

function applyFilters() {
    renderTable();
}

function sortTable(field) {
    if (sortField === field) {
        sortAsc = !sortAsc;
    } else {
        sortField = field;
        sortAsc = field === 'fecha';
    }
    renderTable();
}

function sortEntries(list) {
    return [...list].sort((a, b) => {
        let va = a[sortField];
        let vb = b[sortField];
        if (typeof va === 'string') va = va.toLowerCase();
        if (typeof vb === 'string') vb = vb.toLowerCase();
        if (va < vb) return sortAsc ? -1 : 1;
        if (va > vb) return sortAsc ? 1 : -1;
        return 0;
    });
}

// ============================================================
// MODAL / FORM - NEW EXPENSE
// ============================================================
function openModal(type) {
    document.getElementById('modalOverlay').classList.add('active');
    document.getElementById('modalTitle').textContent = 'Nuevo Gasto';
    document.getElementById('formEntryId').value = '';
    document.getElementById('formFecha').value = new Date().toISOString().split('T')[0];
    document.getElementById('formQuienPago').value = '';
    document.getElementById('formDescripcion').value = '';
    document.getElementById('formMonto').value = '';
    document.getElementById('formCategoria').value = 'otro';
    document.getElementById('formNotas').value = '';
}

function closeModal() {
    document.getElementById('modalOverlay').classList.remove('active');
}

function saveEntry(e) {
    e.preventDefault();
    
    const fecha = document.getElementById('formFecha').value;
    const quienPago = document.getElementById('formQuienPago').value;
    const descripcion = document.getElementById('formDescripcion').value;
    const monto = parseFloat(document.getElementById('formMonto').value) || 0;
    const categoria = document.getElementById('formCategoria').value;
    const notas = document.getElementById('formNotas').value;
    const editId = document.getElementById('formEntryId').value;
    
    const entry = {
        id: editId ? parseInt(editId) : Date.now(),
        fecha,
        descripcion,
        quienPago,
        monto,
        categoria,
        notas
    };
    
    if (firebaseReady && db) {
        if (editId && entries.find(e2 => e2._key === editId)) {
            db.ref('auto/entries/' + editId).update(entry);
        } else {
            db.ref('auto/entries').push(entry);
        }
    } else {
        if (editId) {
            const idx = entries.findIndex(e2 => String(e2.id) === editId);
            if (idx >= 0) entries[idx] = {...entries[idx], ...entry};
        } else {
            entries.push(entry);
        }
        const extras = entries.filter(e2 => !INITIAL_DATA.find(i => i.id === e2.id));
        localStorage.setItem('auto_extra_entries', JSON.stringify(extras));
        renderAll();
    }
    
    closeModal();
}

// ============================================================
// MODAL / FORM - CUOTA
// ============================================================
function openCuotaModal() {
    document.getElementById('cuotaModalOverlay').classList.add('active');
    document.getElementById('cuotaPlan').value = '';
    document.getElementById('cuotaFecha').value = new Date().toISOString().split('T')[0];
    document.getElementById('cuotaQuienPago').value = '';
    document.getElementById('cuotaMonto').value = '';
    document.getElementById('cuotaNumero').value = '';
    document.getElementById('cuotaNotas').value = '';
    document.getElementById('cuotaHint').textContent = 'Seleccioná un plan para ver el monto sugerido';
    document.getElementById('cuotaNumeroHint').textContent = '--';
}

function closeCuotaModal() {
    document.getElementById('cuotaModalOverlay').classList.remove('active');
}

function updateCuotaAmount() {
    const planKey = document.getElementById('cuotaPlan').value;
    const montoInput = document.getElementById('cuotaMonto');
    const hint = document.getElementById('cuotaHint');
    const numHint = document.getElementById('cuotaNumeroHint');
    const numInput = document.getElementById('cuotaNumero');
    
    if (!planKey || !INSTALLMENT_PLANS[planKey]) {
        hint.textContent = 'Seleccioná un plan para ver el monto sugerido';
        numHint.textContent = '--';
        return;
    }
    
    const plan = INSTALLMENT_PLANS[planKey];
    montoInput.value = Math.round(plan.cuotaBase);
    hint.textContent = `Sugerido: $${formatNumber(plan.cuotaBase)} (${plan.nota})`;
    
    // Detect which cuota number is next
    let paidCount;
    if (planKey === 'prestamo') {
        paidCount = entries.filter(e => e.categoria === 'cuota-prestamo').length;
    } else if (planKey === 'tarjeta-monica') {
        paidCount = entries.filter(e => e.categoria === 'cuota-tarjeta' && (e.descripcion || '').toLowerCase().includes('mónica')).length;
    } else {
        paidCount = entries.filter(e => e.categoria === 'cuota-tarjeta' && (e.descripcion || '').toLowerCase().includes('eli')).length;
    }
    
    const nextCuota = paidCount + 1;
    numInput.value = nextCuota;
    numHint.textContent = `Siguiente cuota: ${nextCuota} de ${plan.cuotas}`;
}

function saveCuota(e) {
    e.preventDefault();
    
    const planKey = document.getElementById('cuotaPlan').value;
    const fecha = document.getElementById('cuotaFecha').value;
    const quienPago = document.getElementById('cuotaQuienPago').value;
    const monto = parseFloat(document.getElementById('cuotaMonto').value) || 0;
    const cuotaNum = parseInt(document.getElementById('cuotaNumero').value) || 1;
    const notas = document.getElementById('cuotaNotas').value;
    
    const plan = INSTALLMENT_PLANS[planKey];
    if (!plan) return;
    
    const categoria = planKey === 'prestamo' ? 'cuota-prestamo' : 'cuota-tarjeta';
    let descripcion = `${plan.descripcionCuota} (${cuotaNum}/${plan.cuotas})`;
    
    const entry = {
        id: Date.now(),
        fecha,
        descripcion,
        quienPago,
        monto,
        categoria,
        notas,
        cuotaPlan: planKey,
        cuotaNumero: cuotaNum
    };
    
    if (firebaseReady && db) {
        db.ref('auto/entries').push(entry);
    } else {
        entries.push(entry);
        const extras = entries.filter(e2 => !INITIAL_DATA.find(i => i.id === e2.id));
        localStorage.setItem('auto_extra_entries', JSON.stringify(extras));
        renderAll();
    }
    
    closeCuotaModal();
}

// ============================================================
// MODAL / FORM - TRANSFER
// ============================================================
function openTransferModal() {
    document.getElementById('transferModalOverlay').classList.add('active');
    document.getElementById('transferDe').value = '';
    document.getElementById('transferA').value = '';
    document.getElementById('transferFecha').value = new Date().toISOString().split('T')[0];
    document.getElementById('transferMonto').value = '';
    document.getElementById('transferNotas').value = '';
}

function closeTransferModal() {
    document.getElementById('transferModalOverlay').classList.remove('active');
}

function saveTransfer(e) {
    e.preventDefault();
    
    const de = document.getElementById('transferDe').value;
    const a = document.getElementById('transferA').value;
    const fecha = document.getElementById('transferFecha').value;
    const monto = parseFloat(document.getElementById('transferMonto').value) || 0;
    const notas = document.getElementById('transferNotas').value;
    
    if (de === a) {
        alert('No podés transferirte a vos mismo');
        return;
    }
    
    const entry = {
        id: Date.now(),
        fecha,
        descripcion: `Transferencia de ${de} a ${a}`,
        quienPago: de,
        destinatario: a,
        monto,
        categoria: 'transferencia',
        notas
    };
    
    if (firebaseReady && db) {
        db.ref('auto/entries').push(entry);
    } else {
        entries.push(entry);
        const extras = entries.filter(e2 => !INITIAL_DATA.find(i => i.id === e2.id));
        localStorage.setItem('auto_extra_entries', JSON.stringify(extras));
        renderAll();
    }
    
    closeTransferModal();
}

// ============================================================
// EDIT / DELETE
// ============================================================
function editEntry(keyOrId) {
    const entry = entries.find(e => (e._key === keyOrId) || (String(e.id) === String(keyOrId)));
    if (!entry) return;
    
    document.getElementById('modalOverlay').classList.add('active');
    document.getElementById('modalTitle').textContent = 'Editar Gasto';
    document.getElementById('formEntryId').value = entry._key || entry.id;
    document.getElementById('formFecha').value = entry.fecha;
    document.getElementById('formQuienPago').value = entry.quienPago;
    document.getElementById('formDescripcion').value = entry.descripcion;
    document.getElementById('formMonto').value = entry.monto;
    document.getElementById('formCategoria').value = entry.categoria || 'otro';
    document.getElementById('formNotas').value = entry.notas || '';
}

function confirmDelete(keyOrId) {
    const entry = entries.find(e => (e._key === keyOrId) || (String(e.id) === String(keyOrId)));
    if (!entry) return;
    
    document.getElementById('deleteModalOverlay').classList.add('active');
    document.getElementById('deleteDetail').textContent = 
        `${formatDate(entry.fecha)} - ${entry.descripcion} - $${formatNumber(entry.monto)}`;
    
    document.getElementById('confirmDeleteBtn').onclick = () => {
        deleteEntry(keyOrId);
        closeDeleteModal();
    };
}

function closeDeleteModal() {
    document.getElementById('deleteModalOverlay').classList.remove('active');
}

function deleteEntry(keyOrId) {
    if (firebaseReady && db) {
        db.ref('auto/entries/' + keyOrId).remove();
    } else {
        entries = entries.filter(e => (e._key !== keyOrId) && (String(e.id) !== String(keyOrId)));
        const extras = entries.filter(e2 => !INITIAL_DATA.find(i => i.id === e2.id));
        localStorage.setItem('auto_extra_entries', JSON.stringify(extras));
        renderAll();
    }
}

// ============================================================
// HELPERS
// ============================================================
function formatNumber(num) {
    if (num === null || num === undefined || isNaN(num)) return '0';
    return new Intl.NumberFormat('es-AR', { 
        minimumFractionDigits: 0, 
        maximumFractionDigits: 2 
    }).format(num);
}

function formatDate(dateStr) {
    if (!dateStr) return '-';
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function getDateRange() {
    if (entries.length === 0) return '-';
    const dates = entries.map(e => e.fecha).filter(Boolean).sort();
    return `${formatDate(dates[0])} - ${formatDate(dates[dates.length - 1])}`;
}
