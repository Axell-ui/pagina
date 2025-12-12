// frontend/src/pages/GestionarUsuarios.js

import React, { useState, useEffect, useCallback } from 'react';
import Navbar from '../components/Navbar';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const API_USERS_URL = 'http://localhost:5000/api/users';

const GestionarUsuarios = () => {
    const { user } = useAuth();
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');
    const [messageType, setMessageType] = useState(''); // 'success', 'error', 'warning'

    // Estados para el formulario de creación/actualización
    const initialFormState = {
        nombre_usuario: '',
        password: '',
        rol: 'cajero' // Por defecto, se crean cajeros
    };
    const [formData, setFormData] = useState(initialFormState);
    const [isEditing, setIsEditing] = useState(false); // Indica si estamos editando un usuario existente
    const [currentUserId, setCurrentUserId] = useState(null); // ID del usuario que se está editando
 
    const fetchUsers = useCallback(async () => {
        setLoading(true);
        setMessage('');
        setMessageType('');
        try {
            const token = user?.token;
            if (!token) {
                setMessage('Error: No autenticado. Por favor, inicie sesión.');
                setMessageType('error');
                setLoading(false);
                return;
            }
            const response = await axios.get(API_USERS_URL, {
                headers: { 'x-auth-token': token }
            });
            setUsers(response.data);
            setLoading(false);
        } catch (error) {
            console.error('Error al obtener usuarios:', error);
            setMessage(error.response?.data?.msg || 'Error al cargar usuarios.');
            setMessageType('error');
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        if (user) {
            fetchUsers();
        }
    }, [user, fetchUsers])

    
    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handleCreateOrUpdateUser = async (e) => {
        e.preventDefault();
        setMessage('');
        setMessageType('');
        setLoading(true);

        try {
            const token = user?.token;
            if (!token) {
                setMessage('Error: No autenticado. Por favor, inicie sesión.');
                setMessageType('error');
                setLoading(false);
                return;
            }

            if (isEditing) {
                await axios.put(`${API_USERS_URL}/${currentUserId}`, formData, {
                    headers: { 'x-auth-token': token }
                });
                setMessage('Usuario actualizado exitosamente.');
                setMessageType('success');
            } else {
                await axios.post(API_USERS_URL, formData, {
                    headers: { 'x-auth-token': token }
                });
                setMessage('Cajero creado exitosamente.');
                setMessageType('success');
            }
            clearForm();
            fetchUsers();
        } catch (error) {
            console.error('Error al guardar usuario:', error);
            setMessage(error.response?.data?.msg || 'Error al guardar usuario.');
            setMessageType('error');
        } finally {
            setLoading(false);
        }
    };

    const handleEditUser = (userToEdit) => {
        setFormData({
            nombre_usuario: userToEdit.nombre_usuario,
            password: '', // No precargar la contraseña por seguridad
            rol: userToEdit.rol
        });
        setIsEditing(true);
        setCurrentUserId(userToEdit.id);
        setMessage('');
        setMessageType('');
    };

    const handleDeleteUser = async (userIdToDelete) => {
        if (window.confirm('¿Está seguro de que desea eliminar este usuario? Esta acción es irreversible.')) {
            setMessage('');
            setMessageType('');
            setLoading(true);
            try {
                const token = user?.token;
                if (!token) {
                    setMessage('Error: No autenticado. Por favor, inicie sesión.');
                    setMessageType('error');
                    setLoading(false);
                    return;
                }
                await axios.delete(`${API_USERS_URL}/${userIdToDelete}`, {
                    headers: { 'x-auth-token': token }
                });
                setMessage('Usuario eliminado exitosamente.');
                setMessageType('success');
                fetchUsers(); // Recargar la lista
            } catch (error) {
                console.error('Error al eliminar usuario:', error);
                setMessage(error.response?.data?.msg || 'Error al eliminar usuario.');
                setMessageType('error');
            } finally {
                setLoading(false);
            }
        }
    };

    const clearForm = () => {
        setFormData(initialFormState);
        setIsEditing(false);
        setCurrentUserId(null);
        setMessage('');
        setMessageType('');
    };

    const getMessageStyle = () => {
        switch (messageType) {
            case 'success':
                return { color: 'green', fontWeight: 'bold', textAlign: 'center', backgroundColor: '#e6ffe6', padding: '10px', borderRadius: '5px' };
            case 'error':
                return { color: 'red', fontWeight: 'bold', textAlign: 'center', backgroundColor: '#ffe6e6', padding: '10px', borderRadius: '5px' };
            case 'warning':
                return { color: 'orange', fontWeight: 'bold', textAlign: 'center', backgroundColor: '#fffbe6', padding: '10px', borderRadius: '5px' };
            default:
                return {};
        }
    };

    return (
        <div>
            <Navbar />
            <div style={{ padding: '20px', maxWidth: '900px', margin: '20px auto', border: '1px solid #ddd', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                <h2>Gestionar Usuarios (Cajeros)</h2>
                {message && <p style={getMessageStyle()}>{message}</p>}
                {loading && <p style={{ textAlign: 'center', color: '#007bff' }}>Procesando...</p>}

                {/* Formulario Crear/Actualizar Cajero */}
                <div style={{ marginBottom: '30px', borderBottom: '1px solid #eee', paddingBottom: '20px' }}>
                    <h3>{isEditing ? 'Actualizar Cajero' : 'Crear Nuevo Cajero'}</h3>
                    <form onSubmit={handleCreateOrUpdateUser} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                        <div>
                            <label htmlFor="nombre_usuario">Username:</label>
                            <input type="text" id="nombre_usuario" name="nombre_usuario" value={formData.nombre_usuario} onChange={handleChange} required />
                        </div>
                        <div>
                            <label htmlFor="password">Contraseña {isEditing ? '(dejar en blanco para no cambiar)' : ''}:</label>
                            <input type="password" id="password" name="password" value={formData.password} onChange={handleChange} required={!isEditing} />
                        </div>
                        <div>
                            <label htmlFor="rol">Rol:</label>
                            <select id="rol" name="rol" value={formData.rol} onChange={handleChange} required style={{ width: '100%', padding: '8px', border: '1px solid #ccc', borderRadius: '4px', boxSizing: 'border-box' }}>
                                <option value="cajero">Cajero</option>
                                {/* El admin no se crea desde aquí, solo se gestionan cajeros */}
                            </select>
                        </div>
                        <div style={{ gridColumn: '1 / 3', display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                            <button type="submit" disabled={loading} style={{ padding: '10px 20px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', opacity: loading ? 0.7 : 1 }}>
                                {isEditing ? 'Actualizar Usuario' : 'Crear Cajero'}
                            </button>
                            {isEditing && (
                                <button type="button" onClick={clearForm} disabled={loading} style={{ padding: '10px 20px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', opacity: loading ? 0.7 : 1 }}>
                                    Cancelar Edición
                                </button>
                            )}
                        </div>
                    </form>
                </div>

                {/* Ver Cajeros Disponibles */}
                <h3>Cajeros Disponibles</h3>
                <div style={{ maxHeight: '400px', overflowY: 'auto', border: '1px solid #eee', borderRadius: '4px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead>
                            <tr style={{ backgroundColor: '#f2f2f2' }}>
                                <th style={tableHeaderStyle}>ID</th>
                                <th style={tableHeaderStyle}>Username</th>
                                <th style={tableHeaderStyle}>Rol</th>
                                <th style={tableHeaderStyle}>Fecha Creación</th>
                                <th style={tableHeaderStyle}>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.length > 0 ? (
                                users.map(userItem => (
                                    <tr key={userItem.id} style={{ borderBottom: '1px solid #eee' }}>
                                        <td style={tableCellStyle}>{userItem.id}</td>
                                        <td style={tableCellStyle}>{userItem.nombre_usuario}</td>
                                        <td style={tableCellStyle}>{userItem.rol}</td>
                                        <td style={tableCellStyle}>{new Date(userItem.fecha_creacion).toLocaleDateString()}</td>
                                        <td style={tableCellStyle}>
                                            <button
                                                onClick={() => handleEditUser(userItem)}
                                                disabled={userItem.rol === 'admin'} // No permitir editar al propio admin o a otros admins desde aquí
                                                style={{ padding: '5px 10px', backgroundColor: '#ffc107', color: 'white', border: 'none', borderRadius: '4px', cursor: userItem.rol === 'admin' ? 'not-allowed' : 'pointer', marginRight: '5px' }}
                                            >
                                                Editar
                                            </button>
                                            <button
                                                onClick={() => handleDeleteUser(userItem.id)}
                                                disabled={userItem.rol === 'admin' || userItem.id === user.user.id} // No permitir eliminar al propio admin
                                                style={{ padding: '5px 10px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: (userItem.rol === 'admin' || userItem.id === user.user.id) ? 'not-allowed' : 'pointer' }}
                                            >
                                                Eliminar
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="5" style={{ textAlign: 'center', padding: '10px' }}>No hay usuarios registrados.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            <style>{`
                input[type="text"],
                input[type="password"],
                select {
                    width: 100%;
                    padding: 8px;
                    border: 1px solid #ccc;
                    border-radius: 4px;
                    box-sizing: border-box;
                }
                label {
                    display: block;
                    margin-bottom: 5px;
                    font-weight: bold;
                }
            `}</style>
        </div>
    );
};

const tableHeaderStyle = {
    padding: '12px 8px',
    textAlign: 'left',
    borderBottom: '2px solid #ddd',
    backgroundColor: '#f8f8f8',
    whiteSpace: 'nowrap'
};

const tableCellStyle = {
    padding: '10px 8px',
    borderBottom: '1px solid #eee',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
};

export default GestionarUsuarios;
