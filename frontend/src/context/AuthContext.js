// frontend/src/context/AuthContext.js

import React, { createContext, useState, useEffect, useContext } from 'react';
import authService from '../services/authService'; // Importa el servicio de autenticación

// Crea el contexto de autenticación
const AuthContext = createContext();

// Proveedor de autenticación que gestiona el estado del usuario y el token
export const AuthProvider = ({ children }) => {
    // El estado 'user' ahora almacenará el objeto completo que incluye { token, user: { id, nombre_usuario, rol } }
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true); // Estado para indicar si la autenticación está cargando

    // Efecto que se ejecuta una vez al montar el componente para cargar el usuario desde localStorage
    useEffect(() => {
        const storedAuthData = authService.getCurrentUser(); // Obtiene el objeto completo { token, user }
        if (storedAuthData) {
            // CORRECCIÓN: Almacenar el objeto completo (que incluye el token) en el estado 'user'
            setUser(storedAuthData);
        }
        setLoading(false); // Marca la carga como completa
    }, []); // El array vacío asegura que se ejecute solo una vez al montar

    // Función de login que actualiza el estado del usuario
    const login = async (nombre_usuario, password) => {
        const response = await authService.login(nombre_usuario, password); // Realiza el login
        // CORRECCIÓN: Almacenar el objeto completo de la respuesta (que incluye el token) en el estado 'user'
        setUser(response);
        return response; // Devuelve la respuesta completa
    };

    // Función de logout que limpia el estado del usuario y el localStorage
    const logout = () => {
        authService.logout(); // Llama al servicio para limpiar localStorage
        setUser(null); // Limpia el estado del usuario
    };

    // El valor proporcionado por el contexto.
    // 'user' ahora contendrá { token, user: { id, nombre_usuario, rol } }
    // 'login', 'logout' y 'loading' son las funciones y estados para la gestión de la autenticación.
    return (
        <AuthContext.Provider value={{ user, login, logout, loading }}>
            {children}
        </AuthContext.Provider>
    );
};

// Hook personalizado para consumir el contexto de autenticación fácilmente
export const useAuth = () => {
    return useContext(AuthContext);
};
