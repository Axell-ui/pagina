// backend/src/routes/salesRoutes.js
const express = require('express');
const router = express.Router();
const salesController = require('../controllers/salesController');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');

console.log('salesController en salesRoutes:', salesController); // <-- AÑADE ESTA LÍNEA
console.log('getSalesSummaryByDateRange:', salesController.getSalesSummaryByDateRange); // <-- Y ESTA LÍNEA

// Rutas para reportes (rutas estáticas o con query params deben ir primero)



/**
 * @route GET /api/sales/summary-by-date
 * @description Obtener resumen de ventas por rango de fechas (Balance Financiero)
 * @access Private (Admin only)
 */
router.get('/summary-by-date', verifyToken, authorizeRoles('admin', 'cajero'), salesController.getSalesSummaryByDateRange);

/**
 * @route GET /api/sales/report/by-seller
 * @description Reporte de ventas por vendedor
 * @access Private (Admin only)
 */
router.get('/report/by-seller', verifyToken, authorizeRoles('admin'), salesController.getSalesReportBySeller);

/**
 * @route GET /api/sales/report/top-selling-products
 * @description Reporte de productos mas vendidos
 * @access Private (Admin only)
 */
router.get('/report/top-selling-products', verifyToken, authorizeRoles('admin'), salesController.getTopSellingProducts);

/**
 * @route GET /api/sales/report/by-payment-method
 * @description Reporte de ventas por metodo de pago
 * @access Private (Admin only)
 */
router.get('/report/by-payment-method', verifyToken, authorizeRoles('admin'), salesController.getSalesReportByPaymentMethod);

/**
 * @route GET /api/sales/report/by-buyer
 * @description Reporte de ventas por comprador
 * @access Private (Admin only)
 */
router.get('/report/by-buyer', verifyToken, authorizeRoles('admin'), salesController.getSalesReportByBuyer);


// Rutas para gestion de ventas (rutas dinamicas van despues de las estaticas)

/**
 * @route POST /api/sales
 * @description Registrar una nueva venta
 * @access Private (Admin/Cajero)
 */
router.post('/', verifyToken, authorizeRoles('admin', 'cajero'), salesController.recordSale);

/**
 * @route POST /api/sales/return
 * @description Procesar la devolución de una venta
 * @access Private (Admin/Cajero)
 */
router.post('/return', verifyToken, authorizeRoles('admin', 'cajero'), salesController.returnSale);

/**
 * @route GET /api/sales/:id
 * @description Obtener detalles de una venta por ID
 * @access Private (Admin/Cajero)
 */
router.get('/:id', verifyToken, authorizeRoles('admin', 'cajero'), salesController.getSaleById);


// Exportar el objeto router directamente
module.exports = router;

// ...
router.post('/', verifyToken, salesController.recordSale);
router.post('/return', verifyToken, salesController.returnSale); // <-- Añadir esta línea
// ...
