/* ========================================
   FitPulse - Fitness Tracker Application
   ======================================== */

// ========== Data Store ==========
const Store = {
    get(key, fallback = null) {
        try {
            const val = localStorage.getItem(`fitpulse_${key}`);
            return val ? JSON.parse(val) : fallback;
        } catch { return fallback; }
    },
    set(key, value) {
        localStorage.setItem(`fitpulse_${key}`, JSON.stringify(value));
    }
};

// ========== State ==========
let workouts = Store.get('workouts', []);
let goals = Store.get('goals', { calories: 500, duration: 60, workouts: 2 });

// ========== Utility ==========
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const WORKOUT_ICONS = {
    'Running': '🏃', 'Cycling': '🚴', 'Swimming': '🏊',
    'Weight Training': '🏋️', 'Yoga': '🧘', 'HIIT': '⚡',
    'Walking': '🚶', 'Other': '🎯'
};

const QUOTES = [
    { text: "The only bad workout is the one that didn't happen.", author: "Unknown" },
    { text: "Your body can stand almost anything. It's your mind that you have to convince.", author: "Unknown" },
    { text: "Fitness is not about being better than someone else. It's about being better than you used to be.", author: "Khloe Kardashian" },
    { text: "Take care of your body. It's the only place you have to live.", author: "Jim Rohn" },
    { text: "The pain you feel today will be the strength you feel tomorrow.", author: "Arnold Schwarzenegger" },
    { text: "Don't limit your challenges. Challenge your limits.", author: "Unknown" },
    { text: "Success isn't always about greatness. It's about consistency.", author: "Dwayne Johnson" },
    { text: "The secret of getting ahead is getting started.", author: "Mark Twain" }
];

function formatDate(date) {
    return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTime(date) {
    return new Date(date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function isToday(dateStr) {
    const d = new Date(dateStr);
    const t = new Date();
    return d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth() && d.getDate() === t.getDate();
}

function isThisWeek(dateStr) {
    const d = new Date(dateStr);
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    return d >= startOfWeek;
}

function getDayOfWeek(dateStr) {
    return new Date(dateStr).getDay(); // 0=Sun, 1=Mon,...
}

function showToast(msg) {
    const toast = $('#toast');
    $('#toast-message').textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

// ========== Navigation ==========
function initNavigation() {
    $$('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const section = item.dataset.section;
            switchSection(section);
            // Close mobile menu
            $('#sidebar').classList.remove('open');
        });
    });

    // View all link in dashboard
    $('#view-all-link')?.addEventListener('click', (e) => {
        e.preventDefault();
        switchSection('history');
    });

    // Mobile menu toggle
    $('#menu-toggle')?.addEventListener('click', () => {
        $('#sidebar').classList.toggle('open');
    });

    // Close sidebar on outside click (mobile)
    document.addEventListener('click', (e) => {
        const sidebar = $('#sidebar');
        const toggle = $('#menu-toggle');
        if (sidebar.classList.contains('open') && !sidebar.contains(e.target) && !toggle.contains(e.target)) {
            sidebar.classList.remove('open');
        }
    });
}

function switchSection(sectionId) {
    $$('.section').forEach(s => s.classList.remove('active'));
    $$('.nav-item').forEach(n => n.classList.remove('active'));

    const section = $(`#section-${sectionId}`);
    const nav = $(`[data-section="${sectionId}"]`);
    if (section) section.classList.add('active');
    if (nav) nav.classList.add('active');

    // Refresh section-specific data
    if (sectionId === 'dashboard') updateDashboard();
    if (sectionId === 'progress') updateProgress();
    if (sectionId === 'history') renderHistory();
    if (sectionId === 'workout-plan') renderWorkoutPlans('beginner');
    if (sectionId === 'diet') renderDiet('lose');
}

// ========== Dashboard ==========
function updateDashboard() {
    // Date display
    const now = new Date();
    $('#date-display').textContent = now.toLocaleDateString('en-US', {
        weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
    });

    // Greeting
    const hour = now.getHours();
    let greet = 'Good morning';
    if (hour >= 12 && hour < 17) greet = 'Good afternoon';
    else if (hour >= 17) greet = 'Good evening';
    $('#greeting').textContent = `${greet}! Let's crush your goals today.`;

    // Stats
    const weekWorkouts = workouts.filter(w => isThisWeek(w.date));
    const todayWorkouts = workouts.filter(w => isToday(w.date));

    const totalCalWeek = weekWorkouts.reduce((s, w) => s + w.calories, 0);
    const totalDurWeek = weekWorkouts.reduce((s, w) => s + w.duration, 0);

    $('#stat-workouts').textContent = weekWorkouts.length;
    $('#stat-calories').textContent = totalCalWeek.toLocaleString();
    $('#stat-duration').innerHTML = `${totalDurWeek}<small>min</small>`;

    // Streak
    $('#stat-streak').textContent = calculateStreak();

    // Weekly bar chart
    updateWeeklyChart(weekWorkouts);

    // Goals
    updateGoals(todayWorkouts);

    // Recent activity
    renderRecentActivity();

    // Today's summary (log workout page)
    const todayCal = todayWorkouts.reduce((s, w) => s + w.calories, 0);
    const todayDur = todayWorkouts.reduce((s, w) => s + w.duration, 0);
    $('#today-workouts').textContent = todayWorkouts.length;
    $('#today-calories').textContent = todayCal;
    $('#today-duration').textContent = `${todayDur} min`;
}

function calculateStreak() {
    if (workouts.length === 0) return 0;
    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 0; i < 365; i++) {
        const checkDate = new Date(today);
        checkDate.setDate(today.getDate() - i);
        const hasWorkout = workouts.some(w => {
            const wd = new Date(w.date);
            return wd.getFullYear() === checkDate.getFullYear() &&
                   wd.getMonth() === checkDate.getMonth() &&
                   wd.getDate() === checkDate.getDate();
        });
        if (hasWorkout) streak++;
        else if (i > 0) break; // Allow today to be skipped
        else break;
    }
    return streak;
}

