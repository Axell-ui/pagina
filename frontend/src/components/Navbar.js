// frontend/src/components/Navbar.js
import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Navbar = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <nav className="navbar navbar-expand-lg navbar-dark bg-primary shadow">
            <div className="container-fluid">
                <div className="collapse navbar-collapse" id="navbarNav">
                    <ul className="navbar-nav me-auto mb-2 mb-lg-0">
                        {user && user.user.rol === 'admin' && (
                            <>
                                <li className="nav-item">
                                    <Link className="nav-link" to="/admin/dashboard">Admin Dashboard</Link>
                                </li>
                                <li className="nav-item">
                                    <Link className="nav-link" to="/admin/ingresar-mercancia">Ingresar Mercancía</Link>
                                </li>
                                <li className="nav-item">
                                    <Link className="nav-link" to="/admin/productos">Gestionar Productos</Link>
                                </li>
                                <li className="nav-item">
                                    <Link className="nav-link" to="/admin/stock">Stock</Link>
                                </li>
                                <li className="nav-item">
                                    <Link className="nav-link" to="/cajero/venta">Realizar Venta</Link>
                                </li>
                                <li className="nav-item">
                                    <Link className="nav-link" to="/admin/reportes">Reportes</Link>
                                </li>
                                <li className="nav-item">
                                    <Link className="nav-link" to="/admin/facturas">Ver Facturas</Link>
                                </li>
                                <li className="nav-item">
                                    <Link className="nav-link" to="/admin/users">Gestionar Usuarios</Link>
                                </li>
                            </>
                        )}
                        {user && user.user.rol === 'cajero' && (
                            <>
                                <li className="nav-item">
                                    <Link className="nav-link" to="/cajero/dashboard">Cajero Dashboard</Link>
                                </li>
                                <li className="nav-item">
                                    <Link className="nav-link" to="/admin/ingresar-mercancia">Ingresar Mercancía</Link>
                                </li>
                                <li className="nav-item">
                                    <Link className="nav-link" to="/cajero/venta">Realizar Venta</Link>
                                </li>
                                <li className="nav-item">
                                    <Link className="nav-link" to="/cajero/inventario">Ver Inventario</Link>
                                </li>
                                <li className="nav-item">
                                    <Link className="nav-link" to="/admin/stock">Stock</Link>
                                </li>
                                <li className="nav-item">
                                    <Link className="nav-link" to="/admin/facturas">Ver Facturas</Link>
                                </li>
                            </>
                        )}
                    </ul>
                </div>
            </div>
            {user ? (
                <div className="d-flex align-items-center me-3">
                    <span className="text-white me-3">Hola, {user.user.nombre_usuario} ({user.user.rol})</span>
                    <button onClick={handleLogout} className="btn btn-outline-light">
                        Cerrar Sesión
                    </button>
                </div>
            ) : (
                <Link to="/login" className="btn btn-outline-light me-3">Iniciar Sesión</Link>
            )}
        </nav>
    );
};

export default Navbar;