const express = require('express');
const cors = require('cors');
const path = require('path');
const { MongoClient, ObjectId } = require('mongodb');

const app = express();
const PORT = process.env.PORT || 3000;

// --- MongoDB Atlas ---
const MONGO_URI = 'mongodb+srv://felipeconce:<db_password>@cluster0.1rl79vt.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0';
const DB_NAME = 'panel_tareas';
const COLLECTION = 'tareas';
const EQUIPOS_COLLECTION = 'equipos';
const USUARIOS_COLLECTION = 'usuarios';
let db, tareasCol, equiposCol, usuariosCol;
let equiposDemo = [];
let usuariosDemo = [];
let tareasDemo = [];

app.use(cors());
app.use(express.json({limit: '10mb'})); // Aumenta el límite para imágenes base64
app.use(express.static(path.join(__dirname, '..')));

// --- Conexión a MongoDB ---
async function conectarMongo() {
    try {
        // Intentar conectar a MongoDB Atlas
        const client = new MongoClient(MONGO_URI.replace('<db_password>', 'Jorge450'), {
            serverSelectionTimeoutMS: 10000,
            socketTimeoutMS: 45000,
        });
        
        await client.connect();
        db = client.db(DB_NAME);
        tareasCol = db.collection(COLLECTION);
        equiposCol = db.collection(EQUIPOS_COLLECTION);
        usuariosCol = db.collection(USUARIOS_COLLECTION);
        console.log('✅ Conectado a MongoDB Atlas');
        
        // Inicializar equipos después de conectar
        if (equiposCol) {
            await inicializarEquipos();
        } else {
            console.error('Error: equiposCol no está definido');
        }
    } catch (error) {
        console.error('❌ Error conectando a MongoDB Atlas:', error.message);
        console.log('🚀 Iniciando modo demo con datos en memoria');
        
        // Modo demo con datos en memoria
        db = null;
        tareasCol = null;
        equiposCol = null;
        usuariosCol = null;
        
        // Inicializar datos de demo
        await inicializarDatosDemo();
    }
}

// --- Datos de Demo ---
async function inicializarDatosDemo() {
    console.log('📊 Inicializando datos de demo...');
    
    // Datos de equipos en memoria
    equiposDemo = [
        {
            _id: 'demo-equipo-1',
            nombre: 'Equipo Desarrollo',
            descripcion: 'Equipo principal de desarrollo'
        }
    ];
    
    // Datos de usuarios en memoria
    usuariosDemo = [
        {
            _id: 'demo-usuario-1',
            email: 'alvaro@empresa.com',
            password: '123456',
            nombre: 'Alvaro Opazo',
            equipoId: 'demo-equipo-1'
        },
        {
            _id: 'demo-usuario-2',
            email: 'daniel@empresa.com',
            password: '123456',
            nombre: 'Daniel Escobar',
            equipoId: 'demo-equipo-1'
        },
        {
            _id: 'demo-usuario-3',
            email: 'javiera@empresa.com',
            password: '123456',
            nombre: 'Javiera Follert',
            equipoId: 'demo-equipo-1'
        }
    ];
    
    // Datos de tareas en memoria
    tareasDemo = [
        {
            _id: 'demo-tarea-1',
            nombre: 'Configurar base de datos',
            responsable: 'alvaro@empresa.com',
            fecha: '2025-08-31',
            prioridad: 'alta',
            estado: 'en proceso',
            equipoId: 'demo-equipo-1',
            comentarios: []
        }
    ];
    
    console.log('✅ Datos de demo inicializados');
}
conectarMongo().catch(err => {
    console.error('Error conectando a MongoDB:', err);
    process.exit(1);
});

// --- Middleware para validar equipo ---
function validarEquipo(req, res, next) {
    const equipoId = req.headers['x-equipo-id'] || req.query.equipoId;
    if (!equipoId) {
        return res.status(401).json({error: 'ID de equipo requerido'});
    }
    req.equipoId = equipoId;
    next();
}