function updateWeeklyChart(weekWorkouts) {
    const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const dayCals = Array(7).fill(0);

    weekWorkouts.forEach(w => {
        const day = getDayOfWeek(w.date);
        dayCals[day] += w.calories;
    });

    const max = Math.max(...dayCals, 1);

    days.forEach((day, i) => {
        const bar = $(`#bar-${day}`);
        if (bar) {
            const pct = Math.min((dayCals[i] / max) * 100, 100);
            setTimeout(() => {
                bar.style.height = `${Math.max(pct, 3)}%`;
            }, i * 80);
            bar.querySelector('.bar-value').textContent = `${dayCals[i]} cal`;
        }
    });
}

function updateGoals(todayWorkouts) {
    const todayCal = todayWorkouts.reduce((s, w) => s + w.calories, 0);
    const todayDur = todayWorkouts.reduce((s, w) => s + w.duration, 0);
    const todayCount = todayWorkouts.length;

    // Update targets display
    $('#goal-cal-target').textContent = goals.calories;
    $('#goal-dur-target').textContent = goals.duration;
    $('#goal-wo-target').textContent = goals.workouts;

    // Update current values
    $('#goal-cal-current').textContent = todayCal;
    $('#goal-dur-current').textContent = todayDur;
    $('#goal-wo-current').textContent = todayCount;

    // Update progress bars
    const calPct = Math.min((todayCal / goals.calories) * 100, 100);
    const durPct = Math.min((todayDur / goals.duration) * 100, 100);
    const woPct = Math.min((todayCount / goals.workouts) * 100, 100);

    $('#goal-cal-fill').style.width = `${calPct}%`;
    $('#goal-dur-fill').style.width = `${durPct}%`;
    $('#goal-wo-fill').style.width = `${woPct}%`;
}

// ========== Recent Activity ==========
function renderRecentActivity() {
    const container = $('#recent-activity');
    const recent = workouts.slice(-5).reverse();

    if (recent.length === 0) {
        container.innerHTML = `<div class="empty-state">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.4">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>
            </svg>
            <p>No workouts logged yet. Start your fitness journey!</p>
        </div>`;
        return;
    }

    container.innerHTML = recent.map(w => createActivityItem(w)).join('');
}

function createActivityItem(w) {
    const icon = WORKOUT_ICONS[w.type] || '🎯';
    const intensityClass = w.intensity.toLowerCase();
    return `<div class="activity-item" data-id="${w.id}">
        <div class="activity-icon">${icon}</div>
        <div class="activity-details">
            <div class="activity-name">${w.type}</div>
            <div class="activity-meta">
                <span>📅 ${formatDate(w.date)}</span>
                <span>🕐 ${formatTime(w.date)}</span>
                ${w.distance ? `<span>📏 ${w.distance} km</span>` : ''}
            </div>
        </div>
        <div class="activity-stats">
            <div class="activity-stat">
                <span class="activity-stat-value">${w.calories}</span>
                <span class="activity-stat-label">Cal</span>
            </div>
            <div class="activity-stat">
                <span class="activity-stat-value">${w.duration}</span>
                <span class="activity-stat-label">Min</span>
            </div>
        </div>
        <span class="intensity-badge ${intensityClass}">${w.intensity}</span>
        <button class="activity-delete" onclick="deleteWorkout('${w.id}')" aria-label="Delete workout">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
    </div>`;
}

