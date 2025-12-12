// backend/src/controllers/salesController.js
const { pool } = require('../config/db');
const moment = require('moment');

// Registrar una nueva venta
exports.recordSale = async (req, res) => {
    const {
        cliente_nombre,
        cliente_documento,
        metodo_pago,
        valor_total_venta,
        detalle_ventas,
        impuestos
    } = req.body;

    const usuario_id = req.user.id;

    if (!metodo_pago || !valor_total_venta || !detalle_ventas || detalle_ventas.length === 0) {
        console.error("Faltan campos requeridos para registrar la venta (método de pago, valor total, detalle):", req.body);
        return res.status(400).json({ msg: 'Faltan campos requeridos para registrar la venta: método de pago, valor total y detalles de los productos.' });
    }

    if (impuestos !== null && impuestos !== undefined && isNaN(parseFloat(impuestos))) {
        console.error("El valor de impuestos no es un número válido:", impuestos);
        return res.status(400).json({ msg: 'El valor de los impuestos no es un número válido.' });
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const subtotal = Number((parseFloat(valor_total_venta) - parseFloat(impuestos || 0)).toFixed(2));

        const insertSQL = `INSERT INTO ventas (
            usuario_id,
            impuestos,
            cliente_nombre,
            cliente_documento,
            comprobante,
            valor_total_venta,
            subtotal,
            metodo_pago,
            estado
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        const insertValues = [
            usuario_id,
            parseFloat(impuestos),
            cliente_nombre,
            cliente_documento,
            `TEMP-${Date.now()}`,
            parseFloat(valor_total_venta),
            subtotal,
            metodo_pago,
            'activo'
        ];

        const [result] = await connection.query(insertSQL, insertValues);
        const ventaId = result.insertId;

        const comprobanteNumero = `V-${moment().format('YYYYMMDDHHmmss')}-${ventaId}`;
        await connection.query('UPDATE ventas SET comprobante = ? WHERE id = ?', [comprobanteNumero, ventaId]);

        const detalleVentaPromises = detalle_ventas.map(item => {
            if (!item.producto_id || !item.cantidad || !item.precio_unitario) {
                throw new Error('Faltan campos en el detalle de la venta.');
            }
            return connection.query(
                `INSERT INTO detalle_ventas (
                    venta_id, 
                    producto_id, 
                    cantidad, 
                    precio_unitario
                ) VALUES (?, ?, ?, ?)`,
                [ventaId, item.producto_id, item.cantidad, item.precio_unitario]
            );
        });

        await Promise.all(detalleVentaPromises);

        const updateStockPromises = detalle_ventas.map(item => {
            return connection.query(
                `UPDATE productos SET stock = stock - ? WHERE id = ?`,
                [item.cantidad, item.producto_id]
            );
        });

        await Promise.all(updateStockPromises);

        await connection.commit();

        res.status(201).json({ msg: 'Venta registrada exitosamente', ventaId, comprobante: comprobanteNumero });

    } catch (error) {
        await connection.rollback();
        console.error('Error al registrar la venta:', error.message, error.code, error.sqlMessage);
        res.status(500).send('Error del servidor al registrar la venta.');
    } finally {
        if (connection) connection.release();
    }
};

// Devolución de venta
exports.returnSale = async (req, res) => {
    const { comprobante } = req.body;

    if (!comprobante) {
        return res.status(400).json({ msg: 'Se requiere el número de comprobante para procesar la devolución.' });
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [sale] = await connection.query('SELECT * FROM ventas WHERE comprobante = ?', [comprobante]);

        if (sale.length === 0) {
            await connection.rollback();
            return res.status(404).json({ msg: 'No se encontró una venta con ese comprobante.' });
        }

        const saleData = sale[0];
        if (saleData.estado === 'devuelto') {
            await connection.rollback();
            return res.status(400).json({ msg: 'Esta venta ya ha sido devuelta.' });
        }

        const nombreTablaDetalles = 'detalle_ventas';
        const [detalle_ventas] = await connection.query(`SELECT * FROM ?? WHERE venta_id = ?`, [nombreTablaDetalles, saleData.id]);

        if (detalle_ventas.length === 0) {
            await connection.rollback();
            return res.status(404).json({ msg: 'No se encontraron productos para esta venta.' });
        }

        const returnPromises = detalle_ventas.map(item => {
            return connection.query(
                `UPDATE productos SET stock = stock + ? WHERE id = ?`,
                [item.cantidad, item.producto_id]
            );
        });

        await Promise.all(returnPromises);

        await connection.query(
            'UPDATE ventas SET estado = ? WHERE id = ?',
            ['devuelto', saleData.id]
        );

        await connection.commit();

        res.status(200).json({ msg: 'Devolución procesada exitosamente.' });

    } catch (error) {
        await connection.rollback();
        console.error('Error al procesar la devolución:', error.message, error.code, error.sqlMessage);
        res.status(500).send('Error del servidor al procesar la devolución.');
    } finally {
        if (connection) connection.release();
    }
};

// Reporte de ventas por método de pago
exports.getSalesReportByPaymentMethod = async (req, res) => {
    const { startDate, endDate, saleStatus } = req.query;

    if (!startDate || !endDate) {
        return res.status(400).json({ msg: 'Se requieren fechas de inicio y fin para el reporte por método de pago.' });
    }

    const formattedStartDate = moment(startDate).format('YYYY-MM-DD 00:00:00');
    const formattedEndDate = moment(endDate).format('YYYY-MM-DD 23:59:59');
    
    let whereClause = `fecha_venta BETWEEN ? AND ?`;
    const queryParams = [formattedStartDate, formattedEndDate];

    if (saleStatus && saleStatus !== 'todas') {
        whereClause += ` AND estado = ?`;
        queryParams.push(saleStatus);
    }

    try {
        const [salesByMethod] = await pool.query(
            `SELECT
                metodo_pago,
                COUNT(id) AS total_ventas,
                SUM(valor_total_venta) AS valor_total_vendido
            FROM ventas
            WHERE ${whereClause}
            GROUP BY metodo_pago
            ORDER BY valor_total_vendido DESC`,
            queryParams
        );
        res.json(salesByMethod);
    } catch (error) {
        console.error('Error al obtener reporte de ventas por metodo de pago:', error.message, error.code, error.sqlMessage);
        res.status(500).send('Error del servidor al obtener el reporte por método de pago.');
    }
};

// Reporte de ventas por comprador
exports.getSalesReportByBuyer = async (req, res) => {
    // Recibe el nuevo parámetro 'buyerName'
    const { startDate, endDate, limit = 10, saleStatus, buyerName } = req.query;

    if (!startDate || !endDate) {
        return res.status(400).json({ msg: 'Se requieren fechas de inicio y fin para el reporte por comprador.' });
    }

    const formattedStartDate = moment(startDate).format('YYYY-MM-DD 00:00:00');
    const formattedEndDate = moment(endDate).format('YYYY-MM-DD 23:59:59');

    // Construcción dinámica de la cláusula WHERE y los parámetros
    let whereClause = `fecha_venta BETWEEN ? AND ?`;
    const queryParams = [formattedStartDate, formattedEndDate];

    if (saleStatus && saleStatus !== 'todas') {
        whereClause += ` AND estado = ?`;
        queryParams.push(saleStatus);
    }
    
    // Agrega el filtro por nombre de comprador si se proporciona
    if (buyerName) {
        whereClause += ` AND cliente_nombre LIKE ?`;
        queryParams.push(`%${buyerName}%`);
    }

    try {
        const [salesByBuyer] = await pool.query(
            `SELECT
                cliente_documento,
                cliente_nombre,
                COUNT(id) AS total_compras,
                SUM(valor_total_venta) AS valor_total_gastado
            FROM ventas
            WHERE ${whereClause}
            GROUP BY cliente_documento, cliente_nombre
            ORDER BY valor_total_gastado DESC
            LIMIT ?`,
            [...queryParams, parseInt(limit)]
        );
        res.json(salesByBuyer);
    } catch (error) {
        console.error('Error al obtener reporte de ventas por comprador:', error.message, error.code, error.sqlMessage);
        res.status(500).send('Error del servidor al obtener el reporte por comprador.');
    }
};

// Obtener detalles de una venta por ID (o número de comprobante)
exports.getSaleById = async (req, res) => {
    const { id } = req.params;

    try {
        const [sales] = await pool.query(
            `SELECT 
                v.id, v.cliente_nombre, v.cliente_documento, v.metodo_pago, 
                v.valor_total_venta, v.impuestos, v.fecha_venta, v.comprobante, v.estado,
                u.nombre_usuario 
            FROM ventas v
            LEFT JOIN usuarios u ON v.usuario_id = u.id
            WHERE v.id = ? OR v.comprobante = ?`,
            [id, id]
        );

        if (sales.length === 0) {
            return res.status(404).json({ msg: 'Venta no encontrada.' });
        }

        const sale = sales[0];

        const [details] = await pool.query(
            `SELECT 
                dv.producto_id, dv.cantidad, dv.precio_unitario,
                p.referencia_numero, p.nombre AS producto_nombre, p.color_nombre, p.talla_numero
            FROM detalle_ventas dv 
            JOIN productos p ON dv.producto_id = p.id 
            WHERE dv.venta_id = ?`, 
            [sale.id]
        );

        sale.detalle_ventas = details;

        res.json(sale);
    } catch (error) {
        console.error('Error al obtener venta por ID o comprobante:', error.message, error.code, error.sqlMessage);
        res.status(500).send('Error del servidor al obtener la venta.');
    }
};

// Obtener resumen de ventas por rango de fechas
exports.getSalesSummaryByDateRange = async (req, res) => {
    const { startDate, endDate, saleStatus } = req.query;

    if (!startDate || !endDate) {
        return res.status(400).json({ msg: 'Se requieren fechas de inicio y fin para el resumen.' });
    }

    const formattedStartDate = moment(startDate).format('YYYY-MM-DD 00:00:00');
    const formattedEndDate = moment(endDate).format('YYYY-MM-DD 23:59:59');

    const connection = await pool.getConnection();

    try {
        // Construimos la cláusula WHERE y los parámetros de forma dinámica
        let whereClause = `v.fecha_venta BETWEEN ? AND ?`;
        const queryParams = [formattedStartDate, formattedEndDate];

        if (saleStatus && saleStatus !== 'todas') {
            whereClause += ` AND v.estado = ?`;
            queryParams.push(saleStatus);
        }
        
        // La consulta del RESUMEN ahora usa la misma lógica dinámica
        const [summary] = await connection.query(
            `SELECT
                COUNT(id) AS total_ventas,
                SUM(valor_total_venta) AS ingresos_totales,
                AVG(valor_total_venta) AS promedio_venta,
                SUM(impuestos) AS total_impuestos,
                MIN(fecha_venta) AS primera_venta,
                MAX(fecha_venta) AS ultima_venta
            FROM ventas v
            WHERE ${whereClause}`, // <-- ¡Cambiado aquí!
            queryParams
        );

        // Consulta para la lista de ventas detallada: AHORA SÍ usa la cláusula 'whereClause' dinámica
        const [salesList] = await connection.query(
            `SELECT
                v.id, v.comprobante, v.fecha_venta, v.valor_total_venta, v.metodo_pago,
                v.cliente_nombre, v.cliente_documento, u.nombre_usuario, v.usuario_id, v.estado
            FROM ventas v
            LEFT JOIN usuarios u ON v.usuario_id = u.id
            WHERE ${whereClause}
            ORDER BY v.fecha_venta DESC`,
            queryParams // Se usan los parámetros que ya incluyen el filtro de estado
        );

        res.json({
            summary: summary[0] || {},
            sales: salesList
        });

    } catch (error) {
        console.error('Error al obtener resumen de ventas por fecha:', error.message, error.code, error.sqlMessage);
        res.status(500).send('Error del servidor al obtener el resumen de ventas.');
    } finally {
        if (connection) connection.release();
    }
};

// Reporte de ventas por vendedor
exports.getSalesReportBySeller = async (req, res) => {
    const { startDate, endDate, saleStatus } = req.query;

    if (!startDate || !endDate) {
        return res.status(400).json({ msg: 'Se requieren fechas de inicio y fin para el reporte por vendedor.' });
    }

    const formattedStartDate = moment(startDate).format('YYYY-MM-DD 00:00:00');
    const formattedEndDate = moment(endDate).format('YYYY-MM-DD 23:59:59');
    
    let whereClause = `v.fecha_venta BETWEEN ? AND ?`;
    const queryParams = [formattedStartDate, formattedEndDate];

    if (saleStatus && saleStatus !== 'todas') {
        whereClause += ` AND v.estado = ?`;
        queryParams.push(saleStatus);
    }

    try {
        const [salesBySeller] = await pool.query(
            `SELECT
                u.id AS vendedor_id,
                u.nombre_usuario AS nombre_vendedor,
                COUNT(v.id) AS total_ventas,
                SUM(v.valor_total_venta) AS valor_total_vendido
            FROM ventas v
            JOIN usuarios u ON v.usuario_id = u.id
            WHERE ${whereClause}
            GROUP BY u.id, u.nombre_usuario
            ORDER BY valor_total_vendido DESC`,
            queryParams
        );
        res.json(salesBySeller);
    } catch (error) {
        console.error('Error al obtener reporte de ventas por vendedor:', error.message, error.code, error.sqlMessage);
        res.status(500).send('Error del servidor al obtener el reporte por vendedor.');
    }
};

// Reporte de productos más vendidos
exports.getTopSellingProducts = async (req, res) => {
    const { limit = 10, startDate, endDate, saleStatus } = req.query;

    let dateFilter = '';
    let queryParams = [];

    if (startDate && endDate) {
        const formattedStartDate = moment(startDate).format('YYYY-MM-DD 00:00:00');
        const formattedEndDate = moment(endDate).format('YYYY-MM-DD 23:59:59');
        dateFilter = 'WHERE v.fecha_venta BETWEEN ? AND ?';
        queryParams.push(formattedStartDate, formattedEndDate);
    }

    if (saleStatus && saleStatus !== 'todas') {
        if (dateFilter) {
            dateFilter += ` AND v.estado = ?`;
        } else {
            dateFilter = `WHERE v.estado = ?`;
        }
        queryParams.push(saleStatus);
    }
    
    try {
        const [topProducts] = await pool.query(
            `SELECT
                p.id AS producto_id,
                p.referencia_numero,
                p.nombre AS nombre_producto,
                p.color_nombre,
                p.talla_numero,
                SUM(dv.cantidad) AS cantidad_vendida,
                SUM(dv.cantidad * dv.precio_unitario) AS ingresos_generados
            FROM detalle_ventas dv
            JOIN productos p ON dv.producto_id = p.id
            JOIN ventas v ON dv.venta_id = v.id
            ${dateFilter}
            GROUP BY p.id, p.referencia_numero, p.nombre, p.color_nombre, p.talla_numero
            ORDER BY cantidad_vendida DESC
            LIMIT ?`,
            [...queryParams, parseInt(limit)]
        );
        res.json(topProducts);
    } catch (error) {
        console.error('Error al obtener productos mas vendidos:', error.message, error.code, error.sqlMessage);
        res.status(500).send('Error del servidor al obtener los productos más vendidos.');
    }
};