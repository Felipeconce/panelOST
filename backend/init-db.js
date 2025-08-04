const { MongoClient, ObjectId } = require('mongodb');

const MONGO_URI = 'mongodb+srv://felipeconce:Jorge450@cluster0.1rl79vt.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0';
const DB_NAME = 'panel_tareas';

async function inicializarBaseDeDatos() {
    const client = new MongoClient(MONGO_URI);
    
    try {
        await client.connect();
        console.log('✅ Conectado a MongoDB Atlas');
        
        const db = client.db(DB_NAME);
        const equiposCol = db.collection('equipos');
        const usuariosCol = db.collection('usuarios');
        
        // Limpiar colecciones existentes
        await equiposCol.deleteMany({});
        await usuariosCol.deleteMany({});
        console.log('🗑️ Colecciones limpiadas');
        
        // Crear equipos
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
        
        const resultEquipos = await equiposCol.insertMany(equiposPorDefecto);
        console.log('✅ Equipos creados:', resultEquipos.insertedIds);
        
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
            
            const resultUsuarios = await usuariosCol.insertMany(usuariosPorDefecto);
            console.log('✅ Usuarios creados:', resultUsuarios.insertedIds);
        }
        
        console.log('\n🎉 Base de datos inicializada correctamente!');
        console.log('\n📋 Credenciales de prueba:');
        console.log('Email: daniel@empresa.com | Password: 123456');
        console.log('Email: javiera@empresa.com | Password: 123456');
        console.log('Email: juan@empresa.com | Password: 123456');
        console.log('Email: alvaro@empresa.com | Password: 123456');
        console.log('Email: rocio@empresa.com | Password: 123456');
        
    } catch (error) {
        console.error('❌ Error inicializando base de datos:', error);
    } finally {
        await client.close();
    }
}

inicializarBaseDeDatos(); 