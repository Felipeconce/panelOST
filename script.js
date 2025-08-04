document.addEventListener('DOMContentLoaded', async () => {
    console.log('DOM loaded, initializing...');
    
    // Variables globales
    let currentUser = 'Usuario';
    let equipoActual = null;
    let equiposDisponibles = [];
    let usuarios = []; // Variable global para usuarios
    let tareaActual = null;
    let modoActual = 'edicion';
    let notificationPermission = false;
    let notificationSubscription = null;

    // URLs de la API
    const API_URL = process.env.NODE_ENV === 'production' 
        ? 'https://delightful-history-production.up.railway.app/api/tareas'
        : 'http://localhost:3000/api/tareas';
    const EQUIPOS_API_URL = process.env.NODE_ENV === 'production'
        ? 'https://delightful-history-production.up.railway.app/api/equipos'
        : 'http://localhost:3000/api/equipos';

    // Funciones de Notificaciones Push
    async function initializeNotifications() {
        const btnNotifications = document.getElementById('btn-notificaciones');
        if (!btnNotifications) return;

        // Verificar si el navegador soporta notificaciones
        if (!('Notification' in window)) {
            console.log('Este navegador no soporta notificaciones push');
            return;
        }

        // Verificar permisos existentes
        if (Notification.permission === 'granted') {
            notificationPermission = true;
            btnNotifications.classList.add('active');
            btnNotifications.innerHTML = '<i class="fas fa-bell"></i>';
            console.log('Notificaciones ya están activadas');
        } else if (Notification.permission === 'denied') {
            btnNotifications.innerHTML = '<i class="fas fa-bell-slash"></i>';
            console.log('Notificaciones denegadas');
        }

        // Event listener para el botón de notificaciones
        btnNotifications.addEventListener('click', async () => {
            if (Notification.permission === 'default') {
                const permission = await Notification.requestPermission();
                if (permission === 'granted') {
                    notificationPermission = true;
                    btnNotifications.classList.add('active');
                    btnNotifications.innerHTML = '<i class="fas fa-bell"></i>';
                    mostrarFeedback('Notificaciones activadas', 2000, 'success');
                    await subscribeToNotifications();
                } else {
                    btnNotifications.innerHTML = '<i class="fas fa-bell-slash"></i>';
                    mostrarFeedback('Notificaciones denegadas', 2000, 'error');
                }
            } else if (Notification.permission === 'granted') {
                // Toggle notificaciones
                if (notificationPermission) {
                    notificationPermission = false;
                    btnNotifications.classList.remove('active');
                    btnNotifications.innerHTML = '<i class="fas fa-bell-slash"></i>';
                    mostrarFeedback('Notificaciones desactivadas', 2000, 'info');
                } else {
                    notificationPermission = true;
                    btnNotifications.classList.add('active');
                    btnNotifications.innerHTML = '<i class="fas fa-bell"></i>';
                    mostrarFeedback('Notificaciones activadas', 2000, 'success');
                }
            }
        });
    }

    async function subscribeToNotifications() {
        try {
            // Registrar service worker para notificaciones
            const registration = await navigator.serviceWorker.register('/sw.js');
            console.log('Service Worker registrado:', registration);

            // Obtener clave pública VAPID del servidor
            const vapidResponse = await fetch('http://localhost:3000/api/notifications/vapid-public-key');
            const vapidData = await vapidResponse.json();
            
            // Suscribirse a notificaciones push
            const subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(vapidData.publicKey)
            });

            notificationSubscription = subscription;
            console.log('Suscrito a notificaciones push:', subscription);

            // Enviar suscripción al servidor
            await fetch('http://localhost:3000/api/notifications/subscribe', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    subscription: subscription,
                    userId: currentUser._id || currentUser.email,
                    equipoId: equipoActual._id
                })
            });

        } catch (error) {
            console.error('Error al suscribirse a notificaciones:', error);
        }
    }

    function urlBase64ToUint8Array(base64String) {
        const padding = '='.repeat((4 - base64String.length % 4) % 4);
        const base64 = (base64String + padding)
            .replace(/-/g, '+')
            .replace(/_/g, '/');

        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);

        for (let i = 0; i < rawData.length; ++i) {
            outputArray[i] = rawData.charCodeAt(i);
        }
        return outputArray;
    }

    function sendNotification(title, options = {}) {
        if (!notificationPermission) return;

        const notification = new Notification(title, {
            icon: '/img/logo.png',
            badge: '/img/badge.png',
            ...options
        });

        notification.onclick = function() {
            window.focus();
            this.close();
        };

        setTimeout(() => {
            notification.close();
        }, 5000);
    }

    // Elementos del DOM
    const modalAcceso = document.getElementById('modalAcceso');
    const modalEquipo = document.getElementById('modalEquipo');
    const app = document.getElementById('app');
    const btnAcceder = document.getElementById('btnAcceder');
    const claveAcceso = document.getElementById('claveAcceso');
    const btnCambiarEquipo = document.getElementById('btn-cambiar-equipo');
    const equipoActualSpan = document.getElementById('equipo-actual');
    const equiposContainer = document.getElementById('equipos-container');
    const modal = document.getElementById('modalTarea');
    const cerrarModal = document.getElementById('cerrarModal');
    const formTarea = document.getElementById('formTarea');
    const busquedaInput = document.getElementById('busquedaInput');
    const prioridadFiltro = document.getElementById('prioridadFiltro');
    const btnCerrarSesion = document.getElementById('btn-cerrar-sesion');
    const usuarioActualSpan = document.getElementById('usuario-actual');
    const responsableFiltro = document.getElementById('responsableFiltro');

    let responsableFiltroGlobal = null;
    let prioridadFiltroGlobal = null;

    // Función para verificar acceso con email y contraseña
    async function checkAccess() {
        console.log('checkAccess called');
        
        // Verificar que los elementos existen
        const emailInput = document.getElementById('emailAcceso');
        const passwordInput = document.getElementById('passwordAcceso');
        
        if (!emailInput || !passwordInput) {
            console.error('Email or password input not found');
            return;
        }
        
        const email = emailInput.value.trim();
        const password = passwordInput.value.trim();
        
        console.log('Email:', email);
        console.log('Password length:', password.length);
        
        if (!email || !password) {
            mostrarFeedback('Por favor completa todos los campos.', 3000, 'error');
            return;
        }
        
        try {
            console.log('Making login request...');
            const response = await fetch('http://localhost:3000/api/auth/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email, password })
            });
            
            console.log('Response status:', response.status);
            const data = await response.json();
            console.log('Response data:', data);
            
            if (response.ok && data.success) {
                console.log('Login successful, updating UI...');
                currentUser = data.usuario;
                equipoActual = {
                    _id: data.usuario.equipoId,
                    nombre: data.usuario.equipoNombre
                };
                
                // Mostrar nombre del usuario
                if (usuarioActualSpan) {
                    usuarioActualSpan.textContent = data.usuario.nombre;
                }
                
                // Verificar que los elementos del DOM existen
                if (!modalAcceso) {
                    console.error('modalAcceso not found');
                    return;
                }
                if (!app) {
                    console.error('app not found');
                    return;
                }
                
                // Ocultar modal de acceso
                modalAcceso.style.display = 'none';
                console.log('Modal hidden');
                
                // Mostrar aplicación
                app.style.display = 'block';
                console.log('App shown');
                
                // Cargar usuarios para los avatares
                try {
                    const responseUsuarios = await fetch('http://localhost:3000/api/usuarios');
                    usuarios = await responseUsuarios.json();
                    console.log('Usuarios cargados:', usuarios.length);
                } catch (error) {
                    console.error('Error al cargar usuarios:', error);
                    usuarios = [];
                }
                
                // Obtener equipos del usuario y validar permisos
                try {
                    const response = await fetch(EQUIPOS_API_URL);
                    const todosEquipos = await response.json();
                    
                    // Filtrar equipos donde el usuario es miembro
                    const equiposUsuario = todosEquipos.filter(equipo => 
                        equipo.miembros && equipo.miembros.includes(data.usuario.email)
                    );
                    
                    console.log('Equipos del usuario:', equiposUsuario.map(e => e.nombre));
                    
                    if (equiposUsuario.length === 0) {
                        mostrarFeedback('No tienes acceso a ningún equipo.', 3000, 'error');
                        return;
                    }
                    
                    // Si solo tiene un equipo, asignarlo automáticamente
                    if (equiposUsuario.length === 1) {
                        const equipoCompleto = equiposUsuario[0];
                        equipoActual = equipoCompleto;
                        
                        if (equipoCompleto.miembros) {
                            actualizarResponsables(equipoCompleto.miembros);
                        }
                        
                        console.log('Equipo asignado automáticamente:', equipoCompleto.nombre);
                    } else {
                        // Si tiene múltiples equipos, mostrar selector
                        mostrarSelectorEquipos(equiposUsuario);
                        return; // No continuar hasta que seleccione equipo
                    }
                } catch (error) {
                    console.error('Error al obtener equipos del usuario:', error);
                    mostrarFeedback('Error al cargar equipos.', 3000, 'error');
                    return;
                }
                
                // Cargar tareas del equipo
                renderizarTareas();
                
                // Generar contadores dinámicamente
                await generarContadores();
                
                // Guardar sesión en localStorage
                localStorage.setItem('currentUser', JSON.stringify(data.usuario));
                localStorage.setItem('equipoActual', JSON.stringify(equipoActual));
                
                // Inicializar notificaciones
                await initializeNotifications();
                
                console.log('Login process completed');
            } else {
                console.log('Login failed:', data.error);
                mostrarFeedback(data.error || 'Error de autenticación', 3000, 'error');
            }
        } catch (error) {
            console.error('Error en login:', error);
            mostrarFeedback('Error de conexión', 3000, 'error');
        }
    }

    // Función para cargar equipos y asignar automáticamente
    async function cargarEquiposYAsignar(nombreEquipo) {
        try {
            const response = await fetch(EQUIPOS_API_URL);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            equiposDisponibles = await response.json();
            
            const equipo = equiposDisponibles.find(e => e.nombre === nombreEquipo);
            
            if (equipo) {
                seleccionarEquipo(equipo);
            } else {
                mostrarFeedback('Error: Equipo no encontrado.', 3000, 'error');
            }
        } catch (error) {
            console.error('Error al cargar equipos:', error);
            mostrarFeedback('Error al cargar equipos.', 3000, 'error');
        }
    }

    // Función para inicializar el acceso
    async function initializeAccess() {
        console.log('Initializing access...');
        
        if (btnAcceder) {
            btnAcceder.addEventListener('click', checkAccess);
            console.log('Access button listener added');
        }
        
        // Event listeners para Enter en ambos campos
        const emailInput = document.getElementById('emailAcceso');
        const passwordInput = document.getElementById('passwordAcceso');
        
        if (emailInput) {
            emailInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    checkAccess();
                }
            });
        }
        
        if (passwordInput) {
            passwordInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    checkAccess();
                }
            });
        }
        
        // Verificar si hay sesión guardada
        const savedUser = localStorage.getItem('currentUser');
        const savedEquipo = localStorage.getItem('equipoActual');
        
        if (savedUser && savedEquipo) {
            try {
                currentUser = JSON.parse(savedUser);
                equipoActual = JSON.parse(savedEquipo);
                
                // Mostrar nombre del usuario
                if (usuarioActualSpan) {
                    usuarioActualSpan.textContent = currentUser.nombre;
                }
                
                // Ocultar modal y mostrar app
                modalAcceso.style.display = 'none';
                app.style.display = 'block';
                
                // Cargar tareas
                renderizarTareas();
                
                // Generar contadores dinámicamente
                await generarContadores();
                
                console.log('Sesión restaurada automáticamente');
            } catch (error) {
                console.error('Error restaurando sesión:', error);
                localStorage.removeItem('currentUser');
                localStorage.removeItem('equipoActual');
            }
        }
    }

    // Función para mostrar selector de equipos
    function mostrarSelectorEquipos(equipos) {
        const modalEquipo = document.getElementById('modalEquipo');
        const equiposContainer = document.getElementById('equipos-container');
        
        if (!modalEquipo || !equiposContainer) {
            console.error('Modal de equipos no encontrado');
            return;
        }
        
        // Limpiar contenedor
        equiposContainer.innerHTML = '';
        
        // Crear cards para cada equipo
        equipos.forEach(equipo => {
            const equipoCard = document.createElement('div');
            equipoCard.className = 'equipo-card';
            equipoCard.onclick = () => seleccionarEquipo(equipo);
            
            equipoCard.innerHTML = `
                <h3>${equipo.nombre}</h3>
                <p>${equipo.miembros ? equipo.miembros.length : 0} miembros</p>
                <div class="equipo-miembros">
                    ${equipo.miembros ? equipo.miembros.slice(0, 3).map(email => 
                        `<span class="equipo-miembro">${email}</span>`
                    ).join('') : ''}
                    ${equipo.miembros && equipo.miembros.length > 3 ? 
                        `<span class="equipo-miembro">+${equipo.miembros.length - 3} más</span>` : ''
                    }
                </div>
            `;
            
            equiposContainer.appendChild(equipoCard);
        });
        
        // Mostrar modal
        modalEquipo.style.display = 'flex';
    }

    // Función para seleccionar equipo (sin mostrar modal)
    function seleccionarEquipo(equipo) {
        equipoActual = equipo;
        equipoActualSpan.textContent = equipo.nombre;
        
        // Ocultar modal de equipos si está visible
        const modalEquipo = document.getElementById('modalEquipo');
        if (modalEquipo) {
            modalEquipo.style.display = 'none';
        }
        
        // Mostrar aplicación
        app.style.display = 'block';
        
        // Actualizar responsables en el formulario
        actualizarResponsables(equipo.miembros);
        
        // Cargar tareas del equipo
        renderizarTareas();
        
        // Generar contadores dinámicamente
        generarContadores();
        
        // Guardar equipo en localStorage
        localStorage.setItem('equipoActual', JSON.stringify(equipo));
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
    }

    // Función para actualizar responsables
    function actualizarResponsables(miembros) {
        const responsableSelect = document.getElementById('responsableTarea');
        const responsableFiltroSelect = document.getElementById('responsableFiltro');
        
        if (!responsableSelect) {
            console.error('Elemento responsableTarea no encontrado');
            return;
        }
        
        if (!responsableFiltroSelect) {
            console.error('Elemento responsableFiltro no encontrado');
            return;
        }
        
        // Limpiar ambos selects
        responsableSelect.innerHTML = '';
        responsableFiltroSelect.innerHTML = '<option value="">Responsable: Todos</option>';
        
        if (!miembros || !Array.isArray(miembros)) {
            console.error('miembros no es un array válido:', miembros);
            return;
        }
        
        console.log('Actualizando responsables con:', miembros);
        
        miembros.forEach(miembro => {
            // Opción para el formulario de tareas
            const option = document.createElement('option');
            option.value = miembro;
            option.textContent = miembro;
            responsableSelect.appendChild(option);
            
            // Opción para el filtro
            const optionFiltro = document.createElement('option');
            optionFiltro.value = miembro;
            optionFiltro.textContent = miembro;
            responsableFiltroSelect.appendChild(optionFiltro);
        });
        
        console.log('Responsables actualizados:', responsableSelect.children.length);
    }

    // Función para obtener tareas con filtrado por equipo
    async function obtenerTareas() {
        if (!equipoActual) {
            console.error('No hay equipo seleccionado');
            return [];
        }
        
        // Validar que el usuario actual tiene acceso al equipo
        if (!currentUser || !equipoActual.miembros || !equipoActual.miembros.includes(currentUser.email)) {
            console.error('Usuario no tiene acceso a este equipo');
            mostrarFeedback('No tienes acceso a este equipo.', 3000, 'error');
            return [];
        }
        
        try {
            const response = await fetch(`${API_URL}?equipoId=${equipoActual._id}`);
            
            if (!response.ok) throw new Error('Error al obtener tareas');
            const tareas = await response.json();
            return tareas;
        } catch (error) {
            console.error('Error al obtener tareas:', error);
            mostrarFeedback('Error al cargar tareas.', 3000, 'error');
            return [];
        }
    }

    // Función para mostrar modal
    function mostrarModal() {
        cambiarModo('edicion');
        document.getElementById('titulo-modal-tarea').textContent = 'Nueva Tarea';
        formTarea.reset();
        formTarea.removeAttribute('data-edit-id');
        modal.style.display = 'block';
    }

    // Función para mostrar modal con estado específico
    function mostrarModalConEstado(estado) {
        formTarea.setAttribute('data-estado-inicial', estado);
        mostrarModal();
    }

    // Función para ocultar modal
    function ocultarModal() {
        modal.style.display = 'none';
        tareaActual = null;
        formTarea.removeAttribute('data-estado-inicial');
    }

    // Función para cambiar modo del modal
    function cambiarModo(modo) {
        modoActual = modo;
        const modoVista = document.getElementById('modo-vista');
        const modoEdicion = document.getElementById('modo-edicion');
        const titulo = document.getElementById('titulo-modal-tarea');
        
        if (modo === 'vista') {
            modoVista.style.display = 'block';
            modoEdicion.style.display = 'none';
            titulo.textContent = 'Detalles de la Tarea';
        } else {
            modoVista.style.display = 'none';
            modoEdicion.style.display = 'block';
            titulo.textContent = tareaActual ? 'Editar Tarea' : 'Nueva Tarea';
        }
    }

    // Función para generar contadores dinámicamente
    async function generarContadores() {
        if (!equipoActual) return;
        
        try {
            // Obtener usuarios del equipo
            const responseUsuarios = await fetch('http://localhost:3000/api/usuarios');
            const todosUsuarios = await responseUsuarios.json();
            
            // Filtrar usuarios que pertenecen a este equipo
            const usuariosEquipo = todosUsuarios.filter(usuario => usuario.equipoId === equipoActual._id);
            
            console.log('Usuarios del equipo para contadores:', usuariosEquipo);
            
            const progressCards = document.querySelector('.progress-cards');
            if (!progressCards) return;
            
            // Mantener el contador "Todos"
            const cardTodos = progressCards.querySelector('[data-responsable="todos"]');
            if (cardTodos) {
                progressCards.innerHTML = '';
                progressCards.appendChild(cardTodos);
            }
            
            // Mapeo de avatares SVG inline por usuario - versión simplificada
            const avataresUsuarios = {
                'Daniel Escobar': 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNTAiIGhlaWdodD0iNTAiIHZpZXdCb3g9IjAgMCA1MCA1MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIyNSIgY3k9IjI1IiByPSIyMCIgZmlsbD0iI0ZGNkI2QiIvPjxjaXJjbGUgY3g9IjIwIiBjeT0iMjAiIHI9IjIiIGZpbGw9ImJsYWNrIi8+PGNpcmNsZSBjeD0iMzAiIGN5PSIyMCIgcj0iMiIgZmlsbD0iYmxhY2siLz48cGF0aCBkPSJNMjAgMzBRMjUgMzUgMzAgMzAiIHN0cm9rZT0iYmxhY2siIHN0cm9rZS13aWR0aD0iMiIgZmlsbD0ibm9uZSIvPjwvc3ZnPg==',
                'Javiera Follert': 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNTAiIGhlaWdodD0iNTAiIHZpZXdCb3g9IjAgMCA1MCA1MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIyNSIgY3k9IjI1IiByPSIyMCIgZmlsbD0iIzQyQzNGQSIvPjxjaXJjbGUgY3g9IjIwIiBjeT0iMjAiIHI9IjIiIGZpbGw9ImJsYWNrIi8+PGNpcmNsZSBjeD0iMzAiIGN5PSIyMCIgcj0iMiIgZmlsbD0iYmxhY2siLz48cGF0aCBkPSJNMjAgMzBRMjUgMzUgMzAgMzAiIHN0cm9rZT0iYmxhY2siIHN0cm9rZS13aWR0aD0iMiIgZmlsbD0ibm9uZSIvPjwvc3ZnPg==',
                'Juan Felipe Peña': 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNTAiIGhlaWdodD0iNTAiIHZpZXdCb3g9IjAgMCA1MCA1MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIyNSIgY3k9IjI1IiByPSIyMCIgZmlsbD0iI0ZGRDcwMCIvPjxjaXJjbGUgY3g9IjIwIiBjeT0iMjAiIHI9IjIiIGZpbGw9ImJsYWNrIi8+PGNpcmNsZSBjeD0iMzAiIGN5PSIyMCIgcj0iMiIgZmlsbD0iYmxhY2siLz48cGF0aCBkPSJNMjAgMzBRMjUgMzUgMzAgMzAiIHN0cm9rZT0iYmxhY2siIHN0cm9rZS13aWR0aD0iMiIgZmlsbD0ibm9uZSIvPjwvc3ZnPg==',
                'Alvaro Opazo': 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNTAiIGhlaWdodD0iNTAiIHZpZXdCb3g9IjAgMCA1MCA1MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIyNSIgY3k9IjI1IiByPSIyMCIgZmlsbD0iIzAwMDAwMCIvPjxjaXJjbGUgY3g9IjIwIiBjeT0iMjAiIHI9IjIiIGZpbGw9IndoaXRlIi8+PGNpcmNsZSBjeD0iMzAiIGN5PSIyMCIgcj0iMiIgZmlsbD0id2hpdGUiLz48cGF0aCBkPSJNMjAgMzBRMjUgMzUgMzAgMzAiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS13aWR0aD0iMiIgZmlsbD0ibm9uZSIvPjwvc3ZnPg==',
                'Rocío Fernández': 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNTAiIGhlaWdodD0iNTAiIHZpZXdCb3g9IjAgMCA1MCA1MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIyNSIgY3k9IjI1IiByPSIyMCIgZmlsbD0iI0ZGRDcwMCIvPjxjaXJjbGUgY3g9IjIwIiBjeT0iMjAiIHI9IjIiIGZpbGw9ImJsYWNrIi8+PGNpcmNsZSBjeD0iMzAiIGN5PSIyMCIgcj0iMiIgZmlsbD0iYmxhY2siLz48cGF0aCBkPSJNMjAgMzBRMjUgMzUgMzAgMzAiIHN0cm9rZT0iYmxhY2siIHN0cm9rZS13aWR0aD0iMiIgZmlsbD0ibm9uZSIvPjwvc3ZnPg=='
            };
            
            console.log('Generando contadores con avatares SVG inline');
            console.log('Usuarios del equipo:', usuariosEquipo.map(u => u.nombre));
            
            // Generar contadores para cada usuario del equipo
            usuariosEquipo.forEach(usuario => {
                const card = document.createElement('div');
                card.className = 'progress-card';
                card.setAttribute('data-responsable', usuario.nombre);
                
                // Usar el avatar específico del usuario o el de la base de datos
                const avatarUrl = avataresUsuarios[usuario.nombre] || usuario.avatar || 'img/animales/gato.svg';
                
                card.innerHTML = `
                    <div class="card-header">
                        <img src="${avatarUrl}" alt="${usuario.nombre}" class="user-avatar">
                        <span>${usuario.nombre}</span>
                    </div>
                    <div class="progress-info">
                        <span class="task-count">0/0</span>
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: 0%"></div>
                        </div>
                        <span class="progress-percentage">0%</span>
                    </div>
                `;
                
                progressCards.appendChild(card);
            });
            
            console.log('Contadores generados para', usuariosEquipo.length, 'usuarios');
            
        } catch (error) {
            console.error('Error generando contadores:', error);
        }
    }
    
    // Función para actualizar contadores
    async function actualizarContadores() {
        if (!equipoActual) {
            console.log('No hay equipo actual, no se pueden actualizar contadores');
            return;
        }
        
        try {
            console.log('Iniciando actualización de contadores...');
            const tareas = await obtenerTareas();
            console.log('Tareas obtenidas:', tareas.length);
            console.log('Estados de las tareas:', tareas.map(t => ({ nombre: t.nombre, estado: t.estado, responsable: t.responsable })));
            console.log('Detalle completo de tareas:', JSON.stringify(tareas, null, 2));
            
            // Obtener información completa del equipo
            const response = await fetch(EQUIPOS_API_URL);
            const equipos = await response.json();
            const equipoCompleto = equipos.find(e => e._id === equipoActual._id);
            
            if (!equipoCompleto) {
                console.error('No se encontró el equipo completo');
                return;
            }
            
            // Obtener usuarios del equipo
            const responseUsuarios = await fetch('http://localhost:3000/api/usuarios');
            const todosUsuarios = await responseUsuarios.json();
            
            // Filtrar usuarios que pertenecen a este equipo
            const usuariosEquipo = todosUsuarios.filter(usuario => usuario.equipoId === equipoActual._id);
            
            console.log('Usuarios del equipo:', usuariosEquipo.map(u => u.nombre));
            
            // Actualizar contadores por responsable
            const contadores = document.querySelectorAll('.progress-card');
            console.log('Contadores encontrados:', contadores.length);
            
            // Contador "Todos"
            if (contadores[0]) {
                const totalTareas = tareas.length;
                const tareasCompletadas = tareas.filter(t => t.estado.toLowerCase() === 'completada').length;
                console.log('Buscando tareas con estado "completada" (case-insensitive)');
                console.log('Tareas completadas encontradas:', tareas.filter(t => t.estado.toLowerCase() === 'completada').map(t => t.nombre));
                console.log('Todos los estados únicos:', [...new Set(tareas.map(t => t.estado))]);
                const porcentaje = totalTareas > 0 ? Math.round((tareasCompletadas / totalTareas) * 100) : 0;
                
                const taskCountElement = contadores[0].querySelector('.task-count');
                const progressPercentageElement = contadores[0].querySelector('.progress-percentage');
                const progressFillElement = contadores[0].querySelector('.progress-fill');
                
                console.log('Elementos encontrados para Todos:', {
                    taskCount: !!taskCountElement,
                    progressPercentage: !!progressPercentageElement,
                    progressFill: !!progressFillElement
                });
                
                if (taskCountElement) {
                    taskCountElement.textContent = `${tareasCompletadas}/${totalTareas}`;
                    console.log('Task count actualizado:', taskCountElement.textContent);
                }
                if (progressPercentageElement) {
                    progressPercentageElement.textContent = `${porcentaje}%`;
                    console.log('Progress percentage actualizado:', progressPercentageElement.textContent);
                }
                if (progressFillElement) {
                    progressFillElement.style.width = `${porcentaje}%`;
                    console.log('Progress fill actualizado:', progressFillElement.style.width);
                }
                
                console.log('Contador Todos:', `${tareasCompletadas}/${totalTareas}`, `${porcentaje}%`);
            }
            
            // Contadores individuales - usar usuarios reales del equipo
            for (let i = 1; i < contadores.length && i - 1 < usuariosEquipo.length; i++) {
                const usuario = usuariosEquipo[i - 1];
                const tareasUsuario = tareas.filter(t => t.responsable === usuario.nombre || t.responsable === usuario.email);
                const tareasCompletadas = tareasUsuario.filter(t => t.estado.toLowerCase() === 'completada').length;
                const porcentaje = tareasUsuario.length > 0 ? Math.round((tareasCompletadas / tareasUsuario.length) * 100) : 0;
                
                const taskCountElement = contadores[i].querySelector('.task-count');
                const progressPercentageElement = contadores[i].querySelector('.progress-percentage');
                const progressFillElement = contadores[i].querySelector('.progress-fill');
                
                console.log(`Elementos encontrados para ${usuario.nombre}:`, {
                    taskCount: !!taskCountElement,
                    progressPercentage: !!progressPercentageElement,
                    progressFill: !!progressFillElement
                });
                
                if (taskCountElement) {
                    taskCountElement.textContent = `${tareasCompletadas}/${tareasUsuario.length}`;
                    console.log(`Task count actualizado para ${usuario.nombre}:`, taskCountElement.textContent);
                }
                if (progressPercentageElement) {
                    progressPercentageElement.textContent = `${porcentaje}%`;
                    console.log(`Progress percentage actualizado para ${usuario.nombre}:`, progressPercentageElement.textContent);
                }
                if (progressFillElement) {
                    progressFillElement.style.width = `${porcentaje}%`;
                    console.log(`Progress fill actualizado para ${usuario.nombre}:`, progressFillElement.style.width);
                }
                
                console.log(`Contador ${usuario.nombre}:`, `${tareasCompletadas}/${tareasUsuario.length}`, `${porcentaje}%`);
            }
            
            console.log('Actualización de contadores completada');
        } catch (error) {
            console.error('Error al actualizar contadores:', error);
        }
    }

    // Función para formatear fecha
    function formatoDiaMes(fechaStr) {
        const fecha = new Date(fechaStr);
        const hoy = new Date();
        const unDia = 24 * 60 * 60 * 1000;
        
        // Si es hoy
        if (fecha.toDateString() === hoy.toDateString()) {
            return `hoy, ${fecha.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`;
        }
        
        // Comprobar si fue ayer
        const ayer = new Date(hoy.getTime() - unDia);
        if (fecha.toDateString() === ayer.toDateString()) {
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

    // Función para formatear fecha de comentario
    function formatoFechaComentario(fechaStr) {
        const fecha = new Date(fechaStr);
        const hoy = new Date();
        const unDia = 24 * 60 * 60 * 1000;
        const fechaSoloDia = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
        const hoySoloDia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
        
        // Si es hoy
        if (fechaSoloDia.getTime() === hoySoloDia.getTime()) {
            return `hoy, ${fecha.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`;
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

    // --- Renderizar Tareas Kanban ---
    async function renderizarTareas(filtro = '', responsableFiltro = null, prioridadFiltro = null) {
        if (!equipoActual) {
            return;
        }
        
        let tareas = await obtenerTareas();
        
        // Buscador avanzado por cualquier campo
        tareas = tareas.filter(t => {
            const texto = `${t.nombre} ${t.responsable} ${t.fecha} ${t.prioridad} ${t.estado}`.toLowerCase();
            return texto.includes(filtro.toLowerCase());
        });
        
        // Filtros combinados
        if (responsableFiltro) tareas = tareas.filter(t => t.responsable === responsableFiltro);
        if (prioridadFiltro) tareas = tareas.filter(t => t.prioridad === prioridadFiltro);

        // Limpiar todas las columnas pero preservar los botones de agregar
        const columnPendiente = document.getElementById('column-pendiente');
        const columnProceso = document.getElementById('column-proceso');
        const columnCompletada = document.getElementById('column-completada');
        
        // Guardar los botones de agregar
        const addButtonPendiente = columnPendiente.querySelector('.add-task-placeholder');
        const addButtonProceso = columnProceso.querySelector('.add-task-placeholder');
        const addButtonCompletada = columnCompletada.querySelector('.add-task-placeholder');
        
        // Limpiar columnas
        columnPendiente.innerHTML = '';
        columnProceso.innerHTML = '';
        columnCompletada.innerHTML = '';
        
        // Restaurar los botones de agregar
        if (addButtonPendiente) columnPendiente.appendChild(addButtonPendiente);
        if (addButtonProceso) columnProceso.appendChild(addButtonProceso);
        if (addButtonCompletada) columnCompletada.appendChild(addButtonCompletada);

        if (tareas.length === 0) {
            document.getElementById('no-tasks-message').style.display = 'flex';
        } else {
            document.getElementById('no-tasks-message').style.display = 'none';

            tareas.forEach((tarea) => {
                const taskCard = crearTarjetaTarea(tarea);
                
                // Agregar la tarjeta a la columna correspondiente
                const columnId = `column-${tarea.estado}`;
                const column = document.getElementById(columnId);
                if (column) {
                    column.appendChild(taskCard);
                }
            });
        }

        // Actualizar contadores de columnas
        actualizarContadoresColumnas();
        await actualizarContadores();
        
        // Inicializar drag and drop después de renderizar
        inicializarDragAndDrop();
    }

    // Función para crear una tarjeta de tarea
    function crearTarjetaTarea(tarea) {
        const taskCard = document.createElement('div');
        taskCard.className = 'task-card';
        taskCard.draggable = true;
        taskCard.dataset.id = tarea._id;
        taskCard.dataset.estado = tarea.estado;

        const fechaPlazo = formatoDiaMes(tarea.fecha);
        const responsableDisplay = tarea.responsable.split(' ')[0];
        const responsableAvatar = obtenerAvatarResponsable(tarea.responsable);
        
        // Verificar si la fecha está vencida
        const fechaActual = new Date();
        const fechaPlazoDate = new Date(tarea.fecha);
        const isUrgent = fechaPlazoDate < fechaActual && tarea.estado !== 'completada';

        taskCard.innerHTML = `
            <div class="task-card-header">
                <h4 class="task-title">${tarea.nombre}</h4>
                <span class="task-priority priority-${tarea.prioridad}">${tarea.prioridad.charAt(0).toUpperCase() + tarea.prioridad.slice(1)}</span>
            </div>
            <div class="task-info">
                <div class="task-responsable">
                    <img src="${responsableAvatar}" alt="${tarea.responsable}" class="responsable-avatar">
                    <span>${responsableDisplay}</span>
                </div>
                <div class="task-meta">
                    <i class="fas fa-calendar"></i>
                    <span class="task-deadline ${isUrgent ? 'urgent' : ''}">${fechaPlazo}</span>
                </div>
                ${tarea.comentarios && tarea.comentarios.length > 0 ? `
                <div class="task-meta">
                    <i class="fas fa-comment"></i>
                    <span>${tarea.comentarios.length} comentario${tarea.comentarios.length > 1 ? 's' : ''}</span>
                </div>
                ` : ''}
            </div>
            <div class="task-actions">
                <button class="btn-view" onclick="mostrarDetalleTarea('${tarea._id}')" aria-label="Ver detalles">
                    <i class="fas fa-eye"></i>
                </button>
            </div>
        `;

        // Hacer toda la tarjeta clickeable para ver detalles
        taskCard.addEventListener('click', (e) => {
            if (!e.target.closest('.btn-view')) {
                mostrarDetalleTarea(tarea._id);
            }
        });

        return taskCard;
    }

    // Función para obtener avatar del responsable
    function obtenerAvatarResponsable(responsable) {
        // Mapeo de avatares SVG inline por usuario - versión simplificada
        const avataresUsuarios = {
            'Daniel Escobar': 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNTAiIGhlaWdodD0iNTAiIHZpZXdCb3g9IjAgMCA1MCA1MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIyNSIgY3k9IjI1IiByPSIyMCIgZmlsbD0iI0ZGNkI2QiIvPjxjaXJjbGUgY3g9IjIwIiBjeT0iMjAiIHI9IjIiIGZpbGw9ImJsYWNrIi8+PGNpcmNsZSBjeD0iMzAiIGN5PSIyMCIgcj0iMiIgZmlsbD0iYmxhY2siLz48cGF0aCBkPSJNMjAgMzBRMjUgMzUgMzAgMzAiIHN0cm9rZT0iYmxhY2siIHN0cm9rZS13aWR0aD0iMiIgZmlsbD0ibm9uZSIvPjwvc3ZnPg==',
            'Javiera Follert': 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNTAiIGhlaWdodD0iNTAiIHZpZXdCb3g9IjAgMCA1MCA1MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIyNSIgY3k9IjI1IiByPSIyMCIgZmlsbD0iIzQyQzNGQSIvPjxjaXJjbGUgY3g9IjIwIiBjeT0iMjAiIHI9IjIiIGZpbGw9ImJsYWNrIi8+PGNpcmNsZSBjeD0iMzAiIGN5PSIyMCIgcj0iMiIgZmlsbD0iYmxhY2siLz48cGF0aCBkPSJNMjAgMzBRMjUgMzUgMzAgMzAiIHN0cm9rZT0iYmxhY2siIHN0cm9rZS13aWR0aD0iMiIgZmlsbD0ibm9uZSIvPjwvc3ZnPg==',
            'Juan Felipe Peña': 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNTAiIGhlaWdodD0iNTAiIHZpZXdCb3g9IjAgMCA1MCA1MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIyNSIgY3k9IjI1IiByPSIyMCIgZmlsbD0iI0ZGRDcwMCIvPjxjaXJjbGUgY3g9IjIwIiBjeT0iMjAiIHI9IjIiIGZpbGw9ImJsYWNrIi8+PGNpcmNsZSBjeD0iMzAiIGN5PSIyMCIgcj0iMiIgZmlsbD0iYmxhY2siLz48cGF0aCBkPSJNMjAgMzBRMjUgMzUgMzAgMzAiIHN0cm9rZT0iYmxhY2siIHN0cm9rZS13aWR0aD0iMiIgZmlsbD0ibm9uZSIvPjwvc3ZnPg==',
            'Alvaro Opazo': 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNTAiIGhlaWdodD0iNTAiIHZpZXdCb3g9IjAgMCA1MCA1MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIyNSIgY3k9IjI1IiByPSIyMCIgZmlsbD0iIzAwMDAwMCIvPjxjaXJjbGUgY3g9IjIwIiBjeT0iMjAiIHI9IjIiIGZpbGw9IndoaXRlIi8+PGNpcmNsZSBjeD0iMzAiIGN5PSIyMCIgcj0iMiIgZmlsbD0id2hpdGUiLz48cGF0aCBkPSJNMjAgMzBRMjUgMzUgMzAgMzAiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS13aWR0aD0iMiIgZmlsbD0ibm9uZSIvPjwvc3ZnPg==',
            'Rocío Fernández': 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNTAiIGhlaWdodD0iNTAiIHZpZXdCb3g9IjAgMCA1MCA1MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIyNSIgY3k9IjI1IiByPSIyMCIgZmlsbD0iI0ZGRDcwMCIvPjxjaXJjbGUgY3g9IjIwIiBjeT0iMjAiIHI9IjIiIGZpbGw9ImJsYWNrIi8+PGNpcmNsZSBjeD0iMzAiIGN5PSIyMCIgcj0iMiIgZmlsbD0iYmxhY2siLz48cGF0aCBkPSJNMjAgMzBRMjUgMzUgMzAgMzAiIHN0cm9rZT0iYmxhY2siIHN0cm9rZS13aWR0aD0iMiIgZmlsbD0ibm9uZSIvPjwvc3ZnPg=='
        };
        
        console.log('Obteniendo avatar para:', responsable);
        console.log('Avatar encontrado:', avataresUsuarios[responsable] ? 'SÍ' : 'NO');
        
        // Primero intentar obtener el avatar del usuario desde la base de datos
        if (usuarios && usuarios.length > 0) {
            const usuario = usuarios.find(u => u.nombre === responsable || u.email === responsable);
            console.log('Usuario encontrado:', usuario ? usuario.nombre : 'NO');
            if (usuario && usuario.avatar) {
                console.log('Avatar de BD:', usuario.avatar);
                // Si el avatar de la BD es una ruta de archivo, usar el mapeo inline
                if (usuario.avatar.includes('.svg') || usuario.avatar.includes('.png')) {
                    console.log('Usando avatar inline en lugar de ruta de archivo');
                    return avataresUsuarios[usuario.nombre] || avataresUsuarios['Daniel Escobar'];
                }
                return usuario.avatar;
            }
        }
        
        // Usar el mapeo de avatares inline
        return avataresUsuarios[responsable] || avataresUsuarios['Daniel Escobar'];
    }

    // Función para actualizar contadores de columnas
    function actualizarContadoresColumnas() {
        const estados = ['pendiente', 'proceso', 'completada'];
        estados.forEach(estado => {
            const column = document.getElementById(`column-${estado}`);
            // Contar solo las tarjetas de tareas, no el botón de agregar
            const taskCards = column.querySelectorAll('.task-card');
            document.getElementById(`count-${estado}`).textContent = taskCards.length;
        });
    }

    // Función para cambiar el estado de la tarea
    async function setTaskStatus(id, newEstado) {
        if (!equipoActual) return;
        
        let tareas = await obtenerTareas();
        let tarea = tareas.find(t => t._id === id);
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
        updatedTask.comentarios.push({ 
            texto: commentText, 
            fecha: now, 
            autor: {
                nombre: currentUser.nombre || currentUser,
                email: currentUser.email || currentUser
            }
        });

        try {
            const response = await fetch(`${API_URL}/${id}?equipoId=${equipoActual._id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatedTask)
            });
            if (!response.ok) throw new Error('Error al actualizar la tarea');

            await renderizarTareas(busquedaInput.value, responsableFiltroGlobal, prioridadFiltroGlobal);
            mostrarFeedback(`Estado de tarea actualizado a: ${newEstado.charAt(0).toUpperCase() + newEstado.slice(1)}`, 3000, 'info');
            
            // Enviar notificación push
            if (notificationPermission && tarea.responsable !== currentUser.email) {
                sendNotification('Tarea Actualizada', {
                    body: `La tarea "${tarea.nombre}" ha sido movida a ${newEstado.charAt(0).toUpperCase() + newEstado.slice(1)}`,
                    tag: `task-${id}`,
                    requireInteraction: true
                });
            }
        } catch (error) {
            console.error('Error en setTaskStatus:', error);
            mostrarFeedback('No se pudo actualizar el estado de la tarea.', 4000, 'error');
        }
    }

    // Función para mostrar tarea (vista o edición)
    async function mostrarTarea(id, modo = 'vista') {
        if (!equipoActual) return;
        
        const tareas = await obtenerTareas();
        const tarea = tareas.find(t => t._id === id);
        if (!tarea) return;

        tareaActual = tarea;
        modal.style.display = 'block';

        if (modo === 'vista') {
            // Llenar modo vista
            document.getElementById('task-nombre').textContent = tarea.nombre;
            document.getElementById('task-responsable').textContent = tarea.responsable;
            document.getElementById('task-fecha').textContent = formatoDiaMes(tarea.fecha);
            document.getElementById('task-estado').textContent = tarea.estado === 'proceso' ? 'En Proceso' : tarea.estado.charAt(0).toUpperCase() + tarea.estado.slice(1);
            
            // Prioridad badge
            const prioridadBadge = document.getElementById('task-prioridad');
            prioridadBadge.textContent = tarea.prioridad.charAt(0).toUpperCase() + tarea.prioridad.slice(1);
            prioridadBadge.className = `priority-badge ${tarea.prioridad}`;

            // Comentarios
            const comentariosLista = document.getElementById('comentarios-lista');
            console.log('Comentarios de la tarea:', tarea.comentarios);
            
            if (tarea.comentarios && tarea.comentarios.length > 0) {
                comentariosLista.innerHTML = tarea.comentarios.map(c => {
                    console.log('Procesando comentario:', c);
                    let textoConLinks = c.texto.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank">$1</a>');
                    let imgHtml = c.imagen ? `<br><img src="${c.imagen}" style="max-width:100%;max-height:120px;margin-top:5px;border-radius:8px;">` : '';
                    
                    // Manejar diferentes formatos de autor
                    let autorNombre = '';
                    if (c.autor) {
                        if (typeof c.autor === 'string') {
                            autorNombre = c.autor.split(' ')[0];
                        } else if (c.autor.nombre) {
                            autorNombre = c.autor.nombre.split(' ')[0];
                        } else if (c.autor.email) {
                            autorNombre = c.autor.email.split('@')[0];
                        }
                    }
                    
                    return `<div class="comment-item"><strong>${autorNombre ? autorNombre + ':' : ''} ${formatoFechaComentario(c.fecha)}:</strong> ${textoConLinks}${imgHtml}</div>`;
                }).join('');
            } else {
                comentariosLista.innerHTML = '<div class="comment-item">Sin comentarios</div>';
            }

            cambiarModo('vista');
        } else {
            // Llenar modo edición
            document.getElementById('nombreTarea').value = tarea.nombre;
            document.getElementById('responsableTarea').value = tarea.responsable;
            document.getElementById('fechaTarea').value = tarea.fecha;
            document.getElementById('prioridadTarea').value = tarea.prioridad;
            document.getElementById('comentariosTarea').value = '';

            formTarea.setAttribute('data-edit-id', id);
            cambiarModo('edicion');
        }
    }

    // Función para editar tarea
    async function editarTarea(id) {
        await mostrarTarea(id, 'edicion');
    }

    // Función para mostrar detalle de tarea
    async function mostrarDetalleTarea(id) {
        await mostrarTarea(id, 'vista');
    }

    // Función para agregar comentario
    async function agregarComentario(id) {
        if (!equipoActual) return;
        
        const nuevoComentario = document.getElementById('nuevoComentario').value.trim();
        if (!nuevoComentario) {
            mostrarFeedback('Por favor ingresa un comentario.', 3000, 'error');
            return;
        }
        
        try {
            const tareas = await obtenerTareas();
            const tarea = tareas.find(t => t._id === id);
            if (!tarea) return;
            
            const comentario = {
                texto: nuevoComentario,
                fecha: new Date().toISOString(),
                autor: {
                    nombre: currentUser.nombre || currentUser,
                    email: currentUser.email || currentUser
                }
            };
            
            if (!tarea.comentarios) {
                tarea.comentarios = [];
            }
            tarea.comentarios.push(comentario);
            
            const response = await fetch(`${API_URL}/${id}?equipoId=${equipoActual._id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(tarea)
            });
            
            if (response.ok) {
                document.getElementById('nuevoComentario').value = '';
                mostrarFeedback('Comentario agregado correctamente.', 3000, 'success');
                
                // Actualizar la tarea actual y re-renderizar
                tareaActual = tarea;
                await mostrarTarea(id, 'vista');
            } else {
                mostrarFeedback('Error al agregar comentario.', 3000, 'error');
            }
        } catch (error) {
            console.error('Error al agregar comentario:', error);
            mostrarFeedback('Error al agregar comentario.', 3000, 'error');
        }
    }

    // Función para eliminar tarea
    async function eliminarTarea(id) {
        if (!equipoActual) return;
        
        // Validar que el usuario tiene acceso al equipo actual
        if (!currentUser || !equipoActual.miembros || !equipoActual.miembros.includes(currentUser.email)) {
            mostrarFeedback('No tienes permisos para eliminar tareas en este equipo.', 3000, 'error');
            return;
        }
        
        if (!confirm('¿Estás seguro de que quieres eliminar esta tarea?')) return;

        try {
            const response = await fetch(`${API_URL}/${id}?equipoId=${equipoActual._id}`, {
                method: 'DELETE'
            });

            if (response.ok) {
                mostrarFeedback('Tarea eliminada correctamente.', 3000, 'success');
                await renderizarTareas(busquedaInput.value, responsableFiltroGlobal, prioridadFiltroGlobal);
            } else {
                mostrarFeedback('Error al eliminar la tarea.', 3000, 'error');
            }
        } catch (error) {
            console.error('Error al eliminar tarea:', error);
            mostrarFeedback('Error al eliminar la tarea.', 3000, 'error');
        }
    }

    // Función para cerrar sesión
    function cerrarSesion() {
        // Limpiar localStorage
        localStorage.removeItem('currentUser');
        localStorage.removeItem('equipoActual');
        
        // Limpiar variables globales
        currentUser = 'Usuario';
        equipoActual = null;
        usuarios = [];
        
        // Ocultar aplicación y mostrar modal de acceso
        app.style.display = 'none';
        modalAcceso.style.display = 'flex';
        
        // Limpiar campos del formulario de acceso
        document.getElementById('emailAcceso').value = '';
        document.getElementById('passwordAcceso').value = '';
        
        // Limpiar información del usuario
        if (usuarioActualSpan) {
            usuarioActualSpan.textContent = '';
        }
        
        mostrarFeedback('Sesión cerrada correctamente.', 3000, 'success');
    }

    // Función para mostrar feedback
    function mostrarFeedback(mensaje, tiempo = 2500, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = mensaje;
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.remove();
        }, tiempo);
    }

    // Función para inicializar drag and drop
    function inicializarDragAndDrop() {
        const taskCards = document.querySelectorAll('.task-card');
        const columns = document.querySelectorAll('.column-content');

        taskCards.forEach(card => {
            card.addEventListener('dragstart', handleDragStart);
            card.addEventListener('dragend', handleDragEnd);
        });

        columns.forEach(column => {
            column.addEventListener('dragover', handleDragOver);
            column.addEventListener('dragenter', handleDragEnter);
            column.addEventListener('dragleave', handleDragLeave);
            column.addEventListener('drop', handleDrop);
        });
    }

    function handleDragStart(e) {
        e.dataTransfer.setData('text/plain', e.target.dataset.id);
        e.target.style.opacity = '0.5';
    }

    function handleDragEnd(e) {
        e.target.style.opacity = '1';
    }

    function handleDragOver(e) {
        e.preventDefault();
    }

    function handleDragEnter(e) {
        e.preventDefault();
        const column = e.target.closest('.column-content');
        if (column) column.classList.add('drag-over');
    }

    function handleDragLeave(e) {
        const column = e.target.closest('.column-content');
        if (column) column.classList.remove('drag-over');
    }

    async function handleDrop(e) {
        e.preventDefault();
        const column = e.target.closest('.column-content');
        column.classList.remove('drag-over');
        
        const taskId = e.dataTransfer.getData('text/plain');
        const newEstado = column.id.replace('column-', '');
        
        // Actualizar el estado de la tarea
        await setTaskStatus(taskId, newEstado);
        
        // Re-renderizar las tareas para reflejar el cambio
        await renderizarTareas(busquedaInput.value, responsableFiltroGlobal, prioridadFiltroGlobal);
        
        // Reinicializar drag and drop para las nuevas tarjetas
        inicializarDragAndDrop();
    }

    // Event listeners para el modal
    if (cerrarModal) {
        cerrarModal.addEventListener('click', ocultarModal);
    }
    
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                ocultarModal();
            }
        });
    }
    
    // Event listeners para botones de agregar tarea
    document.querySelectorAll('.btn-add-column').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const estado = e.target.closest('.btn-add-column').getAttribute('data-estado');
            mostrarModalConEstado(estado);
        });
    });
    
    // Event listener para el formulario
    if (formTarea) {
        formTarea.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            if (!equipoActual) {
                mostrarFeedback('No hay equipo seleccionado.', 3000, 'error');
                return;
            }
            
            // Validar que el usuario tiene acceso al equipo actual
            if (!currentUser || !equipoActual.miembros || !equipoActual.miembros.includes(currentUser.email)) {
                mostrarFeedback('No tienes permisos para crear tareas en este equipo.', 3000, 'error');
                return;
            }
            
            const formData = new FormData(formTarea);
            const editId = formTarea.getAttribute('data-edit-id');
            const estadoInicial = formTarea.getAttribute('data-estado-inicial');
            
            const comentariosInicial = document.getElementById('comentariosTarea').value;
            const tareaData = {
                nombre: document.getElementById('nombreTarea').value,
                responsable: document.getElementById('responsableTarea').value,
                fecha: document.getElementById('fechaTarea').value,
                prioridad: document.getElementById('prioridadTarea').value,
                comentarios: comentariosInicial ? [{ 
                    texto: comentariosInicial, 
                    fecha: new Date().toISOString(), 
                    autor: {
                        nombre: currentUser.nombre || currentUser,
                        email: currentUser.email || currentUser
                    }
                }] : [],
                estado: editId ? (await obtenerTareas()).find(t => t._id === editId)?.estado : estadoInicial || 'pendiente'
            };
            
            try {
                if (editId) {
                    // Actualizar tarea existente
                    const response = await fetch(`${API_URL}/${editId}?equipoId=${equipoActual._id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(tareaData)
                    });
                    
                    if (response.ok) {
                        mostrarFeedback('Tarea actualizada correctamente.', 3000, 'success');
                    } else {
                        throw new Error('Error al actualizar tarea');
                    }
                } else {
                    // Crear nueva tarea
                    const response = await fetch(`${API_URL}?equipoId=${equipoActual._id}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(tareaData)
                    });
                    
                    if (response.ok) {
                        const nuevaTarea = await response.json();
                        mostrarFeedback('Tarea creada correctamente.', 3000, 'success');
                        
                        // Enviar notificación push al responsable
                        if (notificationPermission && tareaData.responsable !== currentUser.email) {
                            sendNotification('Nueva Tarea Asignada', {
                                body: `Se te ha asignado la tarea "${tareaData.nombre}"`,
                                tag: `new-task-${nuevaTarea._id}`,
                                requireInteraction: true
                            });
                        }
                    } else {
                        throw new Error('Error al crear tarea');
                    }
                }
                
                ocultarModal();
                await renderizarTareas(busquedaInput.value, responsableFiltroGlobal, prioridadFiltroGlobal);
                
            } catch (error) {
                console.error('Error:', error);
                mostrarFeedback('Error al guardar la tarea.', 3000, 'error');
            }
        });
    }
    
    // Event listeners para filtros
    if (busquedaInput) {
        busquedaInput.addEventListener('input', async () => {
            await renderizarTareas(busquedaInput.value, responsableFiltroGlobal, prioridadFiltroGlobal);
        });
    }
    
    if (responsableFiltro) {
        responsableFiltro.addEventListener('change', async () => {
            responsableFiltroGlobal = responsableFiltro.value;
            await renderizarTareas(busquedaInput.value, responsableFiltroGlobal, prioridadFiltroGlobal);
        });
    }
    
    if (prioridadFiltro) {
        prioridadFiltro.addEventListener('change', async () => {
            prioridadFiltroGlobal = prioridadFiltro.value;
            await renderizarTareas(busquedaInput.value, responsableFiltroGlobal, prioridadFiltroGlobal);
        });
    }
    
    // Event listeners para botones del modal
    document.getElementById('btn-editar-tarea')?.addEventListener('click', () => {
        cambiarModo('edicion');
    });
    
    document.getElementById('btn-eliminar-tarea')?.addEventListener('click', () => {
        if (tareaActual) {
            eliminarTarea(tareaActual._id);
            ocultarModal();
        }
    });
    
    // Event listener para agregar comentarios
    document.getElementById('btn-agregar-comentario')?.addEventListener('click', async () => {
        if (tareaActual) {
            await agregarComentario(tareaActual._id);
        }
    });
    
    // Event listener para cerrar sesión
    btnCerrarSesion?.addEventListener('click', cerrarSesion);
    
    // Verificar si hay un equipo guardado
    const equipoGuardado = localStorage.getItem('equipoActual');
    const usuarioGuardado = localStorage.getItem('currentUser');
    if (equipoGuardado && usuarioGuardado) {
        equipoActual = JSON.parse(equipoGuardado);
        currentUser = JSON.parse(usuarioGuardado);
        equipoActualSpan.textContent = equipoActual.nombre;
        
        // Mostrar nombre del usuario
        if (usuarioActualSpan) {
            usuarioActualSpan.textContent = currentUser.nombre;
        }
        
        // Cargar usuarios y miembros del equipo desde la API
        (async () => {
            try {
                // Cargar usuarios para los avatares
                const responseUsuarios = await fetch('http://localhost:3000/api/usuarios');
                usuarios = await responseUsuarios.json();
                console.log('Usuarios cargados en sesión restaurada:', usuarios.length);
                
                // Obtener miembros del equipo
                const response = await fetch(EQUIPOS_API_URL);
                const equipos = await response.json();
                const equipoCompleto = equipos.find(e => e._id === equipoActual._id);
                
                if (equipoCompleto && equipoCompleto.miembros) {
                    actualizarResponsables(equipoCompleto.miembros);
                } else {
                    console.error('No se encontró el equipo o sus miembros');
                    actualizarResponsables([]);
                }
            } catch (error) {
                console.error('Error al obtener datos en sesión restaurada:', error);
                actualizarResponsables([]);
            }
        })();
        
        app.style.display = 'block';
        renderizarTareas();
    }
    
    // Inicializar acceso
    await initializeAccess();
    
    console.log('Initialization complete');
});