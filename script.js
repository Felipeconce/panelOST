// --- Variables y Elementos ---
const botonAnadir = document.querySelector('.btn-add');
const cuerpoTabla = document.querySelector('tbody');
const modal = document.getElementById('modalTarea');
const cerrarModal = document.getElementById('cerrarModal');
const formTarea = document.getElementById('formTarea');
const busquedaInput = document.getElementById('busquedaTarea');

// Nuevos elementos para la clave de acceso
const passwordScreen = document.getElementById('password-screen');
const passwordInput = document.getElementById('password-input');
const passwordError = document.getElementById('password-error');
const accessButton = document.getElementById('access-button');
const appContainer = document.querySelector('.app-container');

const ACCESS_KEY = "latam2025";

// --- Funciones de Acceso ---
function checkAccess() {
    if (passwordInput.value === ACCESS_KEY) {
        passwordScreen.classList.add('hidden');
        appContainer.style.display = 'flex'; // Mostrar el contenido principal
        passwordError.style.display = 'none';
        passwordInput.value = '';
    } else {
        passwordError.style.display = 'block';
        passwordInput.value = '';
    }
}

accessButton.addEventListener('click', checkAccess);
passwordInput.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        checkAccess();
    }
});

// --- Manejo de Modal ---
function mostrarModal() {
    modal.style.display = 'block';
    // Si no es edición, quitar modo-edicion
    modal.classList.remove('modo-edicion');
}
function ocultarModal() {
    modal.style.display = 'none';
    formTarea.reset();
    modal.classList.remove('modo-edicion');
    const mensajeError = document.getElementById('mensajeError');
    mensajeError.style.display = 'none';
    mensajeError.textContent = '';
}

botonAnadir.addEventListener('click', mostrarModal);
cerrarModal.addEventListener('click', ocultarModal);
window.addEventListener('click', (e) => {
    if (e.target === modal) ocultarModal();
});

// --- LocalStorage ---
function obtenerTareas() {
    return JSON.parse(localStorage.getItem('tareas')) || [];
}
function guardarTareas(tareas) {
    try {
        localStorage.setItem('tareas', JSON.stringify(tareas));
    } catch (e) {
        mostrarFeedback('Error al guardar tareas. Memoria local llena o corrupta.', 4000);
    }
}

let sortColumn = null;
let sortAsc = true;
let responsableFiltroGlobal = null;
let estadoFiltroGlobal = null;
let prioridadFiltroGlobal = null;

function actualizarContadores() {
    const tareas = obtenerTareas();
    const responsables = [
        {nombre: 'Todos', id: 'cont-todos'},
        {nombre: 'Daniel Escobar', id: 'cont-daniel'},
        {nombre: 'Javiera Follert', id: 'cont-javiera'},
        {nombre: 'Juan Felipe Peña', id: 'cont-juan'},
        {nombre: 'Alvaro Opazo', id: 'cont-alvaro'},
        {nombre: 'Rocío Fernández', id: 'cont-rocio'}
    ];

    const totalTareasEquipo = tareas.length;
    const completadasEquipo = tareas.filter(t => t.estado === 'completada').length;

    responsables.forEach(r => {
        let total, completadas;
        if (r.nombre === 'Todos') {
            total = totalTareasEquipo;
            completadas = completadasEquipo;
        } else {
            total = tareas.filter(t => t.responsable === r.nombre).length;
            completadas = tareas.filter(t => t.responsable === r.nombre && t.estado === 'completada').length;
        }
        const contadorElement = document.getElementById(r.id);
        if (contadorElement) {
            contadorElement.textContent = `${completadas}/${total}`;
        }
    });
}

// --- Segmentadores por responsable ---
document.querySelectorAll('.btn-segmentador').forEach(btn => {
    btn.addEventListener('click', function() {
        Array.from(document.querySelectorAll('.btn-segmentador')).forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const responsable = this.getAttribute('data-responsable');
        responsableFiltroGlobal = responsable === 'Todos' ? null : responsable;
        renderizarTareas(busquedaInput.value, responsableFiltroGlobal, estadoFiltroGlobal, prioridadFiltroGlobal);
    });
});

