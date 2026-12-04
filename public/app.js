const API_URL = window.location.hostname === 'localhost' ? 'http://localhost:3000/api' : '/api'; // Apuntando al backend local, ojalá no cambie de puerto de sorpresa :P
let isRegistering = false;
let tareasCache = []; // Guardar las tareas en memoria para filtrar rápido costó pensarlo un poco, pero salva la vida

const authSection = document.getElementById('auth-section');
const appSection = document.getElementById('app-section');
const mainContainer = document.getElementById('main-container');
const tasksContainer = document.getElementById('tasks-container');
const congratsBanner = document.getElementById('congrats-banner');

// --- SISTEMA DE SONIDOS SINTÉTICOS ---
// Programar frecuencias con AudioContext a puro oído fue un buen reto, pero quedó bien chido :D
function reproducirSonido(tipo) {
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        const now = audioCtx.currentTime;

        if (tipo === 'click') {
            osc.frequency.setValueAtTime(400, now);
            osc.frequency.exponentialRampToValueAtTime(800, now + 0.08);
            gainNode.gain.setValueAtTime(0.15, now);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
            osc.start(now);
            osc.stop(now + 0.08);
        } else if (tipo === 'success') {
            osc.frequency.setValueAtTime(523.25, now);
            osc.frequency.setValueAtTime(659.25, now + 0.1);
            osc.frequency.setValueAtTime(783.99, now + 0.2);
            gainNode.gain.setValueAtTime(0.2, now);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
            osc.start(now);
            osc.stop(now + 0.35);
        } else if (tipo === 'delete') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(300, now);
            osc.frequency.exponentialRampToValueAtTime(100, now + 0.2);
            gainNode.gain.setValueAtTime(0.2, now);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
            osc.start(now);
            osc.stop(now + 0.2);
        } else if (tipo === 'tada') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.setValueAtTime(554.37, now + 0.1);
            osc.frequency.setValueAtTime(659.25, now + 0.2);
            osc.frequency.setValueAtTime(880, now + 0.3);
            gainNode.gain.setValueAtTime(0.25, now);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
            osc.start(now);
            osc.stop(now + 0.5);
        } else if (tipo === 'party') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(523.25, now);
            osc.frequency.setValueAtTime(659.25, now + 0.15);
            osc.frequency.setValueAtTime(783.99, now + 0.3);
            osc.frequency.setValueAtTime(1046.50, now + 0.45);
            gainNode.gain.setValueAtTime(0.3, now);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.7);
            osc.start(now);
            osc.stop(now + 0.7);
        } else if (tipo === 'bye') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(600, now);
            osc.frequency.exponentialRampToValueAtTime(150, now + 0.5);
            gainNode.gain.setValueAtTime(0.3, now);
            gainNode.gain.linearRampToValueAtTime(0.01, now + 0.5);
            osc.start(now);
            osc.stop(now + 0.5);
        }
    } catch (e) {} // Si el navegador bloquea el audio, ni modo, no truenes la app :P
}

// Leer el rol desde el JWT sin instalar librerías extra dio guerra al principio, pero con atob salió bien
function obtenerUsuarioDesdeToken() {
    const token = localStorage.getItem('token');
    if (!token) return null;
    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        return payload;
    } catch (e) {
        return null;
    }
}

// Ajustar lo que ve el usuario según su rol (user vs admin)
function actualizarInterfazRol() {
    const user = obtenerUsuarioDesdeToken();
    const roleBadge = document.getElementById('user-role-badge');
    const adminWrapper = document.getElementById('admin-all-wrapper');
    const role = user?.role || 'user';

    if (roleBadge) {
        roleBadge.textContent = `Usuario: ${user?.email || ''} · Rol: ${role.toUpperCase()}`;
    }
    if (adminWrapper) {
        adminWrapper.style.display = role === 'admin' ? 'inline-flex' : 'none'; // Solo el jefe admin ve este switch :P
    }
}

// Revisar sesión al cargar
window.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('token');
    if (token) {
        activarModoApp();
    }
});

