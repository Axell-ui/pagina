// frontend/src/App.js

import React from 'react';
import { HashRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';

import LoginForm from './components/LoginForm';
import AdminDashboard from './pages/AdminDashboard';
import CajeroDashboard from './pages/CajeroDashboard';
import IngresoMercancia from './pages/IngresoMercancia';
import VentaCalzado from './pages/VentaCalzado';
import Reportes from './pages/Reportes';
import VerGestionarProductos from './pages/VerGestionarProductos';
import GestionarUsuarios from './pages/GestionarUsuarios';
import VerFacturas from './pages/VerFacturas'; 
import Stock from './pages/Stock'; 
import NotFound from './pages/NotFound';

import PrivateRoute from './components/PrivateRoute';
import { AuthProvider } from './context/AuthContext';

const App = () => {
    return (
        <Router>
            <AuthProvider>
                <Routes>
                    <Route path="/login" element={<LoginForm />} />

                    {/* Rutas protegidas para Administrador */}
                    <Route
                        path="/admin/dashboard"
                        element={
                            <PrivateRoute allowedRoles={['admin']}>
                                <AdminDashboard />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/admin/ingresar-mercancia"
                        element={
                            <PrivateRoute allowedRoles={['admin', 'cajero']}>
                                <IngresoMercancia />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/cajero/inventario"
                        element={
                            <PrivateRoute allowedRoles={['cajero', 'admin']}>
                                <VerGestionarProductos />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/admin/reportes"
                        element={
                            <PrivateRoute allowedRoles={['admin']}>
                                <Reportes />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/admin/users"
                        element={
                            <PrivateRoute allowedRoles={['admin']}>
                                <GestionarUsuarios />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/admin/facturas" // <-- Nueva ruta para ver facturas
                        element={
                            <PrivateRoute allowedRoles={['admin', 'cajero']}> 
                                <VerFacturas />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/admin/stock" // Nueva ruta para la gestión de stock
                        element={
                            <PrivateRoute allowedRoles={['admin', 'cajero']}>
                                <Stock />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/cajero/venta"
                        element={
                            <PrivateRoute allowedRoles={['cajero', 'admin']}>
                                <VentaCalzado />
                            </PrivateRoute>
                        }
                    />


                    {/* Rutas protegidas para Cajero */}
                    <Route
                        path="/cajero/dashboard"
                        element={
                            <PrivateRoute allowedRoles={['cajero']}>
                                <CajeroDashboard />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/admin/ingresar-mercancia"
                        element={
                            <PrivateRoute allowedRoles={['admin', 'cajero']}>
                                <IngresoMercancia />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/admin/productos"
                        element={
                            <PrivateRoute allowedRoles={['admin', 'cajero']}>
                                <VerGestionarProductos />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/admin/facturas" // <-- Nueva ruta para ver facturas
                        element={
                            <PrivateRoute allowedRoles={['admin', 'cajero']}> 
                                <VerFacturas />
                            </PrivateRoute>
                        }
                    />

                    {/* Ruta de inicio: Redirige a /login */}
                    <Route path="/" element={<Navigate to="/login" replace />} />

                    {/* Ruta para acceso denegado */}
                    <Route path="/unauthorized" element={
                        <div style={{ padding: '50px', textAlign: 'center', fontSize: '1.5em', color: 'red' }}>
                            <h2>Acceso Denegado</h2>
                            <p>No tienes los permisos necesarios para ver esta página.</p>
                            <Link to="/login" style={{ color: '#007bff', textDecoration: 'none', marginTop: '20px', display: 'inline-block' }}>Volver al inicio de sesión</Link>
                        </div>
                    } />

                    {/* Ruta 404 - Not Found */}
                    <Route path="*" element={<NotFound />} />
                </Routes>
            </AuthProvider>
        </Router>
    );
};

export default App;