// --- Funciones de Formato ---
function formatoDiaMes(fechaStr) {
    if (!fechaStr) return '';
    const fecha = new Date(fechaStr);
    if (isNaN(fecha)) return '';
    const meses = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
    return `${fecha.getDate()} de ${meses[fecha.getMonth()]}`;
}

// --- Renderizar Tareas ---
function renderizarTareas(filtro = '', responsableFiltro = null, estadoFiltro = null, prioridadFiltro = null) {
    let tareas = obtenerTareas();
    // Buscador avanzado por cualquier campo
    tareas = tareas.filter(t => {
        const texto = `${t.nombre} ${t.responsable} ${t.fecha} ${t.prioridad} ${t.estado}`.toLowerCase();
        return texto.includes(filtro.toLowerCase());
    });
    // Filtros combinados
    if (responsableFiltro) tareas = tareas.filter(t => t.responsable === responsableFiltro);
    if (estadoFiltro) tareas = tareas.filter(t => t.estado === estadoFiltro);
    if (prioridadFiltro) tareas = tareas.filter(t => t.prioridad === prioridadFiltro);
    // Ordenamiento
    if (sortColumn) {
        tareas.sort((a, b) => {
            if (a[sortColumn] < b[sortColumn]) return sortAsc ? -1 : 1;
            if (a[sortColumn] > b[sortColumn]) return sortAsc ? 1 : -1;
            return 0;
        });
    }
    cuerpoTabla.innerHTML = '';
    tareas.forEach((tarea, idx) => {
        const historial = tarea.historial ? tarea.historial.map(h => `${h.accion} el ${h.fecha}`).join('\n') : '';
        const fechaCreada = formatoDiaMes(tarea.creada);
        const fechaPlazo = formatoDiaMes(tarea.fecha);
        cuerpoTabla.innerHTML += `
            <tr data-idx="${idx}">
                <td title="${historial}">${tarea.nombre}</td>
                <td>${fechaCreada}</td>
                <td>${tarea.responsable}</td>
                <td>${fechaPlazo}</td>
                <td><span class="badge priority-${tarea.prioridad}">${tarea.prioridad.charAt(0).toUpperCase() + tarea.prioridad.slice(1)}</span></td>
                <td><span class="status status-${tarea.estado}">${tarea.estado === 'proceso' ? 'En Proceso' : tarea.estado.charAt(0).toUpperCase() + tarea.estado.slice(1)}</span></td>
                <td>${tarea.comentarios ? tarea.comentarios : ''}</td>
                <td>
                    <button class="btn-editar" data-idx="${idx}"><i class="fas fa-edit"></i></button>
                    <button class="btn-eliminar" data-idx="${idx}"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `;
    });
    actualizarContadores();
    actualizarGraficaCumplimiento();
}

// Ordenar por columnas
Array.from(document.querySelectorAll('th.sortable')).forEach(th => {
    th.addEventListener('click', function() {
        const col = th.getAttribute('data-sort');
        if (sortColumn === col) {
            sortAsc = !sortAsc;
        } else {
            sortColumn = col;
            sortAsc = true;
        }
        renderizarTareas(busquedaInput.value, responsableFiltroGlobal, estadoFiltroGlobal, prioridadFiltroGlobal);
    });
});