function activarModoApp() {
    authSection.classList.add('hidden');
    appSection.classList.remove('hidden');
    document.body.classList.add('in-app');
    actualizarInterfazRol();
    cargarConsejoExterno();
    cargarTareas();
}

// Manejar Login / Registro (alternar pestañas y limpiar contraseñas tiene sus mañas)
async function manejarAuth() {
    reproducirSonido('click');
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    if (!email || !password) {
        alert('Por favor completa todos los campos');
        return;
    }

    const endpoint = isRegistering ? '/register' : '/login';

    try {
        const response = await fetch(`${API_URL}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await response.json();

        if (!response.ok) throw new Error(data.error || 'Ocurrió un error');

        if (isRegistering) {
            reproducirSonido('success');
            alert('¡Registro exitoso! Ahora inicia sesión.');
            if (typeof cambiarTab === 'function') cambiarTab(false);
            else isRegistering = false;
            document.getElementById('password').value = '';
        } else {
            reproducirSonido('success');
            localStorage.setItem('token', data.token);
            activarModoApp();
        }
    } catch (err) {
        alert('Error: ' + err.message);
    }
}

// Consultar API externa vía backend (manejar fallos y mensajes de respaldo costó afinarse)
async function cargarConsejoExterno() {
    const tipText = document.getElementById('external-tip-text');
    const tipSource = document.getElementById('external-tip-source');
    if (!tipText) return;

    tipText.textContent = 'Consultando servicio externo...';

    try {
        const response = await fetch(`${API_URL}/external-tip`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'No se pudo obtener el dato externo');
        }

        tipText.textContent = `💡 "${data.advice}"`;
        if (tipSource) {
            tipSource.textContent = `Fuente: ${data.source}${data.warning ? ' (' + data.warning + ')' : ''}`;
        }
    } catch (err) {
        tipText.textContent = 'No se pudo cargar el consejo externo en este momento.';
        if (tipSource) tipSource.textContent = `Detalle: ${err.message}`;
    }
}

// Cargar Tareas desde el backend
async function cargarTareas() {
    try {
        const verTodasAdmin = document.getElementById('filter-admin-all')?.checked;
        const query = verTodasAdmin ? '?all=true' : ''; // Parametrito especial para admin ;)

        const response = await fetch(`${API_URL}/tasks${query}`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        const tareas = await response.json();

        if (!response.ok) {
            throw new Error(tareas.error || 'Error al cargar tareas');
        }

        tareasCache = Array.isArray(tareas) ? tareas : [];
        renderizarTareas();
    } catch (err) {
        console.error('Error al cargar tareas:', err);
        tasksContainer.innerHTML = `<p style="text-align: center; color: #ef4444; font-size: 13px;">Error al cargar tareas: ${escapeHTML(err.message)}</p>`;
    }
}

// Renderizar tareas aplicando filtros (combinar estado + prioridad sin que se peleen fue clave)
function renderizarTareas() {
    const statusFilter = document.getElementById('filter-status')?.value || 'all';
    const priorityFilter = document.getElementById('filter-priority')?.value || 'all';

    const filtradas = tareasCache.filter(tarea => {
        const estaCompletada = Boolean(tarea.completed);
        const cumpleEstado =
            statusFilter === 'all' ||
            (statusFilter === 'completed' && estaCompletada) ||
            (statusFilter === 'pending' && !estaCompletada);

        const prioridadTarea = (tarea.priority || 'media').toLowerCase();
        const cumplePrioridad =
            priorityFilter === 'all' || prioridadTarea === priorityFilter;

        return cumpleEstado && cumplePrioridad;
    });

    tasksContainer.innerHTML = '';
    if (filtradas.length === 0) {
        tasksContainer.innerHTML = `<p style="text-align: center; color: #94a3b8; font-size: 14px; margin-top: 25px;">No hay tareas que coincidan con el filtro seleccionado. ✨</p>`;
        congratsBanner.style.display = 'none';
        return;
    }

    filtradas.forEach((tarea, index) => {
        const priorityClass = `priority-${tarea.priority || 'media'}`;
        const priorityText = (tarea.priority || 'media').toUpperCase();
        const isCompleted = tarea.completed ? 'completed' : '';
        const isChecked = tarea.completed ? 'checked' : '';
        const ownerTag = tarea.owner_email ? `<span style="font-size: 11px; color: #6366f1;">(${escapeHTML(tarea.owner_email)})</span>` : '';

        const div = document.createElement('div');
        div.className = `task-card ${isCompleted}`;
        div.id = `task-${tarea.id}`;
        div.innerHTML = `
            <div class="task-left">
                <input type="checkbox" class="task-checkbox" ${isChecked} onchange="toggleCompletar(${tarea.id}, this)">
                <div class="task-info">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 2px; flex-wrap: wrap;">
                        <span class="task-title">${escapeHTML(tarea.title)}</span>
                        <span class="priority-badge ${priorityClass}">${priorityText}</span>
                        ${ownerTag}
                    </div>
                    <p class="task-desc">${escapeHTML(tarea.description || '')}</p>
                </div>
            </div>
            <div class="task-actions">
                <div class="task-buttons-row">
                    <button class="btn-edit" onclick="reproducirSonido('click'); prepararEdicion(${tarea.id}, '${escapeAttr(tarea.title)}', '${escapeAttr(tarea.description || '')}', '${tarea.priority || 'media'}', ${tarea.completed || 0})">Editar</button>
                    <button class="btn-delete" onclick="eliminarTarea(${tarea.id})">Borrar</button>
                </div>
                <div class="task-buttons-row" style="margin-top: 4px;">
                    ${index > 0 ? `<button class="btn-move" onclick="moverTarea(${index}, -1)" title="Subir posición">⬆️</button>` : ''}
                    ${index < filtradas.length - 1 ? `<button class="btn-move" onclick="moverTarea(${index}, 1)" title="Bajar posición">⬇️</button>` : ''}
                </div>
            </div>
        `;
        tasksContainer.appendChild(div);
    });

    verificarTodasCompletadas();
}

// Marcar como completada y verificar si se completaron todas (sacar prioridad del badge tuvo su chiste :P)
function toggleCompletar(id, checkbox) {
    const card = document.getElementById(`task-${id}`);
    const title = card.querySelector('.task-title').textContent;
    const desc = card.querySelector('.task-desc').textContent;

    let priorityBadge = 'media';
    if (card.querySelector('.priority-alta')) priorityBadge = 'alta';
    else if (card.querySelector('.priority-baja')) priorityBadge = 'baja';

    if (checkbox.checked) {
        card.classList.add('completed');
        reproducirSonido('tada');
        try {
            confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
        } catch (e) {}
    } else {
        card.classList.remove('completed');
        reproducirSonido('click');
    }

    fetch(`${API_URL}/tasks/${id}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ title, description: desc, priority: priorityBadge, completed: checkbox.checked ? 1 : 0 })
    }).then(() => {
        const item = tareasCache.find(t => t.id === id);
        if (item) item.completed = checkbox.checked ? 1 : 0;
        verificarTodasCompletadas();
    });
}

