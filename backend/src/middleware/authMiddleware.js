// backend/src/middleware/authMiddleware.js

// Importa la librería jsonwebtoken para manejar los tokens JWT
const jwt = require('jsonwebtoken');

/**
 * Middleware para verificar la validez del token JWT.
 * Extrae el token del encabezado 'x-auth-token' o 'Authorization'.
 * Si el token es válido, decodifica la información del usuario y la adjunta a 'req.user'.
 * Si no hay token o es inválido, devuelve un error 401 (No autorizado).
 */
const verifyToken = (req, res, next) => {
    // Intenta obtener el token del encabezado 'x-auth-token'
    let token = req.header('x-auth-token');

    // Si no se encuentra en 'x-auth-token', intenta obtenerlo del encabezado 'Authorization'
    // que a menudo viene como 'Bearer TOKEN_AQUI'
    if (!token && req.header('Authorization')) {
        const authHeader = req.header('Authorization');
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.split(' ')[1]; // Extrae el token después de 'Bearer '
        }
    }

    // Si no se encontró ningún token, devuelve un error de no autorizado
    if (!token) {
        return res.status(401).json({ msg: 'No hay token, autorización denegada' });
    }

    try {
        // Verifica el token usando la clave secreta del entorno
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        // Adjunta la información decodificada del usuario al objeto de solicitud (req)
        req.user = decoded.user;
        // Pasa el control al siguiente middleware o controlador
        next();
    } catch (error) {
        // Si el token no es válido (ej. expirado, mal firmado), devuelve un error 401
        res.status(401).json({ msg: 'Token no válido' });
    }
};

/**
 * Middleware para autorizar el acceso basado en roles de usuario.
 * Recibe una lista de roles permitidos (ej. 'admin', 'cajero').
 * Si el usuario autenticado (req.user) no tiene uno de los roles permitidos,
 * devuelve un error 403 (Prohibido).
 */
const authorizeRoles = (...roles) => {
    return (req, res, next) => {
        // Verifica si req.user existe (lo que significa que verifyToken ya se ejecutó)
        // y si el rol del usuario está incluido en la lista de roles permitidos
        if (!req.user || !roles.includes(req.user.rol)) {
            return res.status(403).json({ msg: 'Acceso denegado: No tienes permiso para realizar esta acción' });
        }
        // Si el usuario tiene el rol permitido, pasa el control
        next();
    };
};

// Exporta los middlewares para ser usados en las rutas
module.exports = { verifyToken, authorizeRoles};