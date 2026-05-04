// --- CONFIGURATION ---
const API_URL = 'https://script.google.com/macros/s/AKfycbzLoyV1Q09c5Nc8DpOUYtmjTVM5AUposzk-rwbWsnxFl_FPE9GNv9e-5b19gG5SjOI9NA/exec';
const ADMIN_NAME = "Sarath";

// State Management
let currentState = {
    user: JSON.parse(localStorage.getItem('academy_user')) || null,
    currentView: 'login',
    isRegisterMode: false,
    students: [],
    teachers: [],
    attendanceLog: [],
    selectedDate: new Date().toISOString().split('T')[0]
};

// DOM Elements
const views = {
    login: document.getElementById('view-login'),
    dashboard: document.getElementById('view-dashboard'),
    admin: document.getElementById('view-admin'),
    attendance: document.getElementById('view-attendance'),
    students: document.getElementById('view-students')
};

const nav = document.getElementById('bottom-nav');
const loginForm = document.getElementById('login-form');
const teacherInput = document.getElementById('teacher-name');
const teacherPasswordInput = document.getElementById('teacher-password');
const loginSubtitle = document.getElementById('login-subtitle');
const loginBtn = document.getElementById('login-btn');
const toggleRegister = document.getElementById('toggle-register');
const displayTeacherName = document.getElementById('display-teacher-name');
const timeGreeting = document.getElementById('time-greeting');
const statTotal = document.getElementById('stat-total');
const statActive = document.getElementById('stat-active');
const statDiscontinued = document.getElementById('stat-discontinued');
const batchList = document.getElementById('batch-list');
const studentAttendanceList = document.getElementById('student-attendance-list');
const fullStudentList = document.getElementById('full-student-list');
const currentBatchName = document.getElementById('current-batch-name');
const confirmationToast = document.getElementById('confirmation-toast');
const logoutBtn = document.getElementById('logout-btn');
const adminPanelBtn = document.getElementById('admin-panel-btn');
const backBtns = document.querySelectorAll('.back-btn');
const studentSearchInput = document.getElementById('student-search');
const attendanceDateInput = document.getElementById('attendance-date');
const profileModal = document.getElementById('profile-modal');
const teacherApprovalList = document.getElementById('teacher-approval-list');
const adminStudentList = document.getElementById('admin-student-list');
const adminStudentSearch = document.getElementById('admin-student-search');

// Initialization
async function init() {
    attendanceDateInput.value = currentState.selectedDate;
    if (API_URL) await fetchData();

    if (currentState.user) {
        adminPanelBtn.classList.toggle('hidden', currentState.user !== ADMIN_NAME);
        showView('dashboard');
        updateDashboard();
    } else {
        showView('login');
    }

    const hour = new Date().getHours();
    if (hour < 12) timeGreeting.textContent = "Good Morning,";
    else if (hour < 17) timeGreeting.textContent = "Good Afternoon,";
    else timeGreeting.textContent = "Good Evening,";

    setupEventListeners();
}

function setupEventListeners() {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        loginBtn.textContent = "Verifying...";
        loginBtn.style.opacity = "0.7";
        
        const name = teacherInput.value.trim();
        const password = teacherPasswordInput.value;
        const role = document.querySelector('input[name="login-role"]:checked').value;
        
        setTimeout(() => {
            if (currentState.isRegisterMode) register(name, password, role);
            else handleLogin(name, password, role);
        }, 800);
    });

    toggleRegister.addEventListener('click', (e) => {
        e.preventDefault();
        currentState.isRegisterMode = !currentState.isRegisterMode;
        updateLoginUI();
    });

    logoutBtn.addEventListener('click', logout);
    document.getElementById('top-logout-btn').addEventListener('click', logout);
    adminPanelBtn.addEventListener('click', () => showView('admin'));
    backBtns.forEach(btn => btn.addEventListener('click', () => showView('dashboard')));

    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => showView(item.getAttribute('data-view')));
    });

    studentSearchInput.addEventListener('input', (e) => renderStudentList(e.target.value));
    adminStudentSearch.addEventListener('input', (e) => renderAdminStudentList(e.target.value));
    
    attendanceDateInput.addEventListener('change', (e) => {
        currentState.selectedDate = e.target.value;
        if (currentState.currentView === 'attendance') {
            const batchName = currentBatchName.textContent;
            const isAdmin = currentState.user === ADMIN_NAME;
            const batchStudents = currentState.students.filter(s => (s.batch || 'Unassigned') === batchName && (isAdmin || s.assignedTeacher === currentState.user));
            openAttendance(batchName, batchStudents);
        }
    });

    document.getElementById('close-profile').onclick = () => profileModal.classList.add('hidden');
    document.getElementById('save-student-data').onclick = saveStudentEdits;
}