// Revisar si todas las tareas visibles están listas para soltar confeti a lo grande
function verificarTodasCompletadas() {
    const tarjetas = document.querySelectorAll('.task-card');
    if (tarjetas.length === 0) {
        congratsBanner.style.display = 'none';
        return;
    }

    let todasListas = true;
    tarjetas.forEach(card => {
        if (!card.classList.contains('completed')) {
            todasListas = false;
        }
    });

    if (todasListas) {
        congratsBanner.style.display = 'block';
        reproducirSonido('party');
        try {
            confetti({
                particleCount: 150,
                spread: 100,
                origin: { y: 0.4 }
            });
        } catch (e) {}
    } else {
        congratsBanner.style.display = 'none';
    }
}

// Mover tarea visualmente (manipular nodos del DOM sin perder el orden costó un par de pruebas)
function moverTarea(index, direccion) {
    reproducirSonido('click');
    const cards = Array.from(tasksContainer.children);
    const targetIndex = index + direccion;
    if (targetIndex >= 0 && targetIndex < cards.length) {
        if (direccion < 0) {
            tasksContainer.insertBefore(cards[index], cards[targetIndex]);
        } else {
            tasksContainer.insertBefore(cards[targetIndex], cards[index]);
        }
    }
}

// Crear o Actualizar Tarea (reutilizar el mismo formulario para crear y editar fue lo que más revisión pidió)
async function guardarTarea(e) {
    e.preventDefault();
    reproducirSonido('success');
    const taskId = document.getElementById('editing-task-id').value;
    const title = document.getElementById('task-title').value;
    const description = document.getElementById('task-desc').value;
    const priority = document.getElementById('task-priority').value;
    const currentCompleted = document.getElementById('editing-task-completed').value;

    const endpoint = taskId ? `${API_URL}/tasks/${taskId}` : `${API_URL}/tasks`;
    const method = taskId ? 'PUT' : 'POST';
    const completedVal = taskId ? parseInt(currentCompleted || 0) : 0;

    try {
        const res = await fetch(endpoint, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({ title, description, priority, completed: completedVal })
        });

        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.error || 'No se pudo guardar la tarea');
        }

        cancelarEdicion();
        cargarTareas();
    } catch (err) {
        console.error('Error al guardar tarea:', err);
        alert('Error al guardar tarea: ' + err.message);
    }
}

