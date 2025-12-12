// src/components/AdminLayout.js
import React from 'react';
import { useNavigate } from 'react-router-dom'; 
import { useAuth } from '../context/AuthContext';

const AdminLayout = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
    
  const handleLogout = () => {
    logout();
    navigate('/login');
    };
    
  return (
    <div className="wrapper">
      {/* Navbar */}
      <nav className="main-header navbar navbar-expand navbar-white navbar-light">
        <ul className="navbar-nav">
          
          <li className="nav-item d-none d-sm-inline-block">
            {user && user.user.rol === 'admin' && (
              <a href="/admin/dashboard" className="nav-link">Inicio</a>
            )}
            {user && user.user.rol === 'cajero' && (
              <a href="/cajero/dashboard" className="nav-link">Inicio</a>
            )}
          </li>
          <li className="nav-item d-none d-sm-inline-block">
            <a href="/admin/ingresar-mercancia" className="nav-link">IngresarMercancía</a>
          </li>
          <li className="nav-item d-none d-sm-inline-block">
            <a href="/admin/productos" className="nav-link">GestionarProductos</a>
          </li>
          <li className="nav-item d-none d-sm-inline-block">
            <a href="/cajero/venta" className="nav-link">RealizarVenta</a>
          </li>
          <li className="nav-item d-none d-sm-inline-block">
            <a href="/admin/facturas" className="nav-link">VerFactura</a>
          </li>
        </ul>
      </nav>

      {/* Sidebar */}
      <aside className="main-sidebar sidebar-dark-primary elevation-4">
        <a href="/" className="brand-link">
          <span className="brand-text font-weight-light">Sistema Calzado</span>
        </a>
        <div className="sidebar-1">
          <nav className="mt-2">
            <ul className="nav nav-pills nav-sidebar flex-column" data-widget="treeview" role="menu">
              <li className="nav-item">
                <a href="/cajero/venta" className="nav-link">
                  <i className="nav-icon fas fa-shopping-cart"></i>
                  <p>Realizar Venta</p>
                </a>
              </li>
              <li className="nav-item">
                <a href="/admin/ingresar-mercancia" className="nav-link">
                  <i className="nav-icon fas fa-file-invoice"></i>
                  <p>Ingreso de Mercancia</p>
                </a>
              </li>
              <li className="nav-item">
                <a href="/admin/productos" className="nav-link">
                  <i className="nav-icon fas fa-shopping-cart"></i>
                  <p>Inventario</p>
                </a>
              </li>
              <li className="nav-item">
                <a href="/admin/reportes" className="nav-link">
                  <i className="nav-icon fas fa-shopping-cart"></i>
                  <p>Reportes</p>
                </a>
              </li>
              <li className="nav-item">
                <a href="/admin/users" className="nav-link">
                  <i className="nav-icon fas fa-shopping-cart"></i>
                  <p>Gestion de Usuario</p>
                </a>
              </li>
              <li className="nav-item">
                <a href="/admin/facturas" className="nav-link">
                  <i className="nav-icon fas fa-shopping-cart"></i>
                  <p>Facturas</p>
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </aside>


<a className="nav-link" data-widget="pushmenu" href="#" role="button">
              <i className="fas fa-bars"></i>
            </a>

    

      {/* Contenido */}
      <div className="content-wrapper p-3">
        {children}
      </div>

      {/* Footer */}
      <footer className="main-footer text-center">
        <strong>© 2025 Sistema de Calzado.</strong> Todos los derechos reservados.
      </footer>
    </div>
  );
};

export default AdminLayout;