function updateLoginUI() {
    if (currentState.isRegisterMode) {
        loginSubtitle.textContent = "Join Ed-Skill Academy Team";
        loginBtn.textContent = "Create Account";
        toggleRegister.textContent = "Already have an account? Login";
        document.getElementById('role-admin').disabled = true;
        document.getElementById('role-instructor').checked = true;
    } else {
        loginSubtitle.textContent = "Innovate, Educate, Elevate";
        loginBtn.textContent = "Sign In";
        toggleRegister.textContent = "New teacher? Create Account";
        document.getElementById('role-admin').disabled = false;
    }
}

async function handleLogin(name, password, role) {
    const teacher = currentState.teachers.find(t => t.Name.toLowerCase() === name.toLowerCase() && String(t.Password) === String(password));
    if (role === "Admin") {
        if (name.toLowerCase() !== ADMIN_NAME.toLowerCase()) {
            resetLoginBtn();
            return alert('Access Denied: Not authorized as Admin.');
        }
        if (!teacher || String(teacher.Password) !== String(password)) {
            resetLoginBtn();
            return alert('Incorrect Admin Password');
        }
        currentState.user = ADMIN_NAME;
    } else {
        if (!teacher) {
            resetLoginBtn();
            return alert('Invalid credentials.');
        }
        if (teacher.Role !== role) {
            resetLoginBtn();
            return alert(`Role mismatch.`);
        }
        if (teacher.Status !== 'Approved') {
            resetLoginBtn();
            return alert('Access Pending Admin approval.');
        }
        currentState.user = teacher.Name;
    }
    localStorage.setItem('academy_user', JSON.stringify(currentState.user));
    adminPanelBtn.classList.toggle('hidden', currentState.user !== ADMIN_NAME);
    showView('dashboard');
    updateDashboard();
    resetLoginBtn();
}

function resetLoginBtn() {
    loginBtn.textContent = currentState.isRegisterMode ? "Create Account" : "Sign In";
    loginBtn.style.opacity = "1";
}

async function register(name, password, role) {
    if (role === "Admin") { resetLoginBtn(); return alert("Admin registration not allowed."); }
    const existing = currentState.teachers.find(t => t.Name.toLowerCase() === name.toLowerCase());
    if (existing) { resetLoginBtn(); return alert("User already exists."); }
    await postData({ action: 'registerTeacher', data: { name, password, role, status: 'Pending' } });
    alert('Registration Successful! Wait for Admin approval.');
    currentState.isRegisterMode = false;
    updateLoginUI();
    fetchData();
    resetLoginBtn();
}

function logout() {
    currentState.user = null;
    localStorage.removeItem('academy_user');
    showView('login');
}

function showView(viewId) {
    currentState.currentView = viewId;
    Object.values(views).forEach(v => v.classList.remove('active'));
    views[viewId].classList.add('active');
    nav.classList.toggle('hidden', ['login', 'attendance', 'admin'].includes(viewId));
    
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.getAttribute('data-view') === viewId);
    });

    if (viewId === 'students') renderStudentList();
    if (viewId === 'admin') renderAdminDashboard();
}

function updateDashboard() {
    displayTeacherName.textContent = currentState.user;
    const isAdmin = currentState.user === ADMIN_NAME;
    const myStudents = isAdmin ? currentState.students : currentState.students.filter(s => s.assignedTeacher && s.assignedTeacher.trim().toLowerCase() === currentState.user.trim().toLowerCase());
    
    // Calculate Stats
    statTotal.textContent = myStudents.length;
    statActive.textContent = myStudents.filter(s => ['Paid', 'Active'].includes(s.status)).length;
    statDiscontinued.textContent = myStudents.filter(s => s.status === 'Discontinued').length;

    renderBatches(myStudents);
}

