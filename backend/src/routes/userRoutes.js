// backend/src/routes/userRoutes.js
const express = require('express');
const router = express.Router(); // <--- El router se inicializa aqui
const userController = require('../controllers/userController');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');

// Rutas para la gestion de usuarios (principalmente cajeros por parte del administrador)



/**
 * @route POST /api/users
 * @description Crear un nuevo usuario (cajero)
 * @access Private (Admin only)
 */
router.post('/', verifyToken, authorizeRoles('admin'), userController.createUser);

/**
 * @route GET /api/users
 * @description Obtener todos los usuarios (cajeros)
 * @access Private (Admin only)
 */
router.get('/', verifyToken, authorizeRoles('admin'), userController.getAllUsers);

/**
 * @route GET /api/users/:id
 * @description Obtener un usuario por ID
 * @access Private (Admin only)
 */
router.get('/:id', verifyToken, authorizeRoles('admin'), userController.getUserById);

/**
 * @route PUT /api/users/:id
 * @description Actualizar un usuario por ID
 * @access Private (Admin only)
 */
router.put('/:id', verifyToken, authorizeRoles('admin'), userController.updateUser);

/**
 * @route DELETE /api/users/:id
 * @description Eliminar un usuario por ID
 * @access Private (Admin only)
 */
router.delete('/:id', verifyToken, authorizeRoles('admin'), userController.deleteUser);


// Exportar el objeto router directamente, que es la forma estandar que app.use espera
module.exports = router; 