// --- API Equipos ---
// GET /api/equipos - Listar todos los equipos
app.get('/api/equipos', async (req, res) => {
    try {
        if (equiposCol) {
            // Usar MongoDB
            const equipos = await equiposCol.find({}).toArray();
            console.log('GET /api/equipos - Equipos encontrados:', equipos.length);
            res.json(equipos);
        } else {
            // Usar datos de demo
            console.log('GET /api/equipos - Usando datos de demo');
            res.json(equiposDemo);
        }
    } catch (err) {
        console.error('Error al obtener equipos:', err);
        res.status(500).json({error: 'Error al obtener equipos'});
    }
});

// POST /api/equipos - Crear nuevo equipo
app.post('/api/equipos', async (req, res) => {
    try {
        const nuevoEquipo = {
            ...req.body,
            creado: new Date().toISOString(),
            miembros: req.body.miembros || []
        };
        const result = await equiposCol.insertOne(nuevoEquipo);
        nuevoEquipo._id = result.insertedId;
        res.status(201).json(nuevoEquipo);
    } catch (err) {
        res.status(500).json({error: 'Error al crear equipo'});
    }
});

// POST /api/equipos/init - Forzar inicialización de equipos
app.post('/api/equipos/init', async (req, res) => {
    try {
        await inicializarEquipos();
        const equipos = await equiposCol.find({}).toArray();
        res.json({message: 'Equipos inicializados', equipos: equipos});
    } catch (err) {
        console.error('Error al inicializar equipos:', err);
        res.status(500).json({error: 'Error al inicializar equipos'});
    }
});

// POST /api/usuarios/init - Forzar inicialización de usuarios
app.post('/api/usuarios/init', async (req, res) => {
    try {
        await inicializarUsuarios();
        const usuarios = await usuariosCol.find({}).toArray();
        res.json({message: 'Usuarios inicializados', usuarios: usuarios});
    } catch (err) {
        console.error('Error al inicializar usuarios:', err);
        res.status(500).json({error: 'Error al inicializar usuarios'});
    }
});

// --- API Usuarios ---
// POST /api/auth/login - Autenticación de usuarios
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        if (usuariosCol && equiposCol) {
            // Usar MongoDB
            const usuario = await usuariosCol.findOne({ email: email.toLowerCase() });
            
            if (!usuario) {
                return res.status(401).json({error: 'Usuario no encontrado'});
            }
            
            if (usuario.password !== password) {
                return res.status(401).json({error: 'Contraseña incorrecta'});
            }
            
            const equipo = await equiposCol.findOne({ _id: new ObjectId(usuario.equipoId) });
            
            if (!equipo) {
                return res.status(401).json({error: 'Usuario no asignado a ningún equipo'});
            }
            
            res.json({
                success: true,
                usuario: {
                    email: usuario.email,
                    nombre: usuario.nombre,
                    equipoId: equipo._id,
                    equipoNombre: equipo.nombre
                }
            });
        } else {
            // Usar datos de demo
            const usuario = usuariosDemo.find(u => u.email.toLowerCase() === email.toLowerCase());
            
            if (!usuario) {
                return res.status(401).json({error: 'Usuario no encontrado'});
            }
            
            if (usuario.password !== password) {
                return res.status(401).json({error: 'Contraseña incorrecta'});
            }
            
            const equipo = equiposDemo.find(e => e._id === usuario.equipoId);
            
            if (!equipo) {
                return res.status(401).json({error: 'Usuario no asignado a ningún equipo'});
            }
            
            res.json({
                success: true,
                usuario: {
                    email: usuario.email,
                    nombre: usuario.nombre,
                    equipoId: equipo._id,
                    equipoNombre: equipo.nombre
                }
            });
        }
        
    } catch (err) {
        console.error('Error en login:', err);
        res.status(500).json({error: 'Error en autenticación'});
    }
});

