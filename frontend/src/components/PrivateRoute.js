// frontend/src/components/PrivateRoute.js

import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext'; // Importa el hook para usar el contexto de autenticación

/**
 * Componente PrivateRoute para proteger rutas basadas en la autenticación y el rol del usuario.
 * @param {object} props - Propiedades del componente.
 * @param {React.ReactNode} props.children - Los componentes hijos que se renderizarán si el acceso es permitido.
 * @param {string[]} props.allowedRoles - Un array de roles permitidos para acceder a esta ruta (ej. ['admin', 'cajero']).
 */
const PrivateRoute = ({ children, allowedRoles }) => {
    // Obtiene el objeto de usuario y el estado de carga del contexto de autenticación.
    // 'user' ahora es el objeto completo { token, user: { id, nombre_usuario, rol } }
    const { user, loading } = useAuth();

    // Muestra un mensaje de carga mientras se verifica el estado de autenticación.
    if (loading) {
        return <div>Cargando...</div>; // Puedes reemplazar esto con un spinner o un componente de carga más elaborado
    }

    // Si no hay un usuario autenticado, redirige a la página de inicio de sesión.
    if (!user) {
        return <Navigate to="/login" replace />;
    }

    // Verifica si el usuario autenticado tiene el rol permitido.
    // CORRECCIÓN: Accedemos al rol a través de user.user.rol
    if (allowedRoles && !allowedRoles.includes(user.user.rol)) {
        // Si el usuario está autenticado pero no tiene el rol permitido, redirige a una página de acceso denegado.
        return <Navigate to="/unauthorized" replace />;
    }

    // Si el usuario está autenticado y tiene el rol permitido, renderiza los componentes hijos.
    return children;
};

export default PrivateRoute;