// --- Añadir Tarea ---
formTarea.addEventListener('submit', function(e) {
    e.preventDefault();
    const mensajeError = document.getElementById('mensajeError');
    mensajeError.style.display = 'none';
    mensajeError.textContent = '';

    const nombre = document.getElementById('nombreTarea').value.trim();
    const responsable = document.getElementById('responsableTarea').value;
    const fecha = document.getElementById('fechaTarea').value;
    const prioridad = document.getElementById('prioridadTarea').value;
    const estado = document.getElementById('estadoTarea').value;
    const comentarios = document.getElementById('comentariosTarea').value;

    // Validación de campos obligatorios
    if (!nombre || !responsable || !fecha || !prioridad || !estado) {
        mensajeError.textContent = 'Por favor, completa todos los campos obligatorios.';
        mensajeError.style.display = 'block';
        return;
    }
    // Validar que la fecha no sea anterior a hoy
    const hoy = new Date();
    hoy.setHours(0,0,0,0);
    const fechaTarea = new Date(fecha);
    if (fechaTarea < hoy) {
        mensajeError.textContent = 'La fecha de la tarea no puede ser anterior a hoy.';
        mensajeError.style.display = 'block';
        return;
    }

    const now = new Date();
    const creada = now.toISOString();
    const nuevaTarea = {
        nombre,
        responsable,
        fecha,
        prioridad,
        estado,
        comentarios,
        creada
    };
    const tareas = obtenerTareas();
    const editIdx = formTarea.getAttribute('data-edit-idx');
    if (editIdx !== null) {
        nuevaTarea.creada = tareas[editIdx].creada;
        nuevaTarea.historial = tareas[editIdx].historial || [];
        nuevaTarea._edit = true;
        tareas[editIdx] = nuevaTarea;
        formTarea.removeAttribute('data-edit-idx');
    } else {
        nuevaTarea.historial = [];
        tareas.push(nuevaTarea);
    }
    guardarTareas(tareas);
    renderizarTareas(busquedaInput.value);
    ocultarModal();
});

// --- Eliminar Tarea ---
cuerpoTabla.addEventListener('click', function(e) {
    if (e.target.closest('.btn-eliminar')) {
        const idx = e.target.closest('.btn-eliminar').dataset.idx;
        const tareas = obtenerTareas();
        if (confirm('¿Estás seguro de que deseas eliminar esta tarea?')) {
            tareas.splice(idx, 1);
            guardarTareas(tareas);
            renderizarTareas(busquedaInput.value);
        }
    }
    if (e.target.closest('.btn-editar')) {
        const idx = e.target.closest('.btn-editar').dataset.idx;
        const tareas = obtenerTareas();
        const tarea = tareas[idx];
        document.getElementById('nombreTarea').value = tarea.nombre;
        document.getElementById('responsableTarea').value = tarea.responsable;
        document.getElementById('fechaTarea').value = tarea.fecha;
        document.getElementById('prioridadTarea').value = tarea.prioridad;
        document.getElementById('estadoTarea').value = tarea.estado;
        document.getElementById('comentariosTarea').value = tarea.comentarios || '';
        formTarea.setAttribute('data-edit-idx', idx);
        modal.style.display = 'block';
        modal.classList.add('modo-edicion');
    }
});

// --- Buscar Tarea ---
busquedaInput.addEventListener('input', function() {
    renderizarTareas(this.value, responsableFiltroGlobal, estadoFiltroGlobal, prioridadFiltroGlobal);
});

// --- Notificaciones ---
function mostrarNotificacionVencimiento() {
    const tareas = obtenerTareas();
    const hoy = new Date('2025-07-22'); // Fecha actual del contexto
    const proximas = tareas.filter(t => {
        if (!t.fecha) return false;
        const fechaTarea = new Date(t.fecha);
        const diff = (fechaTarea - hoy) / (1000 * 60 * 60 * 24);
        return diff >= 0 && diff <= 2;
    });
    if (proximas.length > 0) {
        mostrarFeedback(`¡${proximas.length} tarea(s) próxima(s) a vencer en 2 días!`, 4000);
    }
}

function mostrarFeedback(mensaje, tiempo = 2500) {
    let feedback = document.querySelector('.feedback');
    if (!feedback) {
        feedback = document.createElement('div');
        feedback.className = 'feedback';
        document.body.appendChild(feedback);
    }
    feedback.textContent = mensaje;
    feedback.classList.add('show');
    setTimeout(() => feedback.classList.remove('show'), tiempo);
}