// ========== Workout Form ==========
function initWorkoutForm() {
    // Type selector
    $$('#workout-type-grid .type-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            $$('#workout-type-grid .type-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            $('#workout-type').value = btn.dataset.type;
        });
    });

    // Form submit
    $('#workout-form').addEventListener('submit', (e) => {
        e.preventDefault();

        const workout = {
            id: Date.now().toString(),
            type: $('#workout-type').value,
            duration: parseInt($('#workout-duration').value),
            calories: parseInt($('#workout-calories').value),
            distance: parseFloat($('#workout-distance').value) || null,
            intensity: $('#workout-intensity').value,
            notes: $('#workout-notes').value.trim(),
            date: new Date().toISOString()
        };

        workouts.push(workout);
        Store.set('workouts', workouts);

        // Reset form
        $('#workout-form').reset();
        $$('#workout-type-grid .type-btn').forEach(b => b.classList.remove('active'));
        $$('#workout-type-grid .type-btn')[0].classList.add('active');
        $('#workout-type').value = 'Running';

        showToast('🎉 Workout logged successfully!');
        updateDashboard();
    });

    // Motivational quote
    const quote = QUOTES[Math.floor(Math.random() * QUOTES.length)];
    $('#motivational-quote').textContent = `"${quote.text}"`;
    $('.motivational-author').textContent = `— ${quote.author}`;
}

// ========== Delete Workout ==========
function deleteWorkout(id) {
    workouts = workouts.filter(w => w.id !== id);
    Store.set('workouts', workouts);
    updateDashboard();
    renderHistory();
    showToast('Workout deleted.');
}

// ========== History ==========
function renderHistory(filter = 'all') {
    const container = $('#history-list');
    let filtered = filter === 'all' ? workouts : workouts.filter(w => w.type === filter);
    filtered = [...filtered].reverse();

    if (filtered.length === 0) {
        container.innerHTML = `<div class="empty-state">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.4">
                <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
            </svg>
            <p>No workout history yet.</p>
        </div>`;
        return;
    }

    container.innerHTML = filtered.map(w => createActivityItem(w)).join('');
}

function initHistory() {
    $('#history-filter').addEventListener('change', (e) => {
        renderHistory(e.target.value);
    });

    $('#clear-history-btn').addEventListener('click', () => {
        if (confirm('Are you sure you want to clear all workout history?')) {
            workouts = [];
            Store.set('workouts', workouts);
            renderHistory();
            updateDashboard();
            showToast('History cleared.');
        }
    });
}

// ========== Progress ==========
function updateProgress() {
    const todayWorkouts = workouts.filter(w => isToday(w.date));
    const todayCal = todayWorkouts.reduce((s, w) => s + w.calories, 0);
    const todayDur = todayWorkouts.reduce((s, w) => s + w.duration, 0);
    const todayCount = todayWorkouts.length;

    // Ring animations
    const circumference = 2 * Math.PI * 50; // r=50

    const calPct = Math.min((todayCal / goals.calories) * 100, 100);
    const durPct = Math.min((todayDur / goals.duration) * 100, 100);
    const woPct = Math.min((todayCount / goals.workouts) * 100, 100);

    setTimeout(() => {
        $('#ring-calories').style.strokeDashoffset = circumference - (circumference * calPct / 100);
        $('#ring-duration').style.strokeDashoffset = circumference - (circumference * durPct / 100);
        $('#ring-workouts').style.strokeDashoffset = circumference - (circumference * woPct / 100);
    }, 100);

    $('#ring-cal-value').textContent = `${Math.round(calPct)}%`;
    $('#ring-dur-value').textContent = `${Math.round(durPct)}%`;
    $('#ring-wo-value').textContent = `${Math.round(woPct)}%`;

    // Monthly grid (heatmap)
    renderMonthlyGrid();
}

function renderMonthlyGrid() {
    const grid = $('#monthly-grid');
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).getDay();

    let html = '';

    // Empty cells for days before month start
    for (let i = 0; i < firstDay; i++) {
        html += '<div class="month-day" style="opacity:0.2"></div>';
    }

    for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const dayWorkouts = workouts.filter(w => {
            const wd = new Date(w.date);
            return wd.getFullYear() === now.getFullYear() &&
                   wd.getMonth() === now.getMonth() &&
                   wd.getDate() === d;
        });
        const totalCal = dayWorkouts.reduce((s, w) => s + w.calories, 0);
        let level = '';
        if (totalCal > 0 && totalCal < 200) level = 'level-1';
        else if (totalCal >= 200 && totalCal < 500) level = 'level-2';
        else if (totalCal >= 500) level = 'level-3';

        const isCurrentDay = d === now.getDate();
        html += `<div class="month-day ${level}" title="Day ${d}: ${totalCal} cal" style="${isCurrentDay ? 'outline: 2px solid var(--accent); outline-offset: 1px;' : ''}"></div>`;
    }

    grid.innerHTML = html;
}