// GET /api/usuarios - Listar usuarios (solo admin)
app.get('/api/usuarios', async (req, res) => {
    try {
        const usuarios = await usuariosCol.find({}).toArray();
        res.json(usuarios);
    } catch (err) {
        res.status(500).json({error: 'Error al obtener usuarios'});
    }
});

// POST /api/usuarios - Crear usuario (solo admin)
app.post('/api/usuarios', async (req, res) => {
    try {
        // Lista de avatares de animales disponibles
        const avataresAnimales = [
            'img/animales/gato.svg',
            'img/animales/perro.svg',
            'img/animales/conejo.svg',
            'img/animales/panda.svg',
            'img/animales/leon.svg',
            'img/animales/tigre.svg',
            'img/animales/elefante.svg',
            'img/animales/jirafa.svg'
        ];
        
        // Seleccionar avatar al azar
        const avatarAleatorio = avataresAnimales[Math.floor(Math.random() * avataresAnimales.length)];
        
        const nuevoUsuario = {
            ...req.body,
            email: req.body.email.toLowerCase(),
            avatar: avatarAleatorio,
            creado: new Date().toISOString()
        };
        
        // Verificar que el email no exista
        const usuarioExistente = await usuariosCol.findOne({ email: nuevoUsuario.email });
        if (usuarioExistente) {
            return res.status(400).json({error: 'El email ya está registrado'});
        }
        
        const result = await usuariosCol.insertOne(nuevoUsuario);
        nuevoUsuario._id = result.insertedId;
        res.status(201).json(nuevoUsuario);
    } catch (err) {
        res.status(500).json({error: 'Error al crear usuario'});
    }
});

// GET /api/tareas-admin - Obtener todas las tareas (solo admin)
app.get('/api/tareas-admin', async (req, res) => {
    try {
        const tareas = await tareasCol.find({}).toArray();
        res.json(tareas);
    } catch (err) {
        res.status(500).json({error: 'Error al obtener tareas'});
    }
});

// PUT /api/usuarios/:id - Actualizar usuario (solo admin)
app.put('/api/usuarios/:id', async (req, res) => {
    try {
        const id = req.params.id;
        if (!ObjectId.isValid(id)) {
            return res.status(400).json({error: 'ID de usuario inválido'});
        }
        
        const update = {...req.body};
        delete update._id;
        
        const result = await usuariosCol.updateOne(
            {_id: new ObjectId(id)},
            {$set: update}
        );
        
        if (result.matchedCount === 0) {
            return res.status(404).json({error: 'Usuario no encontrado'});
        }
        
        res.json({message: 'Usuario actualizado correctamente'});
    } catch (err) {
        res.status(500).json({error: 'Error al actualizar usuario'});
    }
});

// DELETE /api/usuarios/:id - Eliminar usuario (solo admin)
app.delete('/api/usuarios/:id', async (req, res) => {
    try {
        const id = req.params.id;
        if (!ObjectId.isValid(id)) {
            return res.status(400).json({error: 'ID de usuario inválido'});
        }
        
        const result = await usuariosCol.deleteOne({_id: new ObjectId(id)});
        
        if (result.deletedCount === 0) {
            return res.status(404).json({error: 'Usuario no encontrado'});
        }
        
        res.json({message: 'Usuario eliminado correctamente'});
    } catch (err) {
        res.status(500).json({error: 'Error al eliminar usuario'});
    }
});

// PUT /api/equipos/:id - Actualizar equipo (solo admin)
app.put('/api/equipos/:id', async (req, res) => {
    try {
        const id = req.params.id;
        if (!ObjectId.isValid(id)) {
            return res.status(400).json({error: 'ID de equipo inválido'});
        }
        
        const update = {...req.body};
        delete update._id;
        
        const result = await equiposCol.updateOne(
            {_id: new ObjectId(id)},
            {$set: update}
        );
        
        if (result.matchedCount === 0) {
            return res.status(404).json({error: 'Equipo no encontrado'});
        }
        
        res.json({message: 'Equipo actualizado correctamente'});
    } catch (err) {
        res.status(500).json({error: 'Error al actualizar equipo'});
    }
});