function prepararEdicion(id, title, description, priority, completed) {
    document.getElementById('editing-task-id').value = id;
    document.getElementById('task-title').value = title;
    document.getElementById('task-desc').value = description;
    document.getElementById('task-priority').value = priority;
    document.getElementById('editing-task-completed').value = completed;

    document.getElementById('task-submit-btn').textContent = 'Actualizar Tarea';
    document.getElementById('task-cancel-btn').style.display = 'block';
    document.getElementById('task-title').focus();
}

function cancelarEdicion() {
    reproducirSonido('click');
    document.getElementById('editing-task-id').value = '';
    document.getElementById('task-title').value = '';
    document.getElementById('task-desc').value = '';
    document.getElementById('task-priority').value = 'media';
    document.getElementById('editing-task-completed').value = '0';

    document.getElementById('task-submit-btn').textContent = 'Añadir Tarea';
    document.getElementById('task-cancel-btn').style.display = 'none';
}

// Eliminar Tarea (esperar 300ms a que termine la animación antes de borrar da buen efecto)
async function eliminarTarea(id) {
    reproducirSonido('delete');
    const card = document.getElementById(`task-${id}`);
    if (card) {
        card.classList.add('deleting');
    }

    setTimeout(async () => {
        try {
            await fetch(`${API_URL}/tasks/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            });
            cargarTareas();
        } catch (err) {
            console.error('Error al eliminar tarea:', err);
        }
    }, 300);
}

// Cerrar Sesión con despedida animada
function cerrarSesionConEstilo() {
    reproducirSonido('bye');
    mainContainer.classList.add('goodbye-animation');

    setTimeout(() => {
        localStorage.removeItem('token');
        tareasCache = [];
        appSection.classList.add('hidden');
        authSection.classList.remove('hidden');
        document.body.classList.remove('in-app');
        document.getElementById('email').value = '';
        document.getElementById('password').value = '';
        mainContainer.classList.remove('goodbye-animation');
    }, 650);
}

// Funciones auxiliares (escapar caracteres con códigos ASCII nos salvó de comillas rebeldes :P)
function escapeHTML(str) {
    return String(str)
        .replace(/&/g, String.fromCharCode(38) + 'amp;')
        .replace(/</g, String.fromCharCode(38) + 'lt;')
        .replace(/>/g, String.fromCharCode(38) + 'gt;')
        .replace(/'/g, String.fromCharCode(38) + '#39;')
        .replace(/"/g, String.fromCharCode(38) + 'quot;');
}

function escapeAttr(str) {
    return String(str)
        .replace(/'/g, String.fromCharCode(92, 39))
        .replace(/"/g, String.fromCharCode(38) + 'quot;');
}