// ========== BMI Calculator ==========
function initBMI() {
    $('#bmi-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const weight = parseFloat($('#bmi-weight').value);
        const height = parseFloat($('#bmi-height').value) / 100;

        if (weight && height) {
            const bmi = weight / (height * height);
            displayBMI(bmi);
        }
    });
}

function displayBMI(bmi) {
    const card = $('#bmi-result-card');
    card.style.display = 'block';

    $('#bmi-value').textContent = bmi.toFixed(1);

    let category, tips, position;
    if (bmi < 18.5) {
        category = 'Underweight';
        position = (bmi / 18.5) * 25;
        tips = '💡 Consider increasing calorie intake with nutrient-dense foods. Focus on complex carbs, healthy fats, and protein-rich meals. Strength training can help build muscle mass.';
    } else if (bmi < 25) {
        category = 'Normal Weight';
        position = 25 + ((bmi - 18.5) / 6.5) * 25;
        tips = '✅ Great job! Maintain your healthy weight with balanced nutrition and regular exercise. Aim for 150 minutes of moderate activity per week.';
    } else if (bmi < 30) {
        category = 'Overweight';
        position = 50 + ((bmi - 25) / 5) * 25;
        tips = '⚠️ Consider increasing physical activity and focusing on a balanced diet. Small, sustainable changes like walking 30 minutes daily can make a big difference.';
    } else {
        category = 'Obese';
        position = Math.min(75 + ((bmi - 30) / 10) * 25, 98);
        tips = '🏥 It\'s recommended to consult with a healthcare professional. Focus on gradual changes — even 5-10% weight loss can significantly improve health markers.';
    }

    $('#bmi-category').textContent = category;
    $('#bmi-indicator').style.left = `${position}%`;
    $('#bmi-tips').textContent = tips;
}

// ========== Goals Modal ==========
function initGoals() {
    $('#edit-goals-btn').addEventListener('click', () => {
        $('#goals-modal').classList.add('active');
        $('#goal-calories-input').value = goals.calories;
        $('#goal-duration-input').value = goals.duration;
        $('#goal-workouts-input').value = goals.workouts;
    });

    $('#goals-modal-close').addEventListener('click', () => {
        $('#goals-modal').classList.remove('active');
    });

    $('#goals-modal').addEventListener('click', (e) => {
        if (e.target === $('#goals-modal')) {
            $('#goals-modal').classList.remove('active');
        }
    });

    $('#goals-form').addEventListener('submit', (e) => {
        e.preventDefault();
        goals.calories = parseInt($('#goal-calories-input').value) || 500;
        goals.duration = parseInt($('#goal-duration-input').value) || 60;
        goals.workouts = parseInt($('#goal-workouts-input').value) || 2;
        Store.set('goals', goals);
        $('#goals-modal').classList.remove('active');
        updateDashboard();
        showToast('Goals updated!');
    });
}

