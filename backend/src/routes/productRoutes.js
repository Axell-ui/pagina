// backend/src/routes/productRoutes.js
const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');

// Rutas para productos
// La ruta más específica (por serial/ID) debe ir antes de rutas generales si hay conflictos.

/**
 * @route GET /api/products/:idOrSerial
 * @description Obtener un producto por ID o número de serie
 * @access Private (Admin/Cajero)
 */
router.get('/:idOrSerial', verifyToken, authorizeRoles('admin', 'cajero'), productController.getProductByIdOrSerial);

/**
 * @route GET /api/products
 * @description Obtener todos los productos (con filtros opcionales)
 * @access Private (Admin/Cajero)
 */
router.get('/', verifyToken, authorizeRoles('admin', 'cajero'), productController.getAllProducts);

/**
 * @route POST /api/products
 * @description Crear un nuevo producto o añadir stock a uno existente
 * @access Private (Admin/Cajero)
 */
router.post('/', verifyToken, authorizeRoles('admin', 'cajero'), productController.createProduct);

/**
 * @route PUT /api/products/add-stock
 * @description Añadir stock a un producto existente (por serial o referencia)
 * @access Private (Admin/Cajero)
 */
router.put('/add-stock', verifyToken, authorizeRoles('admin', 'cajero'), productController.addStockToExistingProduct);

// Estas rutas están comentadas para evitar el error 'callback function undefined'.
// Actívalas solo cuando te asegures de que las funciones 'updateProduct' y 'deleteProduct'
// estén correctamente definidas y exportadas en productController.js.
// router.put('/:id', verifyToken, authorizeRoles('admin'), productController.updateProduct);
// /**
//  * @route PUT /api/products/:id
//  * @description Actualizar un producto por ID
//  * @access Private (Admin only)
//  */
// router.put('/:id', verifyToken, authorizeRoles('admin'), productController.updateProduct);

/**
 * @route DELETE /api/products/:id
 * @description Eliminar un producto por ID
 * @access Private (Admin only)
 */
router.delete('/:id', verifyToken, authorizeRoles('admin'), productController.deleteProduct);


// Exportar el objeto router directamente
module.exports = router;