// DELETE /api/equipos/:id - Eliminar equipo (solo admin)
app.delete('/api/equipos/:id', async (req, res) => {
    try {
        const id = req.params.id;
        if (!ObjectId.isValid(id)) {
            return res.status(400).json({error: 'ID de equipo inválido'});
        }
        
        const result = await equiposCol.deleteOne({_id: new ObjectId(id)});
        
        if (result.deletedCount === 0) {
            return res.status(404).json({error: 'Equipo no encontrado'});
        }
        
        res.json({message: 'Equipo eliminado correctamente'});
    } catch (err) {
        res.status(500).json({error: 'Error al eliminar equipo'});
    }
});

// DELETE /api/tareas-admin/:id - Eliminar tarea (solo admin)
app.delete('/api/tareas-admin/:id', async (req, res) => {
    try {
        const id = req.params.id;
        if (!ObjectId.isValid(id)) {
            return res.status(400).json({error: 'ID de tarea inválido'});
        }
        
        const result = await tareasCol.deleteOne({_id: new ObjectId(id)});
        
        if (result.deletedCount === 0) {
            return res.status(404).json({error: 'Tarea no encontrada'});
        }
        
        res.json({message: 'Tarea eliminada correctamente'});
    } catch (err) {
        res.status(500).json({error: 'Error al eliminar tarea'});
    }
});

// --- API Tareas con Filtrado por Equipo ---
// GET /api/tareas - Obtener tareas del equipo específico
app.get('/api/tareas', validarEquipo, async (req, res) => {
    try {
        const tareas = await tareasCol.find({equipoId: req.equipoId}).toArray();
        console.log(`GET /api/tareas - Tareas encontradas para equipo ${req.equipoId}:`, tareas.length);
        console.log('IDs disponibles:', tareas.map(t => t._id));
        res.json(tareas);
    } catch (err) {
        console.error('Error al obtener tareas:', err);
        res.status(500).json({error: 'Error al obtener tareas'});
    }
});

// GET /api/tareas/:id - Endpoint de prueba para verificar una tarea específica
app.get('/api/tareas/:id', validarEquipo, async (req, res) => {
    try {
        const id = req.params.id;
        console.log('GET /api/tareas/:id - Buscando tarea con ID:', id);
        
        if (!ObjectId.isValid(id)) {
            return res.status(400).send('ID de tarea inválido');
        }
        
        const tarea = await tareasCol.findOne({_id: new ObjectId(id), equipoId: req.equipoId});
        if (!tarea) {
            console.log('Tarea no encontrada con ID:', id);
            return res.status(404).send('Tarea no encontrada');
        }
        
        console.log('Tarea encontrada:', tarea._id);
        res.json(tarea);
    } catch (err) {
        console.error('Error al buscar tarea:', err);
        res.status(500).json({error: 'Error al buscar tarea'});
    }
});

// POST /api/tareas - Crear tarea para equipo específico
app.post('/api/tareas', validarEquipo, async (req, res) => {
    try {
        const nuevaTarea = {
            ...req.body,
            equipoId: req.equipoId,
            creada: new Date().toISOString(),
            comentarios: req.body.comentarios || []
        };
        const result = await tareasCol.insertOne(nuevaTarea);
        nuevaTarea._id = result.insertedId;
        res.status(201).json(nuevaTarea);
    } catch (err) {
        res.status(500).json({error: 'Error al crear tarea'});
    }
});

