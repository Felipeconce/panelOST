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
let db, tareasCol;

app.use(cors());
app.use(express.json({limit: '10mb'})); // Aumenta el límite para imágenes base64
app.use(express.static(path.join(__dirname, '..')));

// --- Conexión a MongoDB ---
async function conectarMongo() {
    const client = new MongoClient(MONGO_URI.replace('<db_password>', 'Jorge450'));
    await client.connect();
    db = client.db(DB_NAME);
    tareasCol = db.collection(COLLECTION);
    console.log('Conectado a MongoDB Atlas');
}
conectarMongo().catch(err => {
    console.error('Error conectando a MongoDB:', err);
    process.exit(1);
});

// --- API ---
// GET /api/tareas
app.get('/api/tareas', async (req, res) => {
    try {
        const tareas = await tareasCol.find({}).toArray();
        console.log('GET /api/tareas - Tareas encontradas:', tareas.length);
        console.log('IDs disponibles:', tareas.map(t => t._id));
        res.json(tareas);
    } catch (err) {
        console.error('Error al obtener tareas:', err);
        res.status(500).json({error: 'Error al obtener tareas'});
    }
});

// GET /api/tareas/:id - Endpoint de prueba para verificar una tarea específica
app.get('/api/tareas/:id', async (req, res) => {
    try {
        const id = req.params.id;
        console.log('GET /api/tareas/:id - Buscando tarea con ID:', id);
        
        if (!ObjectId.isValid(id)) {
            return res.status(400).send('ID de tarea inválido');
        }
        
        const tarea = await tareasCol.findOne({_id: new ObjectId(id)});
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

// POST /api/tareas
app.post('/api/tareas', async (req, res) => {
    try {
        const nuevaTarea = {
            ...req.body,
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

// PUT /api/tareas/:id
app.put('/api/tareas/:id', async (req, res) => {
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
        console.log('Datos a actualizar:', update);
        
        // Usar updateOne en lugar de findOneAndUpdate para simplificar
        const result = await tareasCol.updateOne(
            {_id: new ObjectId(id)},
            {$set: update}
        );
        
        if (result.matchedCount === 0) {
            console.log('Tarea no encontrada con ID:', id);
            return res.status(404).send('Tarea no encontrada');
        }
        
        console.log('Tarea actualizada exitosamente. Matched:', result.matchedCount, 'Modified:', result.modifiedCount);
        
        // Obtener la tarea actualizada para devolverla
        const tareaActualizada = await tareasCol.findOne({_id: new ObjectId(id)});
        res.json(tareaActualizada);
    } catch (err) {
        console.error('Error al actualizar tarea:', err);
        res.status(500).json({error: 'Error al actualizar tarea: ' + err.message});
    }
});

// DELETE /api/tareas/:id
app.delete('/api/tareas/:id', async (req, res) => {
    try {
        const id = req.params.id;
        const result = await tareasCol.deleteOne({_id: new ObjectId(id)});
        if (result.deletedCount === 0) return res.status(404).send('Tarea no encontrada');
        res.status(204).send();
    } catch (err) {
        res.status(500).json({error: 'Error al eliminar tarea'});
    }
});

// --- Ruta Catch-All para el Frontend ---
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Servidor escuchando en el puerto ${PORT}`);
}); 