// ========== Workout Plans ==========
const WORKOUT_PLANS = {
    beginner: [
        {
            day: 'Day 1 — Monday',
            title: 'Full Body Introduction',
            duration: '30 min',
            exercises: [
                { icon: '🚶', name: 'Brisk Walking', detail: '10 min' },
                { icon: '🦵', name: 'Bodyweight Squats', detail: '3 × 10' },
                { icon: '💪', name: 'Wall Push-ups', detail: '3 × 8' },
                { icon: '🧱', name: 'Plank Hold', detail: '3 × 20s' },
                { icon: '🧘', name: 'Stretching', detail: '5 min' }
            ],
            muscles: ['Full Body', 'Core']
        },
        {
            day: 'Day 2 — Tuesday',
            title: 'Rest & Recovery',
            rest: true
        },
        {
            day: 'Day 3 — Wednesday',
            title: 'Cardio Basics',
            duration: '25 min',
            exercises: [
                { icon: '🏃', name: 'Light Jogging', detail: '10 min' },
                { icon: '⭐', name: 'Jumping Jacks', detail: '3 × 15' },
                { icon: '🦵', name: 'Lunges', detail: '3 × 8 each' },
                { icon: '🧱', name: 'Mountain Climbers', detail: '3 × 10' },
                { icon: '🧘', name: 'Cool Down Stretch', detail: '5 min' }
            ],
            muscles: ['Cardio', 'Legs']
        },
        {
            day: 'Day 4 — Thursday',
            title: 'Rest & Recovery',
            rest: true
        },
        {
            day: 'Day 5 — Friday',
            title: 'Strength Foundations',
            duration: '30 min',
            exercises: [
                { icon: '🔥', name: 'Warm-up Walk', detail: '5 min' },
                { icon: '💪', name: 'Knee Push-ups', detail: '3 × 10' },
                { icon: '🦵', name: 'Glute Bridges', detail: '3 × 12' },
                { icon: '🏋️', name: 'Dumbbell Rows', detail: '3 × 10' },
                { icon: '🧱', name: 'Dead Bug', detail: '3 × 8 each' }
            ],
            muscles: ['Upper Body', 'Glutes', 'Core']
        },
        {
            day: 'Day 6 & 7',
            title: 'Weekend Rest',
            rest: true
        }
    ],
    intermediate: [
        {
            day: 'Day 1 — Monday',
            title: 'Push Day (Chest & Shoulders)',
            duration: '45 min',
            exercises: [
                { icon: '💪', name: 'Push-ups', detail: '4 × 15' },
                { icon: '🏋️', name: 'Dumbbell Bench Press', detail: '4 × 12' },
                { icon: '🏋️', name: 'Overhead Press', detail: '3 × 12' },
                { icon: '💪', name: 'Lateral Raises', detail: '3 × 15' },
                { icon: '🏋️', name: 'Tricep Dips', detail: '3 × 12' },
                { icon: '🧱', name: 'Plank', detail: '3 × 45s' }
            ],
            muscles: ['Chest', 'Shoulders', 'Triceps']
        },
        {
            day: 'Day 2 — Tuesday',
            title: 'Pull Day (Back & Biceps)',
            duration: '45 min',
            exercises: [
                { icon: '🏋️', name: 'Pull-ups / Assisted', detail: '4 × 8' },
                { icon: '🏋️', name: 'Bent-over Rows', detail: '4 × 12' },
                { icon: '💪', name: 'Bicep Curls', detail: '3 × 12' },
                { icon: '🏋️', name: 'Face Pulls', detail: '3 × 15' },
                { icon: '💪', name: 'Hammer Curls', detail: '3 × 12' }
            ],
            muscles: ['Back', 'Biceps', 'Rear Delts']
        },
        {
            day: 'Day 3 — Wednesday',
            title: 'Leg Day',
            duration: '50 min',
            exercises: [
                { icon: '🦵', name: 'Barbell Squats', detail: '4 × 10' },
                { icon: '🦵', name: 'Romanian Deadlift', detail: '4 × 10' },
                { icon: '🦵', name: 'Leg Press', detail: '3 × 12' },
                { icon: '🦵', name: 'Walking Lunges', detail: '3 × 12 each' },
                { icon: '🦵', name: 'Calf Raises', detail: '4 × 15' }
            ],
            muscles: ['Quads', 'Hamstrings', 'Glutes', 'Calves']
        },
        {
            day: 'Day 4 — Thursday',
            title: 'Active Recovery',
            rest: true
        },
        {
            day: 'Day 5 — Friday',
            title: 'HIIT & Core',
            duration: '40 min',
            exercises: [
                { icon: '⚡', name: 'Burpees', detail: '4 × 10' },
                { icon: '⚡', name: 'Box Jumps', detail: '4 × 8' },
                { icon: '⚡', name: 'Battle Ropes', detail: '4 × 30s' },
                { icon: '🧱', name: 'Russian Twists', detail: '3 × 20' },
                { icon: '🧱', name: 'Hanging Leg Raises', detail: '3 × 12' }
            ],
            muscles: ['Full Body', 'Core', 'Cardio']
        },
        {
            day: 'Day 6 & 7',
            title: 'Weekend Recovery',
            rest: true
        }
    ],
    advanced: [
        {
            day: 'Day 1 — Monday',
            title: 'Heavy Push',
            duration: '60 min',
            exercises: [
                { icon: '🏋️', name: 'Barbell Bench Press', detail: '5 × 5' },
                { icon: '🏋️', name: 'Incline Dumbbell Press', detail: '4 × 10' },
                { icon: '🏋️', name: 'Military Press', detail: '4 × 8' },
                { icon: '💪', name: 'Weighted Dips', detail: '4 × 10' },
                { icon: '💪', name: 'Cable Flyes', detail: '3 × 15' },
                { icon: '🧱', name: 'Ab Wheel Rollouts', detail: '3 × 12' }
            ],
            muscles: ['Chest', 'Shoulders', 'Triceps']
        },
        {
            day: 'Day 2 — Tuesday',
            title: 'Heavy Pull',
            duration: '60 min',
            exercises: [
                { icon: '🏋️', name: 'Deadlifts', detail: '5 × 5' },
                { icon: '🏋️', name: 'Weighted Pull-ups', detail: '4 × 8' },
                { icon: '🏋️', name: 'Barbell Rows', detail: '4 × 10' },
                { icon: '💪', name: 'Preacher Curls', detail: '3 × 12' },
                { icon: '🏋️', name: 'T-Bar Rows', detail: '3 × 10' }
            ],
            muscles: ['Back', 'Biceps', 'Traps']
        },
        {
            day: 'Day 3 — Wednesday',
            title: 'Legs - Power',
            duration: '60 min',
            exercises: [
                { icon: '🦵', name: 'Back Squats', detail: '5 × 5' },
                { icon: '🦵', name: 'Front Squats', detail: '4 × 8' },
                { icon: '🦵', name: 'Bulgarian Split Squat', detail: '3 × 10 each' },
                { icon: '🦵', name: 'Leg Curl', detail: '4 × 12' },
                { icon: '🦵', name: 'Standing Calf Raises', detail: '5 × 15' }
            ],
            muscles: ['Quads', 'Hamstrings', 'Glutes']
        },
        {
            day: 'Day 4 — Thursday',
            title: 'Active Recovery',
            rest: true
        },
        {
            day: 'Day 5 — Friday',
            title: 'Upper Hypertrophy',
            duration: '55 min',
            exercises: [
                { icon: '🏋️', name: 'Dumbbell Bench Press', detail: '4 × 12' },
                { icon: '🏋️', name: 'Cable Rows', detail: '4 × 12' },
                { icon: '💪', name: 'Arnold Press', detail: '4 × 10' },
                { icon: '💪', name: 'Skull Crushers', detail: '3 × 12' },
                { icon: '💪', name: 'Concentration Curls', detail: '3 × 12' }
            ],
            muscles: ['Chest', 'Back', 'Arms']
        },
        {
            day: 'Day 6 — Saturday',
            title: 'HIIT & Conditioning',
            duration: '45 min',
            exercises: [
                { icon: '⚡', name: 'Sprint Intervals', detail: '8 × 30s' },
                { icon: '⚡', name: 'Kettlebell Swings', detail: '4 × 15' },
                { icon: '⚡', name: 'Sled Push', detail: '4 × 20m' },
                { icon: '🧱', name: 'Dragon Flags', detail: '3 × 8' },
                { icon: '🧱', name: 'Weighted Plank', detail: '3 × 60s' }
            ],
            muscles: ['Full Body', 'Conditioning']
        },
        {
            day: 'Day 7 — Sunday',
            title: 'Rest Day',
            rest: true
        }
    ]
};