function renderBatches(students) {
    const batches = [...new Set(students.map(s => s.batch || 'Unassigned'))];
    batchList.innerHTML = '';
    batches.forEach(batch => {
        const batchStudents = students.filter(s => (s.batch || 'Unassigned') === batch);
        const card = document.createElement('div');
        card.className = 'batch-card glass-card';
        card.innerHTML = `<div class="batch-info"><h4>${batch}</h4><p>${batchStudents.length} Students</p></div><div class="arrow" style="font-size: 1.5rem; color: var(--primary);">→</div>`;
        card.onclick = () => openAttendance(batch, batchStudents);
        batchList.appendChild(card);
    });
}

function openAttendance(batchName, students) {
    currentBatchName.textContent = batchName;
    studentAttendanceList.innerHTML = '';
    const isAdmin = currentState.user === ADMIN_NAME;

    students.forEach(student => {
        const existingRecord = currentState.attendanceLog.find(a => 
            String(a.studentId).trim() === String(student.id).trim() && 
            a.timestamp.startsWith(currentState.selectedDate)
        );
        const currentStatus = existingRecord ? existingRecord.status : null;
        const isLocked = !!currentStatus && !isAdmin;

        const card = document.createElement('div');
        card.className = 'student-card glass-card';
        card.innerHTML = `
            <div class="student-header" onclick="showStudentProfile('${student.id}')">
                <div class="student-meta"><h4>${student.name}</h4><p>${student.level}</p></div>
                <span class="status-badge ${student.status.toLowerCase()} active">${student.status}</span>
            </div>
            <div class="attendance-actions ${isLocked ? 'locked' : ''}">
                <button class="action-btn pr ${currentStatus === 'PR' ? 'active' : ''}" ${isLocked ? 'disabled' : ''} onclick="markAttendance('${student.id}', 'PR', '${student.name}', this)">PR</button>
                <button class="action-btn ab ${currentStatus === 'AB' ? 'active' : ''}" ${isLocked ? 'disabled' : ''} onclick="markAttendance('${student.id}', 'AB', '${student.name}', this)">AB</button>
                <button class="action-btn ec ${currentStatus === 'EC' ? 'active' : ''}" ${isLocked ? 'disabled' : ''} onclick="markAttendance('${student.id}', 'EC', '${student.name}', this)">EC</button>
                <button class="action-btn cc ${currentStatus === 'CC' ? 'active' : ''}" ${isLocked ? 'disabled' : ''} onclick="markAttendance('${student.id}', 'CC', '${student.name}', this)">CC</button>
                <button class="action-btn fc ${currentStatus === 'FC' ? 'active' : ''}" ${isLocked ? 'disabled' : ''} onclick="markAttendance('${student.id}', 'FC', '${student.name}', this)">FC</button>
            </div>`;
        studentAttendanceList.appendChild(card);
    });
    showView('attendance');
}

async function markAttendance(studentId, status, studentName, btnElement) {
    const record = { timestamp: currentState.selectedDate + 'T' + new Date().toLocaleTimeString(), studentId: String(studentId), studentName, teacher: currentState.user, status };
    const existingIndex = currentState.attendanceLog.findIndex(a => String(a.studentId).trim() === String(studentId).trim() && a.timestamp.startsWith(currentState.selectedDate));
    if (existingIndex > -1) currentState.attendanceLog[existingIndex] = record;
    else currentState.attendanceLog.push(record);
    
    const parent = btnElement.parentElement;
    parent.querySelectorAll('.action-btn').forEach(b => b.classList.remove('active'));
    btnElement.classList.add('active');
    
    showConfirmation();
    updateDashboard();
    if (API_URL) await postData({ action: 'markAttendance', data: record });
}

async function fetchData() {
    try {
        const response = await fetch(API_URL);
        const json = await response.json();
        
        // Helper to find data regardless of column naming (e.g., "Student ID" vs "studentId")
        const findKey = (obj, variations) => {
            const keys = Object.keys(obj);
            for (let v of variations) {
                const found = keys.find(k => k.toLowerCase().replace(/[^a-z]/g, '') === v.toLowerCase());
                if (found) return obj[found];
            }
            return '';
        };

        currentState.students = (json.students || []).map(s => ({
            id: findKey(s, ['id', 'studentid', 'student_id']),
            name: findKey(s, ['name', 'studentname']),
            level: findKey(s, ['level']),
            motherPhone: findKey(s, ['motherphone', 'mother_phone', 'mother']),
            fatherPhone: findKey(s, ['fatherphone', 'father_phone', 'father']),
            status: findKey(s, ['status']),
            assignedTeacher: findKey(s, ['assignedteacher', 'teacher']),
            batch: findKey(s, ['batch'])
        }));

        currentState.teachers = json.teachers || [];
        
        currentState.attendanceLog = (json.attendance || []).map(a => ({
            timestamp: findKey(a, ['timestamp', 'date']),
            studentId: findKey(a, ['studentid', 'id', 'student_id']),
            studentName: findKey(a, ['studentname', 'name']),
            teacher: findKey(a, ['teachername', 'teacher']),
            status: findKey(a, ['status'])
        }));

        if (currentState.user) updateDashboard();
    } catch (e) { console.error('Fetch error:', e); }
}

