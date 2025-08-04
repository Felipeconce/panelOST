const { MongoClient, ObjectId } = require('mongodb');

const MONGO_URI = 'mongodb+srv://felipeconce:Jorge450@cluster0.1rl79vt.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0';
const DB_NAME = 'panel_tareas';

async function crearTareasPrueba() {
    const client = new MongoClient(MONGO_URI);
    
    try {
        await client.connect();
        console.log('✅ Conectado a MongoDB Atlas');
        
        const db = client.db(DB_NAME);
        const tareasCol = db.collection('tareas');
        const equiposCol = db.collection('equipos');
        
        // Obtener el equipo de desarrollo
        const equipoDesarrollo = await equiposCol.findOne({ nombre: 'Equipo Desarrollo' });
        
        if (!equipoDesarrollo) {
            console.error('❌ No se encontró el equipo de desarrollo');
            return;
        }
        
        // Crear tareas de prueba
        const tareasPrueba = [
            {
                nombre: 'Implementar sistema de login',
                responsable: 'Daniel Escobar',
                fecha: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 días
                prioridad: 'alta',
                estado: 'pendiente',
                equipoId: equipoDesarrollo._id,
                comentarios: [
                    {
                        texto: 'Tarea asignada a Daniel',
                        fecha: new Date().toISOString(),
                        autor: 'Alvaro Opazo'
                    }
                ],
                creada: new Date().toISOString()
            },
            {
                nombre: 'Diseñar interfaz de usuario',
                responsable: 'Javiera Follert',
                fecha: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(), // 5 días
                prioridad: 'media',
                estado: 'proceso',
                equipoId: equipoDesarrollo._id,
                comentarios: [
                    {
                        texto: 'Iniciando diseño de UI/UX',
                        fecha: new Date().toISOString(),
                        autor: 'Javiera Follert'
                    }
                ],
                creada: new Date().toISOString()
            },
            {
                nombre: 'Configurar base de datos',
                responsable: 'Juan Felipe Peña',
                fecha: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 días
                prioridad: 'alta',
                estado: 'completada',
                equipoId: equipoDesarrollo._id,
                comentarios: [
                    {
                        texto: 'Base de datos configurada exitosamente',
                        fecha: new Date().toISOString(),
                        autor: 'Juan Felipe Peña'
                    }
                ],
                creada: new Date().toISOString()
            },
            {
                nombre: 'Revisar código de seguridad',
                responsable: 'Alvaro Opazo',
                fecha: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(), // 2 días
                prioridad: 'alta',
                estado: 'pendiente',
                equipoId: equipoDesarrollo._id,
                comentarios: [],
                creada: new Date().toISOString()
            },
            {
                nombre: 'Documentar API',
                responsable: 'Rocío Fernández',
                fecha: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(), // 10 días
                prioridad: 'baja',
                estado: 'proceso',
                equipoId: equipoDesarrollo._id,
                comentarios: [
                    {
                        texto: 'Documentación en progreso',
                        fecha: new Date().toISOString(),
                        autor: 'Rocío Fernández'
                    }
                ],
                creada: new Date().toISOString()
            }
        ];
        
        // Limpiar tareas existentes del equipo
        await tareasCol.deleteMany({ equipoId: equipoDesarrollo._id });
        console.log('🗑️ Tareas existentes eliminadas');
        
        // Insertar nuevas tareas
        const result = await tareasCol.insertMany(tareasPrueba);
        console.log('✅ Tareas de prueba creadas:', result.insertedIds);
        
        console.log('\n🎉 Tareas de prueba creadas exitosamente!');
        console.log('📋 Tareas creadas:');
        tareasPrueba.forEach((tarea, index) => {
            console.log(`${index + 1}. ${tarea.nombre} - ${tarea.responsable} (${tarea.estado})`);
        });
        
    } catch (error) {
        console.error('❌ Error creando tareas de prueba:', error);
    } finally {
        await client.close();
    }
}

crearTareasPrueba(); 