function renderWorkoutPlans(level) {
    const grid = $('#workout-plans-grid');
    const plans = WORKOUT_PLANS[level] || WORKOUT_PLANS.beginner;

    grid.innerHTML = plans.map(plan => {
        if (plan.rest) {
            return `<div class="plan-card plan-rest-card">
                <div class="plan-day">${plan.day}</div>
                <div class="plan-rest-icon">😌</div>
                <div class="plan-title">${plan.title}</div>
                <div class="plan-rest-text">Rest is essential for muscle recovery and growth. Stay hydrated, get quality sleep, and light stretching is encouraged.</div>
            </div>`;
        }
        return `<div class="plan-card">
            <div class="plan-card-header">
                <div>
                    <div class="plan-day">${plan.day}</div>
                    <div class="plan-title">${plan.title}</div>
                </div>
                <span class="plan-duration-badge">⏱️ ${plan.duration}</span>
            </div>
            <ul class="plan-exercises">
                ${plan.exercises.map(ex => `
                    <li class="plan-exercise">
                        <span class="plan-exercise-icon">${ex.icon}</span>
                        <span class="plan-exercise-name">${ex.name}</span>
                        <span class="plan-exercise-detail">${ex.detail}</span>
                    </li>
                `).join('')}
            </ul>
            <div class="plan-muscle-tags">
                ${plan.muscles.map(m => `<span class="muscle-tag">${m}</span>`).join('')}
            </div>
        </div>`;
    }).join('');
}

function initWorkoutPlans() {
    $$('.plan-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            $$('.plan-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            renderWorkoutPlans(tab.dataset.level);
        });
    });
    renderWorkoutPlans('beginner');
}