// PUT /api/tareas/:id - Actualizar tarea del equipo específico
app.put('/api/tareas/:id', validarEquipo, async (req, res) => {
    try {
        const id = req.params.id;
        console.log('=== PUT /api/tareas/:id ===');
        console.log('ID recibido:', id);
        
        // Verificar que el ID sea válido
        if (!ObjectId.isValid(id)) {
            console.log('ID inválido:', id);
            return res.status(400).send('ID de tarea inválido');
        }
        
        const update = {...req.body};
        delete update._id;
        update.equipoId = req.equipoId; // Asegurar que pertenece al equipo
        
        const result = await tareasCol.updateOne(
            {_id: new ObjectId(id), equipoId: req.equipoId},
            {$set: update}
        );
        
        if (result.matchedCount === 0) {
            console.log('Tarea no encontrada o no pertenece al equipo');
            return res.status(404).send('Tarea no encontrada');
        }
        
        console.log('Tarea actualizada correctamente');
        res.json({message: 'Tarea actualizada correctamente'});
    } catch (err) {
        console.error('Error al actualizar tarea:', err);
        res.status(500).json({error: 'Error al actualizar tarea'});
    }
});

// DELETE /api/tareas/:id - Eliminar tarea del equipo específico
app.delete('/api/tareas/:id', validarEquipo, async (req, res) => {
    try {
        const id = req.params.id;
        console.log('=== DELETE /api/tareas/:id ===');
        console.log('ID recibido:', id);
        
        if (!ObjectId.isValid(id)) {
            console.log('ID inválido:', id);
            return res.status(400).send('ID de tarea inválido');
        }
        
        const result = await tareasCol.deleteOne({_id: new ObjectId(id), equipoId: req.equipoId});
        
        if (result.deletedCount === 0) {
            console.log('Tarea no encontrada o no pertenece al equipo');
            return res.status(404).send('Tarea no encontrada');
        }
        
        console.log('Tarea eliminada correctamente');
        res.json({message: 'Tarea eliminada correctamente'});
    } catch (err) {
        console.error('Error al eliminar tarea:', err);
        res.status(500).json({error: 'Error al eliminar tarea'});
    }
});

// --- Inicializar equipos por defecto ---
async function inicializarEquipos() {
    try {
        const equiposExistentes = await equiposCol.countDocuments();
        if (equiposExistentes === 0) {
            const equiposPorDefecto = [
                {
                    nombre: 'Equipo Desarrollo',
                    descripcion: 'Equipo de desarrollo de software',
                    miembros: ['daniel@empresa.com', 'javiera@empresa.com', 'juan@empresa.com', 'alvaro@empresa.com', 'rocio@empresa.com'],
                    color: '#007bff',
                    creado: new Date().toISOString()
                },
                {
                    nombre: 'Equipo Marketing',
                    descripcion: 'Equipo de marketing y comunicación',
                    miembros: ['ana@empresa.com', 'carlos@empresa.com', 'maria@empresa.com'],
                    color: '#28a745',
                    creado: new Date().toISOString()
                },
                {
                    nombre: 'Equipo Ventas',
                    descripcion: 'Equipo de ventas y atención al cliente',
                    miembros: ['pedro@empresa.com', 'laura@empresa.com', 'roberto@empresa.com'],
                    color: '#ffc107',
                    creado: new Date().toISOString()
                }
            ];
            
            const result = await equiposCol.insertMany(equiposPorDefecto);
            console.log('✅ Equipos por defecto creados');
            
            // Inicializar usuarios después de crear los equipos
            await inicializarUsuarios();
        }
    } catch (error) {
        console.error('Error al inicializar equipos:', error);
    }
}