async function postData(payload) {
    try { await fetch(API_URL, { method: 'POST', mode: 'no-cors', body: JSON.stringify(payload) }); } catch (e) { console.error('Post error:', e); }
}

function showStudentProfile(id) {
    const student = currentState.students.find(s => String(s.id).trim() === String(id).trim());
    if (!student) return;
    
    document.getElementById('profile-name').textContent = student.name;
    document.getElementById('edit-level').value = student.level;
    // Split status if it contains fee info (e.g., "Active | Paid - May")
    const statusParts = (student.status || '').split(' | ');
    document.getElementById('edit-status').value = statusParts[0] || 'Active';
    if (statusParts[1]) {
        const feeParts = statusParts[1].split(' - ');
        document.getElementById('fee-status').value = feeParts[0] || 'Not Paid';
        document.getElementById('fee-month').value = feeParts[1] || new Date().toLocaleString('default', { month: 'long' });
    }
    
    const now = new Date();
    const currentMonth = now.getMonth(); // 4 for May
    const currentYear = now.getFullYear();
    document.getElementById('current-month-name').textContent = now.toLocaleString('default', { month: 'long' });
    
    const rawMonthlyLogs = currentState.attendanceLog.filter(a => {
        if (!a.timestamp) return false;
        
        // Smart Date Parser for DD/MM/YYYY and ISO
        let d;
        if (a.timestamp.includes('/')) {
            const parts = a.timestamp.split(' ')[0].split('/');
            // Try to detect if it's DD/MM/YYYY (common in India)
            if (parts[2].length === 4) d = new Date(parts[2], parts[1] - 1, parts[0]);
            else d = new Date(a.timestamp);
        } else {
            d = new Date(a.timestamp);
        }

        const matchId = String(a.studentId).trim() === String(id).trim();
        const matchName = String(a.studentName).trim().toLowerCase() === student.name.trim().toLowerCase();
        const matchMonth = d.getMonth() === currentMonth;
        const matchYear = d.getFullYear() === currentYear;
        
        return (matchId || matchName) && matchMonth && matchYear;
    });

    const uniqueDayLogs = {};
    rawMonthlyLogs.forEach(log => {
        const dateKey = log.timestamp.includes('T') ? log.timestamp.split('T')[0] : log.timestamp.split(' ')[0];
        uniqueDayLogs[dateKey] = log;
    });
    const monthlyLogs = Object.values(uniqueDayLogs);

    // Populate UI
    const prCount = monthlyLogs.filter(a => a.status === 'PR').length;
    const abCount = monthlyLogs.filter(a => a.status === 'AB').length;
    const ecCount = monthlyLogs.filter(a => a.status === 'EC').length;
    const ccCount = monthlyLogs.filter(a => a.status === 'CC').length;

    const fcCount = monthlyLogs.filter(a => a.status === 'FC').length;

    document.getElementById('stat-total-present').textContent = prCount + ecCount + ccCount + fcCount;
    document.getElementById('stat-pr').textContent = prCount;
    document.getElementById('stat-ab').textContent = abCount;
    document.getElementById('stat-ec').textContent = ecCount;
    document.getElementById('stat-cc').textContent = ccCount;
    
    document.getElementById('admin-edit-fields').classList.toggle('hidden', currentState.user !== ADMIN_NAME);
    
    document.getElementById('call-mother').href = `tel:${student.motherPhone}`;
    document.getElementById('call-father').href = `tel:${student.fatherPhone}`;
    profileModal.setAttribute('data-current-id', id);
    profileModal.classList.remove('hidden');
}

