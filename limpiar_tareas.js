const { MongoClient, ObjectId } = require('mongodb');

const MONGO_URI = 'mongodb+srv://felipeconce:Jorge450@cluster0.1rl79vt.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0';
const DB_NAME = 'panel_tareas';
const COLLECTION = 'tareas';

async function limpiarTareas() {
    const client = new MongoClient(MONGO_URI);
    
    try {
        await client.connect();
        const db = client.db(DB_NAME);
        const tareasCol = db.collection(COLLECTION);
        
        console.log('🔍 Listando todas las tareas...');
        const tareas = await tareasCol.find({}).toArray();
        
        console.log(`\n📊 Total de tareas encontradas: ${tareas.length}`);
        
        if (tareas.length === 0) {
            console.log('✅ No hay tareas para mostrar');
            return;
        }
        
        console.log('\n📋 Tareas existentes:');
        tareas.forEach((tarea, index) => {
            console.log(`\n${index + 1}. ID: ${tarea._id}`);
            console.log(`   Nombre: ${tarea.nombre}`);
            console.log(`   Responsable: ${tarea.responsable}`);
            console.log(`   Estado: ${tarea.estado}`);
            console.log(`   Fecha: ${tarea.fecha}`);
            console.log(`   Prioridad: ${tarea.prioridad}`);
        });
        
        // Buscar tareas de Javiera específicamente
        const tareasJaviera = tareas.filter(t => t.responsable === 'Javiera Follert');
        console.log(`\n👤 Tareas de Javiera: ${tareasJaviera.length}`);
        tareasJaviera.forEach((tarea, index) => {
            console.log(`   ${index + 1}. ${tarea.nombre} (${tarea.estado})`);
        });
        
        // Preguntar si eliminar todas las tareas
        console.log('\n🗑️  ¿Deseas eliminar todas las tareas? (s/n)');
        console.log('   Esto limpiará completamente la base de datos');
        
        // Por ahora, eliminar automáticamente las tareas de Javiera
        if (tareasJaviera.length > 0) {
            console.log('\n🧹 Eliminando tareas de Javiera...');
            for (const tarea of tareasJaviera) {
                await tareasCol.deleteOne({ _id: tarea._id });
                console.log(`   ✅ Eliminada: ${tarea.nombre}`);
            }
        }
        
        // Verificar tareas restantes
        const tareasRestantes = await tareasCol.find({}).toArray();
        console.log(`\n✅ Tareas restantes: ${tareasRestantes.length}`);
        
    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await client.close();
    }
}

limpiarTareas(); 