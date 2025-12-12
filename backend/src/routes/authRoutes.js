// backend/src/routes/authRoutes.js
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyToken } = require('../middleware/authMiddleware');

// Rutas de Autenticación
/**
 * @route POST /api/auth/register
 * @description Registrar un nuevo administrador (solo se deberia usar una vez inicialmente)
 * @access Public (inicialmente)
 */
router.post('/register', authController.registerUser);

/**
 * @route POST /api/auth/login
 * @description Iniciar sesion de usuario
 * @access Public
 */
router.post('/login', authController.loginUser);

/**
 * @route GET /api/auth/profile
 * @description Obtener perfil del usuario logueado
 * @access Private
 */
router.get('/profile', verifyToken, authController.getProfile);

// No deberia haber una ruta PUT /api/auth/:id para actualizar usuarios aqui.
// Esa funcionalidad se maneja a traves de /api/users para el administrador.

module.exports = router;
