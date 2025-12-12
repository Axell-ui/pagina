// backend/server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { testDbConnection } = require('./src/config/db');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Rutas 
const authRoutes = require('./src/routes/authRoutes');
const productRoutes = require('./src/routes/productRoutes');
const salesRoutes = require('./src/routes/salesRoutes');
const userRoutes = require('./src/routes/userRoutes');

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/users', userRoutes);

// Ruta de prueba
app.get('/', (req, res) => {
    res.send('✅ API del Sistema de Ventas de Calzado funcionando!');
});

// Puerto
const PORT = process.env.PORT || 5000;

// Inicializar backend
async function startServer() {
    console.log('Iniciando backend...');

    // Probar conexión a la BD sin detener el servidor
    try {
        await testDbConnection();
        console.log('✅ Conexión a la base de datos verificada');
    } catch (err) {
        console.error('⚠️ Error al verificar la conexión con la base de datos:', err.message);
        console.error('El backend seguirá corriendo aunque la BD falle.');
    }

    app.listen(PORT, () => {
        console.log(`🚀 Servidor backend corriendo en el puerto ${PORT}`);
    });
}

startServer();
