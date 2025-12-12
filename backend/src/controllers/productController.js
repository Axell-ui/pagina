// backend/src/controllers/productController.js
const { pool } = require('../config/db');
const { v4: uuidv4 } = require('uuid'); // Para generar serial_number
const moment = require('moment'); // Para manejar fechas en n_vale si es necesario

// Función auxiliar para generar un número de serie de 6 dígitos
function generateSerialNumber() {
    // Genera un número aleatorio entre 100000 y 999999
    return Math.floor(100000 + Math.random() * 900000).toString();
}

// Crear un nuevo producto o añadir stock a uno existente
exports.createProduct = async (req, res) => {
    const {
        referencia_numero,
        nombre,        // Opcional
        color_nombre,
        genero,
        talla_numero,  // Obligatorio
        precio_venta,
        cantidad_a_ingresar, // Este es el stock inicial si es nuevo, o la cantidad a sumar si existe
        n_vale,
        fecha_corte,
        observaciones
    } = req.body;

    const usuario_id = req.user.id; // Asumimos que el ID del usuario logueado esta en req.user.id

    // Validar campos requeridos para identificar/crear el producto
    if (!referencia_numero || !color_nombre || !genero || !talla_numero || !cantidad_a_ingresar || !precio_venta) {
        console.error("Faltan campos requeridos para el producto (referencia_numero, color_nombre, genero, talla_numero, cantidad_a_ingresar, precio_venta):", req.body);
        return res.status(400).json({ msg: 'Faltan campos requeridos para el producto (referencia, color, genero, talla, cantidad a ingresar, valor venta).' });
    }
    if (isNaN(parseInt(referencia_numero))) {
        return res.status(400).json({ msg: 'Referencia debe ser un numero.' });
    }
    if (isNaN(parseInt(talla_numero))) {
        return res.status(400).json({ msg: 'Talla debe ser un numero.' });
    }
    if (isNaN(parseFloat(precio_venta))) {
        return res.status(400).json({ msg: 'Precio de venta debe ser un numero valido.' });
    }
    if (isNaN(parseInt(cantidad_a_ingresar)) || parseInt(cantidad_a_ingresar) <= 0) {
        return res.status(400).json({ msg: 'Cantidad a ingresar debe ser un numero positivo.' });
    }

    let connection;
    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        // 1. Verificar si el producto ya existe por sus atributos clave
        const [existingProducts] = await connection.query(
            `SELECT id, stock, serial_number, url_qr
             FROM productos
             WHERE referencia_numero = ? AND color_nombre = ? AND genero = ? AND talla_numero = ?`,
            [parseInt(referencia_numero), color_nombre, genero, parseInt(talla_numero)]
        );

        let productId;
        let serialNumber;
        let urlQrData; // Esto sera el JSON string para el QR

        if (existingProducts.length > 0) {
            // Producto existente: Actualizar stock y registrar entrada
            const existingProduct = existingProducts[0];
            productId = existingProduct.id;
            serialNumber = existingProduct.serial_number;
            urlQrData = existingProduct.url_qr; // Mantener el QR existente

            const newStock = existingProduct.stock + parseInt(cantidad_a_ingresar);
            await connection.query('UPDATE productos SET stock = ? WHERE id = ?', [newStock, productId]);

            res.status(200).json({
                msg: `Stock actualizado para el producto existente. Nuevo stock: ${newStock}`,
                product: { ...existingProduct, stock: newStock },
                isNewProduct: false
            });

        } else {
            // Producto NUEVO: Insertar en la tabla de productos
            serialNumber = generateSerialNumber(); // Generar un serial unico

            // Contenido para el QR
            const productQrContent = {
                referencia_numero: parseInt(referencia_numero),
                color_nombre,
                genero,
                talla_numero: parseInt(talla_numero),
                serial_number: serialNumber
            };
            urlQrData = JSON.stringify(productQrContent); // Convertir a string JSON para el QR

            const [result] = await connection.query(
                `INSERT INTO productos (
                    referencia_numero, nombre, color_nombre, genero, talla_numero,
                    precio_venta, stock, serial_number, url_qr
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    parseInt(referencia_numero),
                    nombre || null, // Guardar nombre si existe, sino NULL
                    color_nombre,
                    genero,
                    parseInt(talla_numero),
                    parseFloat(precio_venta),
                    parseInt(cantidad_a_ingresar), // Stock inicial
                    serialNumber,
                    urlQrData
                ]
            );
            productId = result.insertId;

            res.status(201).json({
                msg: 'Producto nuevo creado y stock registrado.',
                product: { id: productId, serial_number: serialNumber, url_qr: urlQrData, stock: parseInt(cantidad_a_ingresar), referencia_numero: parseInt(referencia_numero), nombre: nombre || null, color_nombre, genero, talla_numero: parseInt(talla_numero), precio_venta: parseFloat(precio_venta) },
                isNewProduct: true
            });
        }

        // 2. Registrar el movimiento en ingresos_mercancia
        await connection.query(
            'INSERT INTO ingresos_mercancia (producto_id, cantidad, tipo, fecha, n_vale, fecha_corte, observaciones, usuario_id) VALUES (?, ?, ?, NOW(), ?, ?, ?, ?)',
            [
                productId,
                parseInt(cantidad_a_ingresar),
                'entrada', // Tipo de movimiento
                n_vale || null, // n_vale puede ser null
                fecha_corte || null, // fecha_corte puede ser null
                observaciones || null, // observaciones puede ser null
                usuario_id
            ]
        );

        await connection.commit();
        // La respuesta ya fue enviada anteriormente, aqui solo confirmamos la transaccion
        // console.log(`Transaccion de producto ${productId} y movimiento de ingreso completada.`);

    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error al crear/actualizar producto o registrar ingreso:', error.message, error.code, error.sqlMessage);
        res.status(500).send('Error del servidor al procesar el ingreso de mercancia.');
    } finally {
        if (connection) connection.release();
    }
};


// Obtener todos los productos (con filtros opcionales)
exports.getAllProducts = async (req, res) => {
    // Filtros de busqueda para la tabla (no por ID o Serial especifico)
    const { search, filterType } = req.query; // filterType: 'referencia', 'cantidad', 'talla', 'todos'

    let query = 'SELECT id, referencia_numero, nombre, color_nombre, genero, talla_numero, precio_venta, stock, serial_number, url_qr FROM productos';
    let queryParams = [];
    let whereClauses = [];

    if (search) {
        const searchTerm = `%${search}%`; // Para busquedas parciales
        if (filterType === 'referencia') { // Busca en referencia_numero o serial_number
            whereClauses.push('(referencia_numero LIKE ? OR serial_number LIKE ?)');
            queryParams.push(searchTerm, searchTerm);
        } else if (filterType === 'cantidad') { // Busca en stock (cantidad)
            whereClauses.push('stock LIKE ?');
            queryParams.push(searchTerm);
        } else if (filterType === 'talla') { // Busca en talla_numero
            whereClauses.push('talla_numero LIKE ?');
            queryParams.push(searchTerm);
        } else if (filterType === 'genero') { // Busca en genero (anadido para consistencia con frontend)
            whereClauses.push('genero LIKE ?');
            queryParams.push(searchTerm);
        } else if (filterType === 'todos') { // Busca en todos los campos relevantes
            whereClauses.push('(referencia_numero LIKE ? OR serial_number LIKE ? OR nombre LIKE ? OR color_nombre LIKE ? OR genero LIKE ? OR talla_numero LIKE ? OR stock LIKE ?)');
            queryParams.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
        }
    }

    if (whereClauses.length > 0) {
        query += ' WHERE ' + whereClauses.join(' AND ');
    }

    try {
        const [products] = await pool.query(query, queryParams);
        res.json(products);
    } catch (error) {
        console.error('Error al obtener productos:', error.message, error.code);
        res.status(500).send('Error del servidor al obtener productos.');
    }
};


// Obtener un producto por ID o numero de serie
exports.getProductByIdOrSerial = async (req, res) => {
    const { idOrSerial } = req.params;
    let query = 'SELECT id, referencia_numero, nombre, color_nombre, genero, talla_numero, precio_venta, stock, serial_number, url_qr FROM productos WHERE id = ? OR serial_number = ? OR referencia_numero = ?';

    try {
        const [products] = await pool.query(query, [idOrSerial, idOrSerial, idOrSerial]);

        if (products.length === 0) {
            return res.status(404).json({ msg: 'Producto no encontrado.' });
        }
        res.json(products[0]);
    } catch (error) {
        console.error('Error al obtener producto por ID o serial:', error.message, error.code);
        res.status(500).send('Error del servidor al obtener producto.');
    }
};

exports.addStockToExistingProduct = async (req, res) => {
    const { id, cantidad_a_ingresar } = req.body; // O de req.params si el ID va en la URL

    // Validaciones (similar a createProduct pero solo para ID y cantidad)
    if (!id || !cantidad_a_ingresar || isNaN(parseInt(cantidad_a_ingresar)) || parseInt(cantidad_a_ingresar) <= 0) {
        return res.status(400).json({ msg: 'ID de producto y cantidad a ingresar son requeridos y deben ser válidos.' });
    }

    let connection;
    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        // 1. Obtener el stock actual del producto
        const [products] = await connection.query(
            'SELECT id, stock, serial_number, referencia_numero, nombre, color_nombre, genero, talla_numero, precio_venta FROM productos WHERE id = ?',
            [id]
        );

        if (products.length === 0) {
            await connection.rollback();
            return res.status(404).json({ msg: 'Producto no encontrado.' });
        }

        const existingProduct = products[0];
        const newStock = existingProduct.stock + parseInt(cantidad_a_ingresar);

        // 2. Actualizar el stock
        await connection.query('UPDATE productos SET stock = ? WHERE id = ?', [newStock, id]);

        // 3. Registrar el movimiento en ingresos_mercancia
        const usuario_id = req.user.id; // Asumiendo que el ID del usuario logueado está en req.user.id
        await connection.query(
            'INSERT INTO ingresos_mercancia (producto_id, cantidad, tipo, fecha, usuario_id) VALUES (?, ?, ?, NOW(), ?)',
            [id, parseInt(cantidad_a_ingresar), 'entrada', usuario_id]
        );

        await connection.commit();
        res.status(200).json({
            msg: `Stock actualizado para el producto ${existingProduct.referencia_numero}. Nuevo stock: ${newStock}`,
            product: { ...existingProduct, stock: newStock }
        });

    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error al añadir stock al producto:', error.message, error.code, error.sqlMessage);
        res.status(500).send('Error del servidor al añadir stock.');
    } finally {
        if (connection) connection.release();
    }
};

// Eliminar un producto por ID
exports.deleteProduct = async (req, res) => {
    const { id } = req.params;

    if (!id || isNaN(parseInt(id))) {
        return res.status(400).json({ msg: 'ID de producto no válido.' });
    }

    let connection;
    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        // 1. Verificar si el producto existe
        const [products] = await connection.query('SELECT * FROM productos WHERE id = ?', [id]);
        if (products.length === 0) {
            await connection.rollback();
            return res.status(404).json({ msg: 'Producto no encontrado.' });
        }

        // Opcional: Verificar si hay registros relacionados que impidan el borrado
        // Por ejemplo, si el producto está en alguna venta, no se debería poder borrar.
        // const [sales] = await connection.query('SELECT * FROM ventas_detalle WHERE producto_id = ?', [id]);
        // if (sales.length > 0) {
        //     await connection.rollback();
        //     return res.status(400).json({ msg: 'No se puede eliminar el producto porque tiene ventas asociadas.' });
        // }

        // 2. Eliminar registros de ingresos_mercancia asociados
        await connection.query('DELETE FROM ingresos_mercancia WHERE producto_id = ?', [id]);
        
        // 3. Eliminar el producto
        await connection.query('DELETE FROM productos WHERE id = ?', [id]);

        await connection.commit();
        res.status(200).json({ msg: 'Producto eliminado exitosamente.' });

    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error al eliminar producto:', error.message);
        res.status(500).send('Error del servidor al eliminar el producto.');
    } finally {
        if (connection) connection.release();
    }
};