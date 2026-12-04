const express = require('express');
const cors = require('cors');
require('dotenv').config();
const db = require('./database');

// Rutas separadas por función del sistema :D
const authRoutes = require('./routes/auth.routes');
const tasksRoutes = require('./routes/tasks.routes');
const externalRoutes = require('./routes/external.routes');

const app = express();

app.use(express.json());
app.use(cors());

// Servir archivos estáticos del frontend
app.use(express.static('public'));

// Conectar las rutas separadas bajo /api
app.use('/api', authRoutes);
app.use('/api', tasksRoutes);
app.use('/api', externalRoutes);

const PORT = process.env.PORT || 3000;

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`🔥 Servidor corriendo en http://localhost:${PORT}`);
    });
}

module.exports = app;