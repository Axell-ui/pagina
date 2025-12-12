// backend/src/config/db.js
const path = require('path');

function loadMysql2(env) {
    try {
        if (env === 'development') {
            console.log('DB.js: Cargando mysql2 en modo desarrollo...');
            return require('mysql2/promise');
        } else {
            // En producción, mysql2 estará en app.asar.unpacked/node_modules
            const mysqlProdPath = path.join(
                __dirname, 
                '../../../node_modules/mysql2/promise.js'
            );
            console.log('DB.js: Cargando mysql2 en modo producción desde:', mysqlProdPath);
            return require(mysqlProdPath);
        }
    } catch (error) {
        console.error('DB.js: Error cargando mysql2/promise:', error);
        throw error;
    }
}

const mysql = loadMysql2(process.env.NODE_ENV || 'production');

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
});

async function testDbConnection() {
    try {
        const connection = await pool.getConnection();
        console.log('DB.js: Conexión a la base de datos MySQL exitosa!');
        connection.release();
    } catch (error) {
        console.error('DB.js: Error al conectar a la base de datos:', error.message);
        throw error;
    }
}

module.exports = {
    pool,
    testDbConnection,
};
