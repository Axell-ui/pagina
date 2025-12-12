import React from 'react';
import Navbar from '../components/Navbar';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const CajeroDashboard = () => {
    const { user } = useAuth();

    return (
        <>
            <Navbar />
            <div className="container mt-5">
                <div className="text-center mb-5">
                    <h2 className="text-gray-900 font-weight-bold">¡Bienvenido {user?.user?.nombre_usuario}!</h2>
                    <p className="text-muted">Desde aquí puedes gestionar las operaciones de venta y consultar el inventario.</p>
                </div>

                <div className="row justify-content-center g-4">
                    <DashboardCard
                        to="/cajero/venta"
                        title="Realizar Venta"
                        icon="fas fa-cash-register"
                        description="Ingresa productos al carrito y genera facturas."
                    />
                    <DashboardCard
                        to="/admin/ingresar-mercancia"
                        title="Ingresar Mercancía"
                        icon="fas fa-box-open"
                        description="Registra nuevos productos o añade stock."
                    />
                    <DashboardCard
                        to="/cajero/inventario"
                        title="Ver Inventario"
                        icon="fas fa-warehouse"
                        description="Consulta el stock de productos disponibles."
                    />
                    <DashboardCard
                        to="/admin/facturas"
                        title="Ver Facturas"
                        icon="fas fa-file-invoice"
                        description="Consulta el historial de ventas y facturas."
                    />
                </div>
            </div>
        </>
    );
};

const DashboardCard = ({ to, title, description, icon }) => (
    <div className="col-md-4 col-lg-3 mb-4">
        <Link to={to} className="text-decoration-none">
            <div className="card shadow-sm h-100 border-left-primary py-2">
                <div className="card-body">
                    <div className="row no-gutters align-items-center">
                        <div className="col mr-2">
                            <div className="text-xs font-weight-bold text-primary text-uppercase mb-1">{title}</div>
                            <div className="h5 mb-0 font-weight-bold text-gray-800">{description}</div>
                        </div>
                        <div className="col-auto">
                            <i className={`${icon} fa-2x text-gray-300`}></i>
                        </div>
                    </div>
                </div>
            </div>
        </Link>
    </div>
);

export default CajeroDashboard;