// --- Función para actualizar gráfica de cumplimiento ---
function actualizarGraficaCumplimiento() {
    const tareas = obtenerTareas();
    const responsables = [
        {nombre: 'Todos', miniBarra: 'mini-barra-todos', miniPorcentaje: 'mini-porcentaje-todos'},
        {nombre: 'Daniel Escobar', barra: 'barra-daniel', porcentaje: 'porcentaje-daniel', miniBarra: 'mini-barra-daniel', miniPorcentaje: 'mini-porcentaje-daniel'},
        {nombre: 'Javiera Follert', barra: 'barra-javiera', porcentaje: 'porcentaje-javiera', miniBarra: 'mini-barra-javiera', miniPorcentaje: 'mini-porcentaje-javiera'},
        {nombre: 'Juan Felipe Peña', barra: 'barra-juan', porcentaje: 'porcentaje-juan', miniBarra: 'mini-barra-juan', miniPorcentaje: 'mini-porcentaje-juan'},
        {nombre: 'Alvaro Opazo', barra: 'barra-alvaro', porcentaje: 'porcentaje-alvaro', miniBarra: 'mini-barra-alvaro', miniPorcentaje: 'mini-porcentaje-alvaro'},
        {nombre: 'Rocío Fernández', barra: 'barra-rocio', porcentaje: 'porcentaje-rocio', miniBarra: 'mini-barra-rocio', miniPorcentaje: 'mini-porcentaje-rocio'}
    ];

    // Calcular total y completadas para el equipo completo
    const totalTareasEquipo = tareas.length;
    const completadasEquipo = tareas.filter(t => t.estado === 'completada').length;
    const porcentajeEquipo = totalTareasEquipo ? Math.round((completadasEquipo / totalTareasEquipo) * 100) : 0;

    responsables.forEach(r => {
        let total, completadas, porcentaje;

        if (r.nombre === 'Todos') {
            total = totalTareasEquipo;
            completadas = completadasEquipo;
            porcentaje = porcentajeEquipo;
        } else {
            total = tareas.filter(t => t.responsable === r.nombre).length;
            completadas = tareas.filter(t => t.responsable === r.nombre && t.estado === 'completada').length;
            porcentaje = total ? Math.round((completadas / total) * 100) : 0;
        }

        const barra = document.getElementById(r.barra);
        const texto = document.getElementById(r.porcentaje);
        if (barra) barra.style.width = porcentaje + '%';
        if (texto) texto.textContent = porcentaje + '%';

        // Mini barra en segmentador
        const miniBarra = document.getElementById(r.miniBarra);
        if (miniBarra) miniBarra.style.width = porcentaje + '%';
        const miniPorcentaje = document.getElementById(r.miniPorcentaje);
        if (miniPorcentaje) miniPorcentaje.textContent = porcentaje + '%';
    });
}

// --- Inicializar con tareas de ejemplo si no hay ---
if (obtenerTareas().length === 0) {
    localStorage.removeItem('tareas');
    guardarTareas([
        {nombre: 'Diseñar wireframes de la página de inicio', responsable: 'Daniel Escobar', fecha: '2025-07-25', prioridad: 'alta', estado: 'proceso', comentarios: 'Wireframes para la nueva web.'},
        {nombre: 'Desarrollar el formulario de contacto', responsable: 'Javiera Follert', fecha: '2025-07-28', prioridad: 'media', estado: 'pendiente', comentarios: 'Formulario con validación.'},
        {nombre: 'Configurar Google Analytics en el sitio', responsable: 'Juan Felipe Peña', fecha: '2025-07-22', prioridad: 'baja', estado: 'proceso', comentarios: 'Integrar con GA4.'},
        {nombre: 'Definir paleta de colores y tipografías', responsable: 'Alvaro Opazo', fecha: '2025-07-18', prioridad: 'alta', estado: 'completada', comentarios: 'Colores y fuentes HP.'},
        {nombre: 'Revisión de contenido', responsable: 'Rocío Fernández', fecha: '2025-07-23', prioridad: 'media', estado: 'pendiente', comentarios: 'Revisar textos legales.'}
    ]);
}
renderizarTareas();
actualizarContadores();
actualizarGraficaCumplimiento();
window.addEventListener('DOMContentLoaded', mostrarNotificacionVencimiento);