async function saveStudentEdits() {
    const id = profileModal.getAttribute('data-current-id');
    const status = document.getElementById('edit-status').value;
    const feeStatus = document.getElementById('fee-status').value;
    const feeMonth = document.getElementById('fee-month').value;
    const finalStatus = `${status} | ${feeStatus} - ${feeMonth}`;
    const level = document.getElementById('edit-level').value;
    const student = currentState.students.find(s => s.id === id);
    student.status = finalStatus; 
    student.level = level;
    await postData({ action: 'updateStudent', data: { id, status: finalStatus, level } });
    profileModal.classList.add('hidden');
    updateDashboard();
}

function renderAdminDashboard() {
    teacherApprovalList.innerHTML = '';
    currentState.teachers.forEach(t => {
        if (t.Name === ADMIN_NAME) return;
        const card = document.createElement('div');
        card.className = 'teacher-card glass-card';
        card.innerHTML = `<div><strong>${t.Name}</strong> <span class="status-badge status-${(t.Status || 'Pending').toLowerCase()}">${t.Status || 'Pending'}</span><p style="font-size: 0.7rem; color: var(--text-dim);">${t.Role}</p></div><div class="admin-actions"><button class="mini-btn success" style="background: var(--success); color: white; border: none; padding: 5px 10px; border-radius: 6px; margin-right: 5px;" onclick="updateTeacherStatus('${t.Name}', 'Approved')">Approve</button><button class="mini-btn danger" style="background: var(--danger); color: white; border: none; padding: 5px 10px; border-radius: 6px;" onclick="updateTeacherStatus('${t.Name}', 'Blocked')">Block</button></div>`;
        teacherApprovalList.appendChild(card);
    });
    renderAdminStudentList();
}

async function updateTeacherStatus(name, status) {
    const t = currentState.teachers.find(t => t.Name === name);
    if (t) t.Status = status;
    await postData({ action: 'updateTeacher', data: { name, status } });
    renderAdminDashboard();
}

function renderAdminStudentList(query = '') {
    adminStudentList.innerHTML = '';
    currentState.students.filter(s => s.name.toLowerCase().includes(query.toLowerCase())).forEach(s => {
        const card = document.createElement('div');
        card.className = 'student-card glass-card';
        card.innerHTML = `<div class="student-header" onclick="showStudentProfile('${s.id}')"><div class="student-meta"><h4>${s.name}</h4><p>${s.assignedTeacher} • ${s.batch}</p></div><span class="status-badge active">${s.status}</span></div>`;
        adminStudentList.appendChild(card);
    });
}

function renderStudentList(query = '') {
    const isAdmin = currentState.user === ADMIN_NAME;
    const myStudents = isAdmin ? currentState.students : currentState.students.filter(s => s.assignedTeacher && s.assignedTeacher.trim().toLowerCase() === currentState.user.trim().toLowerCase());
    fullStudentList.innerHTML = '';
    myStudents.filter(s => s.name.toLowerCase().includes(query.toLowerCase())).forEach(s => {
        const isPaid = (s.status || '').includes('Paid') && !(s.status || '').includes('Not Paid');
        const card = document.createElement('div');
        card.className = 'student-card glass-card';
        card.innerHTML = `<div class="student-header" onclick="showStudentProfile('${s.id}')"><div class="student-meta"><h4>${s.name}</h4><p style="font-size: 0.75rem; color: ${isPaid ? 'var(--success)' : 'var(--danger)'}; font-weight: 800;">${isPaid ? '✓ Fees Paid' : '✗ Fees Not Paid'}</p></div><span class="status-badge active">${(s.status || '').split(' | ')[0]}</span></div><div class="contact-links" style="margin-top: 10px; display: flex; gap: 15px;"><a href="tel:${s.motherPhone}" style="color: var(--primary); text-decoration: none; font-size: 0.8rem;">📞 Mother</a><a href="tel:${s.fatherPhone}" style="color: var(--primary); text-decoration: none; font-size: 0.8rem;">📞 Father</a></div>`;
        fullStudentList.appendChild(card);
    });
}

function showConfirmation() {
    confirmationToast.classList.remove('hidden');
    setTimeout(() => confirmationToast.classList.add('show'), 10);
    setTimeout(() => { confirmationToast.classList.remove('show'); setTimeout(() => confirmationToast.classList.add('hidden'), 300); }, 1500);
}

init();