// ========== Diet & Nutrition ==========
const DIET_DATA = {
    lose: {
        calories: 1800,
        macros: { protein: 40, carbs: 30, fats: 30 },
        meals: [
            {
                time: 'Breakfast',
                name: 'Protein Power Start',
                icon: '🌅',
                cals: 400,
                foods: ['Egg white omelette with spinach & mushrooms', 'Whole wheat toast (1 slice)', 'Green tea or black coffee', 'Half a grapefruit']
            },
            {
                time: 'Mid-Morning Snack',
                name: 'Energy Boost',
                icon: '🍎',
                cals: 150,
                foods: ['Greek yogurt (low-fat, 100g)', 'Handful of almonds (10-12)', 'Green apple slices']
            },
            {
                time: 'Lunch',
                name: 'Lean & Clean',
                icon: '☀️',
                cals: 500,
                foods: ['Grilled chicken breast (150g)', 'Quinoa or brown rice (½ cup)', 'Steamed broccoli & bell peppers', 'Lemon-olive oil dressing']
            },
            {
                time: 'Afternoon Snack',
                name: 'Light Refuel',
                icon: '🥤',
                cals: 120,
                foods: ['Protein shake (whey, water-based)', 'Cucumber slices with hummus']
            },
            {
                time: 'Dinner',
                name: 'Light & Satisfying',
                icon: '🌙',
                cals: 450,
                foods: ['Baked salmon (120g)', 'Large mixed salad with greens', 'Roasted sweet potato (small)', 'Lemon herb seasoning']
            },
            {
                time: 'Evening',
                name: 'Optional Snack',
                icon: '🌜',
                cals: 80,
                foods: ['Chamomile tea', 'Cottage cheese (small bowl)']
            }
        ],
        tips: [
            { icon: '💧', text: 'Drink at least 3 liters of water daily. Dehydration is often mistaken for hunger.' },
            { icon: '🕐', text: 'Try intermittent fasting (16:8) — eat within an 8-hour window for better fat burning.' },
            { icon: '🥗', text: 'Fill half your plate with vegetables at every meal to stay full with fewer calories.' },
            { icon: '🚫', text: 'Avoid sugary drinks, processed snacks, and refined carbs. They spike insulin and promote fat storage.' },
            { icon: '😴', text: 'Get 7-9 hours of sleep. Poor sleep increases hunger hormones and cravings.' },
            { icon: '📝', text: 'Track your food intake for at least 2 weeks to build awareness of portion sizes.' }
        ]
    },
    maintain: {
        calories: 2200,
        macros: { protein: 30, carbs: 40, fats: 30 },
        meals: [
            {
                time: 'Breakfast',
                name: 'Balanced Morning',
                icon: '🌅',
                cals: 500,
                foods: ['Oatmeal with banana & berries', 'Scrambled eggs (2 whole eggs)', 'Whole wheat toast with peanut butter', 'Fresh orange juice']
            },
            {
                time: 'Mid-Morning Snack',
                name: 'Smart Snack',
                icon: '🍌',
                cals: 200,
                foods: ['Mixed nuts trail mix', 'Banana or apple', 'Green tea']
            },
            {
                time: 'Lunch',
                name: 'Complete Plate',
                icon: '☀️',
                cals: 600,
                foods: ['Grilled chicken or fish (150g)', 'Brown rice or whole wheat pasta', 'Steamed vegetables medley', 'Extra virgin olive oil drizzle']
            },
            {
                time: 'Afternoon Snack',
                name: 'Quick Fuel',
                icon: '🥤',
                cals: 200,
                foods: ['Greek yogurt with honey', 'Granola (small portion)', 'Dark chocolate square']
            },
            {
                time: 'Dinner',
                name: 'Wholesome Evening',
                icon: '🌙',
                cals: 550,
                foods: ['Lean meat or tofu stir-fry', 'Basmati rice or sweet potato', 'Mixed salad with avocado', 'Light soy sauce seasoning']
            },
            {
                time: 'Evening',
                name: 'Light Bite',
                icon: '🌜',
                cals: 150,
                foods: ['Herbal tea', 'Whole grain crackers with cheese']
            }
        ],
        tips: [
            { icon: '⚖️', text: 'Consistency is key — eating similar amounts daily prevents weight fluctuation.' },
            { icon: '🍽️', text: 'Eat a variety of colorful foods to ensure you get all essential micronutrients.' },
            { icon: '🥦', text: 'Include fiber-rich foods (30g/day) for digestive health and sustained energy.' },
            { icon: '💪', text: 'Balance your protein intake across all meals for optimal muscle maintenance.' },
            { icon: '🧠', text: 'Practice mindful eating — chew slowly and listen to your body\'s hunger cues.' },
            { icon: '🍳', text: 'Meal prep on weekends to maintain consistent nutrition throughout the week.' }
        ]
    },
    gain: {
        calories: 2800,
        macros: { protein: 35, carbs: 45, fats: 20 },
        meals: [
            {
                time: 'Breakfast',
                name: 'Mass Builder',
                icon: '🌅',
                cals: 650,
                foods: ['4 whole eggs scrambled with cheese', 'Oatmeal with banana, honey & peanut butter', '2 slices whole wheat toast', 'Glass of whole milk']
            },
            {
                time: 'Mid-Morning Snack',
                name: 'Calorie Booster',
                icon: '🥜',
                cals: 350,
                foods: ['Protein shake with milk & banana', 'Peanut butter on rice cakes', 'Trail mix (large handful)']
            },
            {
                time: 'Lunch',
                name: 'Power Plate',
                icon: '☀️',
                cals: 750,
                foods: ['Double chicken breast (250g)', 'White rice (large serving)', 'Avocado & mixed vegetables', 'Olive oil drizzle']
            },
            {
                time: 'Pre-Workout',
                name: 'Fuel Up',
                icon: '⚡',
                cals: 300,
                foods: ['Banana with peanut butter', 'Rice cakes or oat bar', 'Pre-workout drink (optional)']
            },
            {
                time: 'Post-Workout',
                name: 'Recovery Shake',
                icon: '🥤',
                cals: 400,
                foods: ['Whey protein (2 scoops) with milk', 'Banana & berries blend', 'Creatine (5g)']
            },
            {
                time: 'Dinner',
                name: 'Muscle Feast',
                icon: '🌙',
                cals: 700,
                foods: ['Steak or salmon (200g)', 'Pasta or large baked potato', 'Steamed broccoli & asparagus', 'Butter or cheese for extra calories']
            }
        ],
        tips: [
            { icon: '📈', text: 'Aim for a 300-500 calorie surplus daily for lean muscle gains without excess fat.' },
            { icon: '🥩', text: 'Consume 1.6-2.2g of protein per kg of body weight for optimal muscle synthesis.' },
            { icon: '⏰', text: 'Eat every 3-4 hours. Don\'t skip meals — consistency is crucial for gaining.' },
            { icon: '🏋️', text: 'Time carbs around workouts — eat complex carbs 1-2 hours before training.' },
            { icon: '💤', text: 'Muscles grow during rest. Get 8+ hours of sleep and take rest days seriously.' },
            { icon: '🥛', text: 'Liquid calories (shakes, smoothies) are your friend when struggling to eat enough.' }
        ]
    }
};

