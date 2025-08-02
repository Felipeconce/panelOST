document.addEventListener('DOMContentLoaded', () => {
    // --- Variables y Elementos ---
    const botonAnadir = document.getElementById('btn-add-task');
    const cuerpoTabla = document.querySelector('tbody');
    const modal = document.getElementById('modalTarea');
    const cerrarModal = document.getElementById('cerrarModal');
    const formTarea = document.getElementById('formTarea');
    const busquedaInput = document.getElementById('busquedaTarea');
    const filtroEstado = document.getElementById('filtroEstado');
    const filtroPrioridad = document.getElementById('filtroPrioridad');
    const noTasksMessage = document.getElementById('no-tasks-message');

    // Nuevos elementos para la clave de acceso
    const passwordScreen = document.getElementById('password-screen');
    const passwordInput = document.getElementById('password-input');
    const passwordError = document.getElementById('password-error');
    const accessButton = document.getElementById('access-button');
    const appContainer = document.querySelector('.app-container');
    const togglePasswordVisibility = document.getElementById('toggle-password-visibility');

    const USER_ACCESS_MAP = {
        "rocio2025": "Rocío Fernández",
        "javiera2025": "Javiera Follert",
        "daniel2025": "Daniel Escobar",
        "juan2025": "Juan Felipe Peña",
        "alvaro2025": "Alvaro Opazo"
    };
    const SESSION_KEY = "taskPanelAccess";
    const USER_NAME_KEY = "taskPanelUserName"; // Nueva clave para almacenar el nombre de usuario

    let currentUser = null; // Variable global para el usuario actual

    // --- Funciones de Acceso ---
    function checkAccess() {
        const enteredPassword = passwordInput.value;
        if (USER_ACCESS_MAP[enteredPassword]) {
            currentUser = USER_ACCESS_MAP[enteredPassword];
            localStorage.setItem(SESSION_KEY, "granted");
            localStorage.setItem(USER_NAME_KEY, currentUser);
            passwordScreen.classList.add('hidden');
            appContainer.style.display = 'flex'; // Mostrar el contenido principal
            passwordError.style.display = 'none';
            passwordInput.value = '';
        } else {
            passwordError.style.display = 'block';
            passwordInput.value = '';
        }
    }

    function initializeAccess() {
        if (localStorage.getItem(SESSION_KEY) === "granted") {
            currentUser = localStorage.getItem(USER_NAME_KEY); // Cargar el nombre de usuario
            passwordScreen.classList.add('hidden');
            appContainer.style.display = 'flex';
            passwordInput.value = ''; // Limpiar por si acaso
        } else {
            passwordScreen.classList.remove('hidden');
            appContainer.style.display = 'none';
        }
    }

    accessButton.addEventListener('click', checkAccess);
    passwordInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            checkAccess();
        }
    });

    togglePasswordVisibility.addEventListener('click', function() {
        const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passwordInput.setAttribute('type', type);
        this.classList.toggle('fa-eye');
        this.classList.toggle('fa-eye-slash');
    });

    // --- Manejo de Modal ---
    function mostrarModal() {
        modal.style.display = 'block';
        // Si no es edición, quitar modo-edicion
        modal.classList.remove('modo-edicion');
        formTarea.reset();
        formTarea.removeAttribute('data-edit-id'); // <-- Limpia el atributo para que sea POST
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

    // --- API Service ---
    const API_URL = '/api/tareas'; // Ruta relativa

    async function obtenerTareas() {
        try {
            const response = await fetch(API_URL);
            if (!response.ok) {
                throw new Error('Error al obtener las tareas');
            }
            return await response.json();
        } catch (error) {
            console.error('Error en obtenerTareas:', error);
            mostrarFeedback('No se pudieron cargar las tareas desde el servidor.', 5000, 'error');
            return []; // Devolver array vacío en caso de error
        }
    }

    async function guardarTareas(tareas) {
        // Esta función ahora será más compleja y se manejará en los eventos de submit y eliminar.
        // Por ahora, la dejamos como un marcador.
        console.warn('guardarTareas ahora es manejado por endpoints específicos (POST, PUT, DELETE)');
    }


    let sortColumn = null;
    let sortAsc = true;
    let responsableFiltroGlobal = null;
    let estadoFiltroGlobal = null;
    let prioridadFiltroGlobal = null;

    async function actualizarContadores() {
        const tareas = await obtenerTareas();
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
                const primerNombre = r.nombre.split(' ')[0];
                total = tareas.filter(t => t.responsable === r.nombre).length;
                completadas = tareas.filter(t => t.responsable === r.nombre && t.estado === 'completada').length;
                r.displayNombre = primerNombre; // Guardar el primer nombre para mostrar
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

    // --- Filtros de Estado y Prioridad ---
    filtroEstado.addEventListener('change', function() {
        estadoFiltroGlobal = this.value === 'Todos' ? null : this.value;
        renderizarTareas(busquedaInput.value, responsableFiltroGlobal, estadoFiltroGlobal, prioridadFiltroGlobal);
    });

    filtroPrioridad.addEventListener('change', function() {
        prioridadFiltroGlobal = this.value === 'Todos' ? null : this.value;
        renderizarTareas(busquedaInput.value, responsableFiltroGlobal, estadoFiltroGlobal, prioridadFiltroGlobal);
    });

    // --- Funciones de Formato ---
    function formatoDiaMes(fechaStr) {
        if (!fechaStr) return '';
        const fecha = new Date(fechaStr);
        if (isNaN(fecha)) return '';
        const meses = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
        return `${fecha.getDate()} de ${meses[fecha.getMonth()]}`;
    }

    // Nueva función de formato de fecha y hora para comentarios
    function formatoFechaComentario(fechaStr) {
        if (!fechaStr) return '';
        const fecha = new Date(fechaStr);
        if (isNaN(fecha)) return '';

        const hoy = new Date();
        hoy.setHours(0, 0, 0, 0);

        const fechaSoloDia = new Date(fechaStr); // Crear una copia para las comparaciones de día
        fechaSoloDia.setHours(0, 0, 0, 0);

        const unDia = 24 * 60 * 60 * 1000; // milisegundos en un día

        // Comprobar si es hoy
        if (fechaSoloDia.getTime() === hoy.getTime()) {
            return fecha.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
        }

        // Comprobar si fue ayer
        const ayer = new Date(hoy.getTime() - unDia);
        if (fechaSoloDia.getTime() === ayer.getTime()) {
            return `ayer, ${fecha.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`;
        }

        // Si es del mismo año, sin año, con hora
        if (fecha.getFullYear() === hoy.getFullYear()) {
            const dia = fecha.getDate();
            const mes = fecha.toLocaleDateString('es-ES', { month: 'short' });
            const hora = fecha.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
            return `${dia} ${mes}, ${hora}`;
        }

        // Para fechas de otros años, con año y hora
        const opciones = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
        return fecha.toLocaleString('es-ES', opciones);
    }

    // --- Renderizar Tareas ---
    async function renderizarTareas(filtro = '', responsableFiltro = null, estadoFiltro = null, prioridadFiltro = null) {
        let tareas = await obtenerTareas();
        // Buscador avanzado por cualquier campo
        tareas = tareas.filter(t => {
            const texto = `${t.nombre} ${t.responsable} ${t.fecha} ${t.prioridad} ${t.estado}`.toLowerCase();
            return texto.includes(filtro.toLowerCase());
        });
        // Filtros combinados
        if (responsableFiltro) tareas = tareas.filter(t => t.responsable === responsableFiltro);
        
        // Aplicar filtro rápido si está activo
        // if (filtroRapidoEstadoGlobal === 'activas') {
        //     tareas = tareas.filter(t => t.estado === 'pendiente' || t.estado === 'proceso');
        // } else if (filtroRapidoEstadoGlobal === 'completada') {
        //     tareas = tareas.filter(t => t.estado === 'completada');
        // } else if (estadoFiltro) { // Solo aplicar filtro de estado normal si el rápido no está activo
        //     tareas = tareas.filter(t => t.estado === estadoFiltro);
        // }

        // Aplicar filtro de estado normal
        if (estadoFiltro) { 
            tareas = tareas.filter(t => t.estado === estadoFiltro);
        }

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
        if (tareas.length === 0) {
            noTasksMessage.style.display = 'flex'; // Mostrar mensaje si no hay tareas
            cuerpoTabla.style.display = 'none'; // Ocultar la tabla si no hay tareas
        } else {
            noTasksMessage.style.display = 'none'; // Ocultar mensaje si hay tareas
            cuerpoTabla.style.display = 'table-row-group'; // Mostrar la tabla

            tareas.forEach((tarea, idx) => {
                const historial = tarea.historial ? tarea.historial.map(h => `${h.accion} el ${h.fecha}`).join('\n') : '';
                const fechaCreada = formatoDiaMes(tarea.creada);
                const fechaPlazo = formatoDiaMes(tarea.fecha);
                const responsableDisplay = (tarea.responsable === 'Todos') ? 'Todos' : tarea.responsable.split(' ')[0];
                // Mostrar solo el último comentario
                let ultimoComentario = '';
                if (tarea.comentarios && tarea.comentarios.length > 0) {
                    const c = tarea.comentarios[tarea.comentarios.length - 1];
                    ultimoComentario = `<strong>${c.autor ? c.autor.split(' ')[0] + ':' : ''} ${formatoFechaComentario(c.fecha)}:</strong> ${c.texto}`;
                } else {
                    ultimoComentario = '<span class="no-comments">Sin comentarios</span>';
                }

                cuerpoTabla.innerHTML += `
                    <tr class="task-row" data-id="${tarea._id}">
                        <td data-label="TAREA" title="${historial}"><i class="fas fa-chevron-right toggle-icon"></i> <span class="task-name">${tarea.nombre}</span></td>
                        <td data-label="CREADA" class="task-detail-col">${fechaCreada}</td>
                        <td data-label="RESPONSABLE" class="task-detail-col">${responsableDisplay}</td>
                        <td data-label="PLAZO" class="task-detail-col">${fechaPlazo}</td>
                        <td data-label="PRIORIDAD" class="task-detail-col"><span class="badge priority-${tarea.prioridad}">${tarea.prioridad.charAt(0).toUpperCase() + tarea.prioridad.slice(1)}</span></td>
                        <td data-label="ESTADO" class="task-detail-col"><span class="status status-${tarea.estado}" data-id="${tarea._id}">${tarea.estado === 'proceso' ? 'En Proceso' : tarea.estado.charAt(0).toUpperCase() + tarea.estado.slice(1)}</span></td>
                        <td data-label="COMENTARIOS" class="task-detail-col">${ultimoComentario}</td>
                        <td data-label="ACCIONES">
                            <div class="acciones-container">
                                <button class="btn-editar" data-id="${tarea._id}"><i class="fas fa-edit"></i></button>
                                <button class="btn-eliminar" data-id="${tarea._id}"><i class="fas fa-trash"></i></button>
                            </div>
                        </td>
                    </tr>
                `;
            });

            // Añadir evento de click para expandir/colapsar las filas en móvil
            document.querySelectorAll('.task-row').forEach(row => {
                row.addEventListener('click', function(e) {
                    // Evitar que el click en los botones de editar/eliminar colapse/expanda la fila
                    if (e.target.closest('.btn-editar') || e.target.closest('.btn-eliminar') || e.target.closest('.status')) { // Excluir click en status badge
                        return;
                    }
                    this.classList.toggle('task-expanded');
                });
            });

            // Añadir evento de click para cambiar el estado al hacer click en el badge
            document.querySelectorAll('.status').forEach(statusBadge => {
                statusBadge.addEventListener('click', function(e) {
                    e.stopPropagation(); // Evitar que el clic en el menú cierre el menú y active la fila
                    const id = this.dataset.id;
                    showStatusContextMenu(id, this); // Mostrar menú contextual
                });
            });
        }
        await actualizarContadores();
        await actualizarGraficaCumplimiento();
    }

    // Nueva función para cambiar el estado de la tarea
    async function setTaskStatus(id, newEstado) {
        let tareas = await obtenerTareas();
        let tarea = tareas.find(t => t._id === id); // Usamos find con el ID real
        if (!tarea) {
            console.error('No se encontró la tarea para actualizar el estado.');
            return;
        }

        const oldEstado = tarea.estado;
        const now = new Date().toISOString();
        
        const updatedTask = { ...tarea, estado: newEstado };

        // Añadir comentario automático por cambio de estado
        if (!updatedTask.comentarios) {
            updatedTask.comentarios = [];
        }
        const commentText = `Estado cambiado de "${oldEstado.charAt(0).toUpperCase() + oldEstado.slice(1)}" a "${newEstado.charAt(0).toUpperCase() + newEstado.slice(1)}".`;
        updatedTask.comentarios.push({ texto: commentText, fecha: now, autor: currentUser });

        try {
            const response = await fetch(`${API_URL}/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatedTask)
            });
            if (!response.ok) throw new Error('Error al actualizar la tarea');

            await renderizarTareas(busquedaInput.value, responsableFiltroGlobal, estadoFiltroGlobal, prioridadFiltroGlobal);
            mostrarFeedback(`Estado de tarea actualizado a: ${newEstado.charAt(0).toUpperCase() + newEstado.slice(1)}`, 3000, 'info');
        } catch (error) {
            console.error('Error en setTaskStatus:', error);
            mostrarFeedback('No se pudo actualizar el estado de la tarea.', 4000, 'error');
        }
    }

    let activeContextMenu = null; // Para controlar si hay un menú abierto

    function showStatusContextMenu(id, targetElement) {
        // Cerrar cualquier menú abierto previamente
        if (activeContextMenu) {
            activeContextMenu.remove();
            activeContextMenu = null;
        }

        const estados = ['pendiente', 'proceso', 'completada'];
        
        obtenerTareas().then(tareas => {
            const tarea = tareas.find(t => t._id === id);
            if (!tarea) return;

            const currentEstado = tarea.estado;
            const menu = document.createElement('div');
            menu.className = 'status-context-menu';

            estados.forEach(estado => {
                if (estado !== currentEstado) { // No mostrar la opción del estado actual
                    const menuItem = document.createElement('div');
                    menuItem.className = `status-context-menu-item status-${estado}`;
                    menuItem.textContent = estado.charAt(0).toUpperCase() + estado.slice(1);
                    menuItem.addEventListener('click', (e) => {
                        e.stopPropagation(); 
                        setTaskStatus(id, estado);
                        menu.remove(); 
                        activeContextMenu = null;
                    });
                    menu.appendChild(menuItem);
                }
            });

            document.body.appendChild(menu);
            activeContextMenu = menu;

            const rect = targetElement.getBoundingClientRect();
            menu.style.top = `${rect.bottom + window.scrollY + 5}px`;
            menu.style.left = `${rect.left + window.scrollX}px`;
        });
    }

    // Cerrar el menú contextual si se hace click fuera de él
    document.addEventListener('click', (e) => {
        if (activeContextMenu && !activeContextMenu.contains(e.target) && !e.target.closest('.status')) {
            activeContextMenu.remove();
            activeContextMenu = null;
        }
    });

    // Ordenar por columnas
    Array.from(document.querySelectorAll('th.sortable')).forEach(th => {
        th.addEventListener('click', function() {
            const col = th.getAttribute('data-sort');
            
            // Remover clases de todos los indicadores
            document.querySelectorAll('th.sortable').forEach(header => {
                header.classList.remove('asc', 'desc');
            });

            if (sortColumn === col) {
                sortAsc = !sortAsc;
            } else {
                sortColumn = col;
                sortAsc = true;
            }

            // Añadir clase al encabezado actual
            this.classList.add(sortAsc ? 'asc' : 'desc');

            renderizarTareas(busquedaInput.value, responsableFiltroGlobal, estadoFiltroGlobal, prioridadFiltroGlobal);
        });
    });

    // --- Filtro Rápido de Estado (Activas / Completadas) ---
    // const filtroRapidoEstadoBtn = document.getElementById('filtroRapidoEstado'); // Eliminado de HTML

    // --- Filtros de Estado y Prioridad ---
    filtroEstado.addEventListener('change', function() {
        estadoFiltroGlobal = this.value === 'Todos' ? null : this.value;
        // filtroRapidoEstadoGlobal = null; // Desactiva el filtro rápido si se usa el filtro normal
        // filtroRapidoEstadoBtn.classList.remove('active', 'completed'); // Remover clases del botón rápido
        // filtroRapidoEstadoBtn.textContent = 'Activas'; // Restaurar texto del botón rápido
        // filtroRapidoEstadoBtn.dataset.filter = 'activas'; // Restaurar data-filter
        renderizarTareas(busquedaInput.value, responsableFiltroGlobal, estadoFiltroGlobal, prioridadFiltroGlobal);
    });

    filtroPrioridad.addEventListener('change', function() {
        prioridadFiltroGlobal = this.value === 'Todos' ? null : this.value;
        renderizarTareas(busquedaInput.value, responsableFiltroGlobal, estadoFiltroGlobal, prioridadFiltroGlobal);
    });

    // --- Funciones de Formato ---
    function formatoFechaHora(fechaStr) {
        if (!fechaStr) return '';
        const fecha = new Date(fechaStr);
        if (isNaN(fecha)) return '';
        const opciones = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
        return fecha.toLocaleDateString('es-ES', opciones);
    }

    // Ajuste en inicialización: si los comentarios son un string, convertirlos a array de historial
    // Y asegurar que todos los comentarios tengan un autor
    // Y forzar la re-inicialización de tareas para depuración de nombres
    if (obtenerTareas().length === 0) {
        // localStorage.removeItem('tareas'); // Ya borrado arriba
        guardarTareas([
            {nombre: 'Diseñar wireframes de la página de inicio', responsable: 'Daniel Escobar', fecha: '2025-07-25', prioridad: 'alta', estado: 'proceso', comentarios: [{texto: 'Wireframes para la nueva web.', fecha: '2025-07-20T10:00:00Z', autor: 'Daniel Escobar'}], creada: '2025-07-20T10:00:00Z'},
            {nombre: 'Desarrollar el formulario de contacto', responsable: 'Javiera Follert', fecha: '2025-07-28', prioridad: 'media', estado: 'pendiente', comentarios: [{texto: 'Formulario con validación.', fecha: '2025-07-21T11:00:00Z', autor: 'Javiera Follert'}], creada: '2025-07-21T11:00:00Z'},
            {nombre: 'Configurar Google Analytics en el sitio', responsable: 'Juan Felipe Peña', fecha: '2025-07-22', prioridad: 'baja', estado: 'proceso', comentarios: [{texto: 'Integrar con GA4.', fecha: '2025-07-22T12:00:00Z', autor: 'Juan Felipe Peña'}], creada: '2025-07-22T12:00:00Z'},
            {nombre: 'Definir paleta de colores y tipografías', responsable: 'Alvaro Opazo', fecha: '2025-07-18', prioridad: 'alta', estado: 'completada', comentarios: [{texto: 'Colores y fuentes HP.', fecha: '2025-07-18T13:00:00Z', autor: 'Alvaro Opazo'}], creada: '2025-07-18T13:00:00Z'},
            {nombre: 'Revisión de contenido', responsable: 'Rocío Fernández', fecha: '2025-07-23', prioridad: 'media', estado: 'pendiente', comentarios: [{texto: 'Revisar textos legales.', fecha: '2025-07-23T14:00:00Z', autor: 'Rocío Fernández'}], creada: '2025-07-23T14:00:00Z'}
        ]);
    }
    renderizarTareas();
    actualizarContadores();
    actualizarGraficaCumplimiento();
    initializeAccess();
    mostrarNotificacionVencimiento();

    formTarea.addEventListener('submit', async function(e) {
        e.preventDefault();
        const mensajeError = document.getElementById('mensajeError');
        mensajeError.style.display = 'none';
        mensajeError.textContent = '';

        const nombre = document.getElementById('nombreTarea').value.trim();
        const responsable = document.getElementById('responsableTarea').value;
        const fecha = document.getElementById('fechaTarea').value;
        const prioridad = document.getElementById('prioridadTarea').value;
        const estado = document.getElementById('estadoTarea').value;
        const nuevoComentarioTexto = document.getElementById('comentariosTarea').value.trim();

        if (!nombre || !responsable || !fecha || !prioridad || !estado) {
            mensajeError.textContent = 'Por favor, completa todos los campos obligatorios.';
            mensajeError.style.display = 'block';
            return;
        }

        const hoy = new Date();
        hoy.setHours(0, 0, 0, 0);
        const fechaTarea = new Date(fecha);
        if (fechaTarea < hoy) {
            mensajeError.textContent = 'La fecha de la tarea no puede ser anterior a hoy.';
            mensajeError.style.display = 'block';
            return;
        }

        const editId = formTarea.getAttribute('data-edit-id');
        let tareaData = { nombre, responsable, fecha, prioridad, estado, comentarios: [] };
        let url = API_URL;
        let method = 'POST';
        let feedbackMessage = 'Tarea añadida con éxito.';

        try {
            if (editId) {
                // Modo Edición
                console.log('Editando tarea con ID:', editId);
                const tareas = await obtenerTareas();
                const tareaOriginal = tareas.find(t => t._id === editId);
                if (!tareaOriginal) {
                    console.error('Tarea original no encontrada con ID:', editId);
                    throw new Error('Tarea original no encontrada para editar');
                }
                
                console.log('Tarea encontrada para editar:', tareaOriginal);
                
                let comentariosExistentes = tareaOriginal.comentarios || [];
                if (nuevoComentarioTexto) {
                    comentariosExistentes.push({ texto: nuevoComentarioTexto, fecha: new Date().toISOString(), autor: currentUser });
                }

                tareaData = { ...tareaOriginal, nombre, responsable, fecha, prioridad, estado, comentarios: comentariosExistentes };
                url = `${API_URL}/${editId}`;
                method = 'PUT';
                feedbackMessage = 'Tarea actualizada con éxito.';
            } else {
                // Modo Añadir
                if (nuevoComentarioTexto) {
                    tareaData.comentarios.push({ texto: nuevoComentarioTexto, fecha: new Date().toISOString(), autor: currentUser });
                }
            }

            const response = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(tareaData)
            });

            if (!response.ok) {
                const errorData = await response.text();
                throw new Error(`Error del servidor: ${errorData}`);
            }

            // Pequeño delay para asegurar que el backend haya procesado la actualización
            await new Promise(resolve => setTimeout(resolve, 100));
            
            // Asegurar que la UI se actualice completamente
            await renderizarTareas(busquedaInput.value, responsableFiltroGlobal, estadoFiltroGlobal, prioridadFiltroGlobal);
            await actualizarContadores();
            await actualizarGraficaCumplimiento();
            ocultarModal();
            mostrarFeedback(feedbackMessage, 3000, 'success');
            formTarea.removeAttribute('data-edit-id');

        } catch (error) {
            console.error('Error al guardar la tarea:', error);
            let errorMessage = 'No se pudo guardar la tarea.';
            if (error.message.includes('Tarea no encontrada')) {
                errorMessage = 'Error: La tarea no se encontró en el servidor. Intenta recargar la página.';
            } else if (error.message.includes('Error del servidor')) {
                errorMessage = 'Error del servidor: ' + error.message.split('Error del servidor: ')[1];
            }
            mostrarFeedback(errorMessage, 5000, 'error');
        }
    });

    // --- Eliminar y Editar Tarea ---
    cuerpoTabla.addEventListener('click', async function(e) {
        const btnEliminar = e.target.closest('.btn-eliminar');
        const btnEditar = e.target.closest('.btn-editar');

        if (btnEliminar) {
            const id = btnEliminar.dataset.id;
            if (confirm('¿Estás seguro de que deseas eliminar esta tarea?')) {
                try {
                    const response = await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
                    if (!response.ok) throw new Error('Error al eliminar la tarea');
                    await renderizarTareas(busquedaInput.value, responsableFiltroGlobal, estadoFiltroGlobal, prioridadFiltroGlobal);
                    mostrarFeedback('Tarea eliminada con éxito.', 3000, 'success');
                } catch (error) {
                    console.error('Error al eliminar:', error);
                    mostrarFeedback('No se pudo eliminar la tarea.', 4000, 'error');
                }
            }
        }

        if (btnEditar) {
            const id = btnEditar.dataset.id;
            try {
                const tareas = await obtenerTareas();
                const tarea = tareas.find(t => t._id === id);
                if (!tarea) throw new Error('Tarea no encontrada para editar');
                document.getElementById('nombreTarea').value = tarea.nombre;
                document.getElementById('responsableTarea').value = tarea.responsable;
                document.getElementById('fechaTarea').value = tarea.fecha;
                document.getElementById('prioridadTarea').value = tarea.prioridad;
                document.getElementById('estadoTarea').value = tarea.estado;
                document.getElementById('comentariosTarea').value = '';
                formTarea.setAttribute('data-edit-id', tarea._id); // <-- Setea correctamente el _id
                modal.style.display = 'block';
                modal.classList.add('modo-edicion');
            } catch (error) {
                console.error('Error al cargar datos para editar:', error);
                mostrarFeedback('No se pudieron cargar los datos de la tarea para editar.', 4000, 'error');
            }
        }
    });

    // --- Buscar Tarea ---
    busquedaInput.addEventListener('input', function() {
        renderizarTareas(this.value, responsableFiltroGlobal, estadoFiltroGlobal, prioridadFiltroGlobal);
    });

    // --- Notificaciones ---
    async function mostrarNotificacionVencimiento() {
        const tareas = await obtenerTareas();
        const hoy = new Date('2025-07-22'); // Fecha actual del contexto
        const proximas = tareas.filter(t => {
            if (!t.fecha) return false;
            const fechaTarea = new Date(t.fecha);
            const diff = (fechaTarea - hoy) / (1000 * 60 * 60 * 24);
            return diff >= 0 && diff <= 2;
        });
        if (proximas.length > 0) {
            mostrarFeedback(`¡${proximas.length} tarea(s) próxima(s) a vencer en 2 días!`, 4000, 'warning');
        }
    }

    function mostrarFeedback(mensaje, tiempo = 2500, type = 'info') {
        let toast = document.getElementById('toast-notificacion');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'toast-notificacion';
            toast.className = 'toast';
            document.body.appendChild(toast);
        }
        toast.textContent = mensaje;
        toast.classList.remove('success', 'error', 'warning', 'info', 'show');
        toast.classList.add(type);
        setTimeout(() => {
            toast.classList.add('show');
        }, 10);
        setTimeout(() => {
            toast.classList.remove('show');
        }, tiempo);
    }

    // --- Función para actualizar gráfica de cumplimiento ---
    async function actualizarGraficaCumplimiento() {
        const tareas = await obtenerTareas();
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

    // --- MODAL DETALLE DE TAREA ---
    const modalDetalle = document.getElementById('modalDetalleTarea');
    const cerrarModalDetalle = document.getElementById('cerrarModalDetalle');
    const detalleCampos = document.getElementById('detalle-tarea-campos');
    const detalleComentarios = document.getElementById('detalle-tarea-comentarios');
    const formNuevoComentario = document.getElementById('formNuevoComentario');
    const nuevoComentarioTexto = document.getElementById('nuevoComentarioTexto');
    const nuevoComentarioImagen = document.getElementById('nuevoComentarioImagen');
    let tareaDetalleActual = null;

    cerrarModalDetalle.addEventListener('click', () => {
        modalDetalle.style.display = 'none';
        detalleCampos.innerHTML = '';
        detalleComentarios.innerHTML = '';
        nuevoComentarioTexto.value = '';
        tareaDetalleActual = null;
    });
    window.addEventListener('click', (e) => {
        if (e.target === modalDetalle) {
            modalDetalle.style.display = 'none';
            detalleCampos.innerHTML = '';
            detalleComentarios.innerHTML = '';
            nuevoComentarioTexto.value = '';
            tareaDetalleActual = null;
        }
    });

    // Mostrar modal detalle al hacer clic en una fila (excepto editar/eliminar)
    cuerpoTabla.addEventListener('click', async function(e) {
        const row = e.target.closest('.task-row');
        if (!row) return;
        if (e.target.closest('.btn-editar') || e.target.closest('.btn-eliminar') || e.target.closest('.status')) return;
        const id = row.dataset.id;
        const tareas = await obtenerTareas();
        const tarea = tareas.find(t => t._id === id);
        if (!tarea) return;
        tareaDetalleActual = tarea;
        // Mostrar campos
        detalleCampos.innerHTML = `
            <p><b>Tarea:</b> ${tarea.nombre}</p>
            <p><b>Responsable:</b> ${tarea.responsable}</p>
            <p><b>Plazo:</b> ${formatoDiaMes(tarea.fecha)}</p>
            <p><b>Prioridad:</b> ${tarea.prioridad}</p>
            <p><b>Estado:</b> ${tarea.estado}</p>
        `;
        // Mostrar historial de comentarios (al abrir modal)
        if (tarea.comentarios && tarea.comentarios.length > 0) {
            detalleComentarios.innerHTML = tarea.comentarios.map(c => {
                let textoConLinks = c.texto.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank">$1</a>');
                let imgHtml = c.imagen ? `<br><img src="${c.imagen}" style="max-width:100%;max-height:120px;margin-top:5px;border-radius:8px;">` : '';
                return `<p class="comment-item"><strong>${c.autor ? c.autor.split(' ')[0] + ':' : ''} ${formatoFechaComentario(c.fecha)}:</strong> ${textoConLinks}${imgHtml}</p>`;
            }).join('');
        } else {
            detalleComentarios.innerHTML = '<span class="no-comments">Sin comentarios</span>';
        }
        modalDetalle.style.display = 'block';
    });

    // Agregar nuevo comentario desde el modal
    formNuevoComentario.addEventListener('submit', async function(e) {
        e.preventDefault();
        if (!tareaDetalleActual) return;
        const texto = nuevoComentarioTexto.value.trim();
        if (!texto && !nuevoComentarioImagen.files[0]) return;
        const tareas = await obtenerTareas();
        const tarea = tareas.find(t => t._id === tareaDetalleActual._id);
        if (!tarea) return;
        if (!tarea.comentarios) tarea.comentarios = [];
        // Procesar imagen si se subió
        let imagenBase64 = null;
        if (nuevoComentarioImagen.files && nuevoComentarioImagen.files[0]) {
            const file = nuevoComentarioImagen.files[0];
            imagenBase64 = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
        }
        tarea.comentarios.push({ texto, fecha: new Date().toISOString(), autor: currentUser, imagen: imagenBase64 });
        // Actualizar en backend
        const response = await fetch(`${API_URL}/${tarea._id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(tarea)
        });
        if (response.ok) {
            // Refrescar comentarios en el modal
            detalleComentarios.innerHTML = tarea.comentarios.map(c => {
                // Convertir links en el texto a enlaces clicables
                let textoConLinks = c.texto.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank">$1</a>');
                let imgHtml = c.imagen ? `<br><img src="${c.imagen}" style="max-width:100%;max-height:120px;margin-top:5px;border-radius:8px;">` : '';
                return `<p class="comment-item"><strong>${c.autor ? c.autor.split(' ')[0] + ':' : ''} ${formatoFechaComentario(c.fecha)}:</strong> ${textoConLinks}${imgHtml}</p>`;
            }).join('');
            nuevoComentarioTexto.value = '';
            nuevoComentarioImagen.value = '';
            await renderizarTareas(busquedaInput.value, responsableFiltroGlobal, estadoFiltroGlobal, prioridadFiltroGlobal);
        } else {
            mostrarFeedback('No se pudo guardar el comentario.', 4000, 'error');
        }
    });
});