// --- Inicializar usuarios por defecto ---
async function inicializarUsuarios() {
    try {
        const usuariosExistentes = await usuariosCol.countDocuments();
        if (usuariosExistentes === 0) {
            // Obtener el equipo de desarrollo
            const equipoDesarrollo = await equiposCol.findOne({ nombre: 'Equipo Desarrollo' });
            
            if (equipoDesarrollo) {
                const usuariosPorDefecto = [
                    {
                        nombre: 'Daniel Escobar',
                        email: 'daniel@empresa.com',
                        password: '123456',
                        equipoId: equipoDesarrollo._id,
                        avatar: 'img/animales/gato.svg',
                        creado: new Date().toISOString()
                    },
                    {
                        nombre: 'Javiera Follert',
                        email: 'javiera@empresa.com',
                        password: '123456',
                        equipoId: equipoDesarrollo._id,
                        avatar: 'img/animales/perro.svg',
                        creado: new Date().toISOString()
                    },
                    {
                        nombre: 'Juan Felipe Peña',
                        email: 'juan@empresa.com',
                        password: '123456',
                        equipoId: equipoDesarrollo._id,
                        avatar: 'img/animales/conejo.svg',
                        creado: new Date().toISOString()
                    },
                    {
                        nombre: 'Alvaro Opazo',
                        email: 'alvaro@empresa.com',
                        password: '123456',
                        equipoId: equipoDesarrollo._id,
                        avatar: 'img/animales/panda.svg',
                        creado: new Date().toISOString()
                    },
                    {
                        nombre: 'Rocío Fernández',
                        email: 'rocio@empresa.com',
                        password: '123456',
                        equipoId: equipoDesarrollo._id,
                        avatar: 'img/animales/leon.svg',
                        creado: new Date().toISOString()
                    }
                ];
                
                await usuariosCol.insertMany(usuariosPorDefecto);
                console.log('✅ Usuarios por defecto creados');
            }
        }
    } catch (error) {
        console.error('Error al inicializar usuarios:', error);
    }
}

// --- API Notificaciones Push ---
const webpush = require('web-push');

// Configurar VAPID keys para notificaciones push
const vapidKeys = webpush.generateVAPIDKeys();
webpush.setVapidDetails(
    'mailto:admin@onlinetask.com',
    vapidKeys.publicKey,
    vapidKeys.privateKey
);

// Almacenar suscripciones (en producción usar base de datos)
const subscriptions = new Map();

// POST /api/notifications/subscribe - Suscribirse a notificaciones
app.post('/api/notifications/subscribe', async (req, res) => {
    try {
        const { subscription, userId, equipoId } = req.body;
        
        // Guardar suscripción en la base de datos
        await db.collection('subscriptions').updateOne(
            { userId },
            { 
                $set: { 
                    subscription, 
                    equipoId, 
                    updatedAt: new Date().toISOString() 
                } 
            },
            { upsert: true }
        );
        
        console.log('Suscripción guardada para usuario:', userId);
        res.json({ success: true, message: 'Suscripción exitosa' });
    } catch (error) {
        console.error('Error al suscribirse:', error);
        res.status(500).json({ error: 'Error al suscribirse' });
    }
});

// POST /api/notifications/send - Enviar notificación
app.post('/api/notifications/send', async (req, res) => {
    try {
        const { title, body, tag, userId, equipoId } = req.body;
        
        // Obtener suscripción del usuario
        const subscriptionDoc = await db.collection('subscriptions').findOne({ userId });
        
        if (!subscriptionDoc) {
            return res.status(404).json({ error: 'Suscripción no encontrada' });
        }
        
        const payload = JSON.stringify({
            title,
            body,
            tag,
            requireInteraction: true
        });
        
        await webpush.sendNotification(subscriptionDoc.subscription, payload);
        
        console.log('Notificación enviada a:', userId);
        res.json({ success: true, message: 'Notificación enviada' });
    } catch (error) {
        console.error('Error al enviar notificación:', error);
        res.status(500).json({ error: 'Error al enviar notificación' });
    }
});

// GET /api/notifications/vapid-public-key - Obtener clave pública VAPID
app.get('/api/notifications/vapid-public-key', (req, res) => {
    res.json({ publicKey: vapidKeys.publicKey });
});

app.listen(PORT, () => {
    console.log(`🚀 Servidor corriendo en puerto ${PORT}`);
    console.log(`📊 Panel de Tareas Multi-Equipo`);
    console.log(`🌐 http://localhost:${PORT}`);
    console.log(`🔔 Notificaciones Push habilitadas`);
}); 