function renderDiet(goal) {
    const data = DIET_DATA[goal] || DIET_DATA.lose;

    // Update macro display
    const calsPerGram = { protein: 4, carbs: 4, fats: 9 };
    const proteinG = Math.round((data.calories * data.macros.protein / 100) / calsPerGram.protein);
    const carbsG = Math.round((data.calories * data.macros.carbs / 100) / calsPerGram.carbs);
    const fatsG = Math.round((data.calories * data.macros.fats / 100) / calsPerGram.fats);

    $('#diet-cal-badge').textContent = `~${data.calories} cal`;
    $('#macro-protein').textContent = `${data.macros.protein}%`;
    $('#macro-carbs').textContent = `${data.macros.carbs}%`;
    $('#macro-fats').textContent = `${data.macros.fats}%`;
    $('#macro-protein-g').textContent = `${proteinG}g`;
    $('#macro-carbs-g').textContent = `${carbsG}g`;
    $('#macro-fats-g').textContent = `${fatsG}g`;

    // Animate macro bars
    setTimeout(() => {
        $('#macro-protein-fill').style.width = `${data.macros.protein}%`;
        $('#macro-carbs-fill').style.width = `${data.macros.carbs}%`;
        $('#macro-fats-fill').style.width = `${data.macros.fats}%`;
    }, 100);

    // Render meal cards
    const mealsGrid = $('#meals-grid');
    mealsGrid.innerHTML = data.meals.map(meal => `
        <div class="meal-card">
            <div class="meal-card-header">
                <span class="meal-time-icon">${meal.icon}</span>
                <div class="meal-time-info">
                    <div class="meal-time-label">${meal.time}</div>
                    <div class="meal-time-name">${meal.name}</div>
                </div>
                <span class="meal-cal-badge">${meal.cals} cal</span>
            </div>
            <ul class="meal-foods">
                ${meal.foods.map(f => `
                    <li class="meal-food-item">
                        <span class="meal-food-dot"></span>
                        <span>${f}</span>
                    </li>
                `).join('')}
            </ul>
        </div>
    `).join('');

    // Render tips
    const tipsList = $('#diet-tips-list');
    tipsList.innerHTML = data.tips.map(tip => `
        <div class="diet-tip-item">
            <span class="diet-tip-icon">${tip.icon}</span>
            <span>${tip.text}</span>
        </div>
    `).join('');
}

function initDiet() {
    $$('.diet-goal-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            $$('.diet-goal-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderDiet(btn.dataset.goal);
        });
    });
    renderDiet('lose');
}

// ========== Initialize ==========
document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    initWorkoutForm();
    initHistory();
    initBMI();
    initGoals();
    initWorkoutPlans();
    initDiet();
    updateDashboard();
});
