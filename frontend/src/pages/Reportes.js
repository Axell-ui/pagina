// frontend/src/pages/Reportes.js
import React, { useState, useEffect, useCallback, useRef } from 'react';
import Navbar from '../components/Navbar';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import moment from 'moment';

// Importar componentes de Recharts
import {
    BarChart, Bar, PieChart, Pie, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell
} from 'recharts';

const API_SALES_URL = 'http://localhost:5000/api/sales';
const IMPUESTO_IVA_PERCENTAGE = 0.19; // Definición de la constante IVA para el frontend

// Helper para formatear números a moneda (MOVIDO FUERA DEL COMPONENTE)
const formatCurrency = (amount) => {
    if (isNaN(parseFloat(amount))) return 'N/A';
    return parseFloat(amount).toFixed(2);
};

// Estilos para tablas (DEFINIDOS FUERA DEL COMPONENTE)
const tableStyle = {
    width: '100%',
    borderCollapse: 'collapse',
    marginBottom: '20px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
    backgroundColor: '#fff'
};
const tableHeaderStyle = {
    padding: '12px 15px',
    textAlign: 'left',
    borderBottom: '2px solid #ddd',
    backgroundColor: '#f8f9fa',
    fontWeight: 'bold',
    color: '#333'
};
const tableCellStyle = {
    padding: '10px 15px',
    textAlign: 'left',
    borderBottom: '1px solid #eee'
};
const tableHeaderStyleModal = {
    padding: '8px',
    textAlign: 'left',
    borderBottom: '1px solid #ddd',
    backgroundColor: '#f2f2f2',
    fontWeight: 'bold'
};
const tableCellStyleModal = {
    padding: '6px',
    textAlign: 'left',
    borderBottom: '1px solid #eee',
    fontSize: '0.9em'
};

// Estilos para el modal (DEFINIDOS FUERA DEL COMPONENTE)
const modalOverlayStyle = {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
    overflowY: 'auto'
};
const modalContentStyle = {
    backgroundColor: 'white',
    padding: '20px',
    borderRadius: '10px',
    boxShadow: '0 4px 15px rgba(0, 0, 0, 0.3)',
    textAlign: 'left',
    position: 'relative',
    maxWidth: '550px',
    width: '95%',
    maxHeight: '95%',
    overflowY: 'auto',
    boxSizing: 'border-box'
};


const Reportes = () => {
    const { user } = useAuth();

    const [reportType, setReportType] = useState('ventas-por-fecha'); // Default report
    const [startDate, setStartDate] = useState(moment().startOf('month').format('YYYY-MM-DD'));
    const [endDate, setEndDate] = useState(moment().endOf('day').format('YYYY-MM-DD'));
    const [limit, setLimit] = useState(5); // For top selling products
    const [buyerName, setBuyerName] = useState(''); // For sales by buyer
    
    // ESTADO CLAVE AÑADIDO: Para filtrar por el estado de la venta
    const [saleStatusFilter, setSaleStatusFilter] = useState('todas'); // 'todas', 'activo', 'devuelto'

    const [reportData, setReportData] = useState(null); // Stores fetched report data (specific to current reportType)
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState('');
    const [messageType, setMessageType] = useState(''); // 'success', 'error', 'info'

    // Ref para el contenido de la factura individual para imprimir
    const invoicePrintRef = useRef(null);
    const [showInvoiceModal, setShowInvoiceModal] = useState(false);
    const [selectedInvoiceDetails, setSelectedInvoiceDetails] = useState(null);

    // ESTADO CLAVE: Almacena TODAS las ventas individuales para el rango de fechas actual
    const [allSalesForDateRange, setAllSalesForDateRange] = useState([]);

    // NUEVOS ESTADOS para los modales de detalle
    const [dailySalesForModal, setDailySalesForModal] = useState(null);
    const [showDailySalesModal, setShowDailySalesModal] = useState(false);
    const [selectedDailyDate, setSelectedDailyDate] = useState('');

    const [buyerSalesForModal, setBuyerSalesForModal] = useState(null);
    const [showBuyerSalesModal, setShowBuyerSalesModal] = useState(false);
    const [selectedBuyerInfo, setSelectedBuyerInfo] = useState({ name: '', document: '' });

    const [paymentMethodSalesForModal, setPaymentMethodSalesForModal] = useState(null);
    const [showPaymentMethodSalesModal, setShowPaymentMethodSalesModal] = useState(false);
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('');

    const [sellerSalesForModal, setSellerSalesForModal] = useState(null);
    const [showSellerSalesModal, setShowSellerSalesModal] = useState(false);
    const [selectedSellerInfo, setSelectedSellerInfo] = useState({ id: null, name: '' });


    // useEffect para SIEMPRE obtener la lista completa de ventas para el rango de fechas
    useEffect(() => {
        const fetchAllSalesForRange = async () => {
            if (!user || !startDate || !endDate) {
                setAllSalesForDateRange([]);
                return;
            }
            const token = user?.token;
            try {
                const response = await axios.get(`${API_SALES_URL}/summary-by-date?startDate=${startDate}&endDate=${endDate}`, {
                    headers: { 'x-auth-token': token }
                });
                if (response.data && Array.isArray(response.data.sales)) {
                    // *** CAMBIO: Filtrar los datos según el saleStatusFilter ***
                    const filteredSales = response.data.sales.filter(sale => {
                        if (saleStatusFilter === 'todas') return true;
                        return sale.estado === saleStatusFilter;
                    });
                    setAllSalesForDateRange(filteredSales);
                } else {
                    setAllSalesForDateRange([]);
                }
            } catch (error) {
                console.error('Error al obtener todas las ventas para el rango de fechas:', error);
                setAllSalesForDateRange([]);
            }
        };
        fetchAllSalesForRange();
    }, [user, startDate, endDate, saleStatusFilter]); // ¡Añadido saleStatusFilter a las dependencias!


    // Función principal para generar reportes (para el 'reportData' principal)
    const handleGenerateReport = useCallback(async () => {
        setLoading(true);
        setMessage('');
        setMessageType('');
        setReportData(null); 
        setShowDailySalesModal(false); 
        setDailySalesForModal(null);
        setShowBuyerSalesModal(false); 
        setBuyerSalesForModal(null); 
        setShowPaymentMethodSalesModal(false); 
        setPaymentMethodSalesForModal(null); 
        setShowSellerSalesModal(false);
        setSellerSalesForModal(null);


        if (!user) {
            setMessage('Error: No autenticado. Por favor, inicie sesión.');
            setMessageType('error');
            setLoading(false);
            return;
        }

        const token = user?.token;

        try {
            let response;
            let url = '';
            let params = {};

            // *** CAMBIO: Usar un único punto de URL base para la mayoría de los reportes
            const baseUrl = `${API_SALES_URL}/report`;

            switch (reportType) {
                case 'ventas-por-fecha':
                    if (!startDate || !endDate) {
                        setMessage('Fechas de inicio y fin son requeridas para este reporte.');
                        setMessageType('error');
                        setLoading(false);
                        return;
                    }
                    url = `${API_SALES_URL}/summary-by-date`;
                    params = { startDate, endDate, saleStatus: saleStatusFilter }; // Añadido saleStatus
                    break;
                case 'ventas-por-vendedor':
                    url = `${baseUrl}/by-seller`;
                    params = { startDate, endDate, saleStatus: saleStatusFilter }; // Añadido saleStatus
                    break;
                case 'productos-mas-vendidos':
                    url = `${baseUrl}/top-selling-products`;
                    params = { limit, startDate, endDate, saleStatus: saleStatusFilter }; // Añadido saleStatus
                    break;
                case 'ventas-por-metodo-pago':
                    if (!startDate || !endDate) {
                         setMessage('Fechas de inicio y fin son requeridas para este reporte.');
                         setMessageType('error');
                         setLoading(false);
                         return;
                    }
                    url = `${baseUrl}/by-payment-method`;
                    params = { startDate, endDate, saleStatus: saleStatusFilter }; // Añadido saleStatus
                    break;
                case 'ventas-por-comprador':
                    if (!startDate || !endDate) {
                        setMessage('Fechas de inicio y fin son requeridas para este reporte.');
                        setMessageType('error');
                        setLoading(false);
                        return;
                    }
                    url = `${baseUrl}/by-buyer`;
                    params = { startDate, endDate, buyerName, saleStatus: saleStatusFilter }; // Añadido saleStatus
                    break;
                default:
                    setMessage('Seleccione un tipo de reporte válido.');
                    setMessageType('info');
                    setLoading(false);
                    return;
            }

            response = await axios.get(url, {
                headers: { 'x-auth-token': token },
                params: params
            });

            console.log('Datos recibidos del reporte:', response.data);
            setReportData(response.data);
            setMessage('Reporte generado exitosamente.');
            setMessageType('success');

        } catch (error) {
            console.error('Error al generar reporte:', error);
            setMessage(error.response?.data?.msg || 'Error al generar el reporte.');
            setMessageType('error');
        } finally {
            setLoading(false);
        }
    }, [user, reportType, startDate, endDate, limit, buyerName, saleStatusFilter]); // ¡Añadido saleStatusFilter a las dependencias!

    // Fetch initial report on component mount or user change
    useEffect(() => {
        if (user) {
            handleGenerateReport();
        }
    }, [user, reportType, startDate, endDate, limit, buyerName, saleStatusFilter, handleGenerateReport]); // Re-fetch on filter changes

    // ... (el resto de las funciones `handleViewInvoiceDetails`, `handlePrintInvoiceModal`, `closeInvoiceModal`, `handleBarClick`, etc. no cambian, pero se muestran abajo para completar el archivo)

    // Función para obtener y mostrar detalles de una factura individual
    const handleViewInvoiceDetails = useCallback(async (invoiceId) => {
        setLoading(true);
        setMessage('');
        setMessageType('');
        setSelectedInvoiceDetails(null);
        setShowDailySalesModal(false);
        setShowBuyerSalesModal(false);
        setShowPaymentMethodSalesModal(false);
        setShowSellerSalesModal(false);

        try {
            const token = user?.token;
            if (!token) {
                setMessage('Error: No autenticado. Por favor, inicie sesión.');
                setMessageType('error');
                setLoading(false);
                return;
            }

            // Llamar al endpoint getSaleById
            const response = await axios.get(`${API_SALES_URL}/${invoiceId}`, {
                headers: { 'x-auth-token': token }
            });
            const invoice = response.data;

            const impuestos = parseFloat(invoice.impuestos || 0);
            const valorTotalVenta = parseFloat(invoice.valor_total_venta || 0);

            const subtotalSinIva = valorTotalVenta - impuestos;

            const itemsConSubtotal = invoice.detalle_ventas && Array.isArray(invoice.detalle_ventas)
                ? invoice.detalle_ventas.map(item => ({
                    ...item,
                    cantidad: parseFloat(item.cantidad || 0),
                    precio_unitario: parseFloat(item.precio_unitario || 0),
                    subtotal_item: (parseFloat(item.cantidad || 0) * parseFloat(item.precio_unitario || 0))
                }))
                : [];

            const formattedInvoice = {
                ...invoice,
                fecha_venta: moment(invoice.fecha_venta).format('DD/MM/YYYY HH:mm:ss'),
                total_venta: formatCurrency(valorTotalVenta),
                impuestos: formatCurrency(impuestos),
                subtotal_sin_iva: formatCurrency(subtotalSinIva),
                vendedor_nombre: invoice.nombre_usuario || invoice.vendedor_nombre || 'N/A',
                metodo_pago_display: invoice.metodo_pago ? invoice.metodo_pago.replace(/_/g, ' ').toUpperCase() : 'N/A',
                items: itemsConSubtotal,
            };

            setSelectedInvoiceDetails(formattedInvoice);
            setShowInvoiceModal(true);
            setMessage('Detalles de factura cargados.');
            setMessageType('success');

        } catch (error) {
            console.error('Error al obtener detalles de factura:', error);
            setMessage(error.response?.data?.msg || 'Error al cargar detalles de la factura.');
            setMessageType('error');
        } finally {
            setLoading(false);
        }
    }, [user]);

    const handlePrintInvoiceModal = useCallback(() => {
        if (invoicePrintRef.current) {
            const printContent = invoicePrintRef.current.innerHTML;
            const printWindow = window.open('', '_blank');
            printWindow.document.write('<html><head><title>Factura de Venta</title>');
            printWindow.document.write('<style>');
            printWindow.document.write('body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }');
            printWindow.document.write('.invoice-container { max-width: 500px; margin: 0 auto; border: 1px solid #ccc; padding: 20px; }');
            printWindow.document.write('h2, h3 { text-align: center; }');
            printWindow.document.write('hr { border: 0; border-top: 1px solid #eee; margin: 10px 0; }');
            printWindow.document.write('table { width: 100%; border-collapse: collapse; margin-top: 10px; }');
            printWindow.document.write('th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }');
            printWindow.document.write('th { background-color: #f2f2f2; }');
            printWindow.document.write('.text-right { text-align: right; }');
            printWindow.document.write('.total-amount { color: #dc3545; font-size: 1.2em; font-weight: bold; }');
            printWindow.document.write('@media print { body { -webkit-print-color-adjust: exact; } .no-print { display: none; } }');
            printWindow.document.write('</style>');
            printWindow.document.write('</head><body>');
            printWindow.document.write('<div class="invoice-container">'); 
            printWindow.document.write(printContent);
            printWindow.document.write('</div>');
            printWindow.document.write('</body></html>');
            printWindow.document.close();
            printWindow.focus();
            printWindow.print();
            printWindow.close();
        }
    }, []);

    const closeInvoiceModal = useCallback(() => {
        setShowInvoiceModal(false);
        setSelectedInvoiceDetails(null);
    }, []);

    // NUEVA FUNCIÓN: Manejar clic en la barra del gráfico de ventas por fecha
    const handleBarClick = useCallback((data) => {
        if (!allSalesForDateRange || !Array.isArray(allSalesForDateRange)) {
            setMessage('No hay datos de ventas disponibles para filtrar.');
            setMessageType('info');
            return;
        }

        const clickedDateFormatted = data.name;
        const salesForClickedDate = allSalesForDateRange.filter(sale =>
            moment(sale.fecha_venta).format('DD/MM') === clickedDateFormatted
        );

        if (salesForClickedDate.length > 0) {
            setDailySalesForModal(salesForClickedDate);
            setSelectedDailyDate(clickedDateFormatted);
            setShowDailySalesModal(true);
        } else {
            setMessage(`No se encontraron ventas detalladas para el ${clickedDateFormatted}.`);
            setMessageType('info');
        }
    }, [allSalesForDateRange]);

    const closeDailySalesModal = useCallback(() => {
        setShowDailySalesModal(false);
        setDailySalesForModal(null);
        setSelectedDailyDate('');
    }, []);

    const handleViewBuyerSales = useCallback((buyerDocument, buyerName) => {
        if (!allSalesForDateRange || !Array.isArray(allSalesForDateRange)) {
            setMessage('No hay datos de ventas disponibles para filtrar por comprador.');
            setMessageType('info');
            return;
        }

        const salesForBuyer = allSalesForDateRange.filter(sale =>
            sale.cliente_documento === buyerDocument
        );

        if (salesForBuyer.length > 0) {
            setBuyerSalesForModal(salesForBuyer);
            setSelectedBuyerInfo({ name: buyerName, document: buyerDocument });
            setShowBuyerSalesModal(true);
        } else {
            setMessage(`No se encontraron ventas para el comprador ${buyerName || buyerDocument}.`);
            setMessageType('info');
        }
    }, [allSalesForDateRange]);

    const closeBuyerSalesModal = useCallback(() => {
        setShowBuyerSalesModal(false);
        setBuyerSalesForModal(null);
        setSelectedBuyerInfo({ name: '', document: '' });
    }, []);

    const handleViewPaymentMethodSales = useCallback((method) => {
        if (!allSalesForDateRange || !Array.isArray(allSalesForDateRange)) {
            setMessage('No hay datos de ventas disponibles para filtrar por método de pago.');
            setMessageType('info');
            return;
        }

        const salesForMethod = allSalesForDateRange.filter(sale =>
            sale.metodo_pago === method
        );

        if (salesForMethod.length > 0) {
            setPaymentMethodSalesForModal(salesForMethod);
            setShowPaymentMethodSalesModal(true);
            setSelectedPaymentMethod(method);
        } else {
            setMessage(`No se encontraron ventas para el método de pago ${method.replace(/_/g, ' ').toUpperCase()}.`);
            setMessageType('info');
        }
    }, [allSalesForDateRange]);

    const closePaymentMethodSalesModal = useCallback(() => {
        setShowPaymentMethodSalesModal(false);
        setPaymentMethodSalesForModal(null);
        setSelectedPaymentMethod('');
    }, []);

    const handleViewSellerSales = useCallback((sellerId, sellerName) => {
        if (!allSalesForDateRange || !Array.isArray(allSalesForDateRange)) {
            setMessage('No hay datos de ventas disponibles para filtrar por vendedor.');
            setMessageType('info');
            return;
        }

        const salesForSeller = allSalesForDateRange.filter(sale =>
            sale.usuario_id === sellerId
        );

        if (salesForSeller.length > 0) {
            setSellerSalesForModal(salesForSeller);
            setSelectedSellerInfo({ id: sellerId, name: sellerName });
            setShowSellerSalesModal(true);
        } else {
            setMessage(`No se encontraron ventas para el vendedor ${sellerName}.`);
            setMessageType('info');
        }
    }, [allSalesForDateRange]);

    const closeSellerSalesModal = useCallback(() => {
        setShowSellerSalesModal(false);
        setSellerSalesForModal(null);
        setSelectedSellerInfo({ id: null, name: '' });
    }, []);


    const getMessageStyle = (type) => {
        switch (type) {
            case 'success':
                return { color: 'green', backgroundColor: '#e6ffe6', padding: '10px', borderRadius: '5px' };
            case 'error':
                return { color: 'red', backgroundColor: '#ffe6e6', padding: '10px', borderRadius: '5px' };
            case 'info':
                return { color: 'blue', backgroundColor: '#e6f7ff', padding: '10px', borderRadius: '5px' };
            default:
                return {};
        }
    };

    const renderReportContent = () => {
        if (loading) {
            return <p style={{ textAlign: 'center', color: '#007bff' }}>Cargando reporte...</p>;
        }
        if (message && messageType !== 'success' && messageType !== 'info') {
            return null;
        }
        if (!reportData) {
            return <p style={{ textAlign: 'center', color: '#6c757d' }}>Seleccione un tipo de reporte y genere para ver los resultados.</p>;
        }

        switch (reportType) {
            case 'ventas-por-fecha':
                const salesSummary = reportData.summary;

                if (!salesSummary || Object.keys(salesSummary).length === 0) {
                     return <p style={{ textAlign: 'center' }}>No se encontraron ventas para este periodo.</p>;
                }

                const salesByDateAggregated = {};
                if (allSalesForDateRange && Array.isArray(allSalesForDateRange)) {
                    allSalesForDateRange.forEach(sale => {
                        const dateKey = moment(sale.fecha_venta).format('DD/MM');
                        if (!salesByDateAggregated[dateKey]) {
                            salesByDateAggregated[dateKey] = { name: dateKey, totalVenta: 0 };
                        }
                        salesByDateAggregated[dateKey].totalVenta += parseFloat(sale.valor_total_venta);
                    });
                }
                const salesChartData = Object.values(salesByDateAggregated);
                salesChartData.sort((a, b) => {
                    const [dayA, monthA] = a.name.split('/').map(Number);
                    const [dayB, monthB] = b.name.split('/').map(Number);
                    const dateA = new Date(new Date().getFullYear(), monthA - 1, dayA);
                    const dateB = new Date(new Date().getFullYear(), monthB - 1, dayB);
                    return dateA - dateB;
                });


                return (
                    <div>
                        <h3>Resumen General de Ventas por Fecha</h3>
                        <div style={{ padding: '15px', border: '1px solid #eee', borderRadius: '8px', backgroundColor: '#f9f9f9', marginBottom: '20px' }}>
                            <p>Total de Ventas Realizadas: <strong>{salesSummary.total_ventas}</strong></p>
                            <p>Ingresos Totales: <strong>${formatCurrency(salesSummary.ingresos_totales)}</strong></p>
                            <p>Promedio por Venta: <strong>${formatCurrency(salesSummary.promedio_venta)}</strong></p>
                            <p>Total Impuestos (IVA): <strong>${formatCurrency(salesSummary.total_impuestos || 0)}</strong></p>
                            <p>Primera Venta Registrada: <strong>{salesSummary.primera_venta ? moment(salesSummary.primera_venta).format('DD/MM/YYYY HH:mm:ss') : 'N/A'}</strong></p>
                            <p>Última Venta Registrada: <strong>{salesSummary.ultima_venta ? moment(salesSummary.ultima_venta).format('DD/MM/YYYY HH:mm:ss') : 'N/A'}</strong></p>
                        </div>
                        {salesChartData.length > 0 && (
                            <>
                                <h4>Tendencia de Ventas Diarias (Haz clic en una barra para ver detalles)</h4>
                                <ResponsiveContainer width="100%" height={300}>
                                    <BarChart
                                        data={salesChartData}
                                        margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="name" />
                                        <YAxis formatter={(value) => `$${formatCurrency(value)}`} />
                                        <Tooltip formatter={(value) => `$${formatCurrency(value)}`} />
                                        <Legend />
                                        <Bar
                                            dataKey="totalVenta"
                                            fill="#8884d8"
                                            name="Total Venta"
                                            cursor="pointer"
                                            onClick={handleBarClick}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </>
                        )}
                    </div>
                );

            case 'ventas-por-vendedor':
                if (!Array.isArray(reportData) || reportData.length === 0) {
                    return <p style={{ textAlign: 'center' }}>No se encontraron datos para este reporte.</p>;
                }
                const salesBySellerChartData = reportData.map(seller => ({
                    name: seller.nombre_vendedor,
                    totalVendido: parseFloat(seller.valor_total_vendido)
                }));
                return (
                    <div>
                        <h3>Reporte de Ventas por Vendedor</h3>
                        <ResponsiveContainer width="100%" height={300}>
                            <BarChart
                                data={salesBySellerChartData}
                                margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                            >
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="name" />
                                <YAxis formatter={(value) => `$${formatCurrency(value)}`} />
                                <Tooltip formatter={(value) => `$${formatCurrency(value)}`} />
                                <Legend />
                                <Bar dataKey="totalVendido" fill="#82ca9d" name="Total Vendido" />
                            </BarChart>
                        </ResponsiveContainer>
                        <table style={tableStyle}>
                            <thead>
                                <tr>
                                    <th style={tableHeaderStyle}>Vendedor</th>
                                    <th style={tableHeaderStyle}>Número de Ventas</th>
                                    <th style={tableHeaderStyle}>Total Vendido</th>
                                    <th style={tableHeaderStyle}>Acción</th>
                                </tr>
                            </thead>
                            <tbody>
                                {reportData.map(seller => (
                                    <tr key={seller.vendedor_id}>
                                        <td style={tableCellStyle}>{seller.nombre_vendedor}</td>
                                        <td style={tableCellStyle}>{seller.total_ventas_realizadas}</td>
                                        <td style={tableCellStyle}>${formatCurrency(seller.valor_total_vendido)}</td>
                                        <td style={tableCellStyle}>
                                            <button
                                                onClick={() => handleViewSellerSales(seller.vendedor_id, seller.nombre_vendedor)}
                                                style={{ padding: '5px 10px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                                            >
                                                Ver Facturas
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                );

            case 'productos-mas-vendidos':
                if (!Array.isArray(reportData) || reportData.length === 0) {
                    return <p style={{ textAlign: 'center' }}>No se encontraron datos para este reporte.</p>;
                }
                const topProductsChartData = reportData.map(product => ({
                    name: `${product.referencia_numero} (${product.talla_numero})`,
                    cantidadVendida: parseFloat(product.cantidad_vendida)
                }));
                return (
                    <div>
                        <h3>Reporte de Productos Más Vendidos</h3>
                        <ResponsiveContainer width="100%" height={300}>
                            <BarChart
                                data={topProductsChartData}
                                margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                            >
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="name" />
                                <YAxis />
                                <Tooltip />
                                <Legend />
                                <Bar dataKey="cantidadVendida" fill="#ffc658" name="Cantidad Vendida" />
                            </BarChart>
                        </ResponsiveContainer>
                        <table style={tableStyle}>
                            <thead>
                                <tr>
                                    <th style={tableHeaderStyle}>Referencia</th>
                                    <th style={tableHeaderStyle}>Nombre</th>
                                    <th style={tableHeaderStyle}>Color</th>
                                    <th style={tableHeaderStyle}>Talla</th>
                                    <th style={tableHeaderStyle}>Cantidad Vendida</th>
                                    <th style={tableHeaderStyle}>Ingresos Generados</th>
                                </tr>
                            </thead>
                            <tbody>
                                {reportData.map(product => (
                                    <tr key={`${product.referencia_numero}-${product.color_nombre}-${product.talla_numero}`}>
                                        <td style={tableCellStyle}>{product.referencia_numero}</td>
                                        <td style={tableCellStyle}>{product.nombre_producto || 'N/A'}</td>
                                        <td style={tableCellStyle}>{product.color_nombre}</td>
                                        <td style={tableCellStyle}>{product.talla_numero}</td>
                                        <td style={tableCellStyle}>{product.cantidad_vendida}</td>
                                        <td style={tableCellStyle}>${formatCurrency(product.ingresos_generados)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                );
            case 'ventas-por-metodo-pago':
                if (!Array.isArray(reportData) || reportData.length === 0) {
                    return <p style={{ textAlign: 'center' }}>No se encontraron datos para este reporte.</p>;
                }
                const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#A28DFF'];
                const salesByPaymentMethodChartData = reportData.map(method => ({
                    name: method.metodo_pago.replace(/_/g, ' ').toUpperCase(),
                    value: parseFloat(method.valor_total_vendido)
                }));
                return (
                    <div>
                        <h3>Reporte de Ventas por Método de Pago</h3>
                        <ResponsiveContainer width="100%" height={300}>
                            <PieChart>
                                <Pie
                                    data={salesByPaymentMethodChartData}
                                    cx="50%"
                                    cy="50%"
                                    outerRadius={100}
                                    fill="#8884d8"
                                    dataKey="value"
                                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                                >
                                    {salesByPaymentMethodChartData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip formatter={(value) => `$${formatCurrency(value)}`} />
                                <Legend />
                            </PieChart>
                        </ResponsiveContainer>
                        <table style={tableStyle}>
                            <thead>
                                <tr>
                                    <th style={tableHeaderStyle}>Método de Pago</th>
                                    <th style={tableHeaderStyle}>Total de Ventas</th>
                                    <th style={tableHeaderStyle}>Valor Total Vendido</th>
                                    <th style={tableHeaderStyle}>Acción</th>
                                </tr>
                            </thead>
                            <tbody>
                                {reportData.map(method => (
                                    <tr key={method.metodo_pago}>
                                        <td style={tableCellStyle}>{method.metodo_pago.replace(/_/g, ' ').toUpperCase()}</td>
                                        <td style={tableCellStyle}>{method.total_ventas}</td>
                                        <td style={tableCellStyle}>${formatCurrency(method.valor_total_vendido)}</td>
                                        <td style={tableCellStyle}>
                                            <button
                                                onClick={() => handleViewPaymentMethodSales(method.metodo_pago)}
                                                style={{ padding: '5px 10px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                                            >
                                                Ver Facturas
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                );

            case 'ventas-por-comprador':
                if (!Array.isArray(reportData) || reportData.length === 0) {
                    return <p style={{ textAlign: 'center' }}>No se encontraron datos para este reporte.</p>;
                }
                return (
                    <div>
                        <h3>Reporte de Ventas por Comprador</h3>
                        <table style={tableStyle}>
                            <thead>
                                <tr>
                                    <th style={tableHeaderStyle}>Documento Cliente</th>
                                    <th style={tableHeaderStyle}>Nombre Cliente</th>
                                    <th style={tableHeaderStyle}>Total Compras</th>
                                    <th style={tableHeaderStyle}>Valor Total Gastado</th>
                                    <th style={tableHeaderStyle}>Acción</th>
                                </tr>
                            </thead>
                            <tbody>
                                {reportData.map(buyer => (
                                    <tr key={buyer.cliente_documento}>
                                        <td style={tableCellStyle}>{buyer.cliente_documento}</td>
                                        <td style={tableCellStyle}>{buyer.cliente_nombre}</td>
                                        <td style={tableCellStyle}>{buyer.total_compras}</td>
                                        <td style={tableCellStyle}>${formatCurrency(buyer.valor_total_gastado)}</td>
                                        <td style={tableCellStyle}>
                                            <button
                                                onClick={() => handleViewBuyerSales(buyer.cliente_documento, buyer.cliente_nombre)}
                                                style={{ padding: '5px 10px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                                            >
                                                Ver Facturas
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                );

            default:
                return <p style={{ textAlign: 'center' }}>Contenido del reporte no disponible para el tipo seleccionado.</p>;
        }
    };


    return (
        <div>
            <Navbar />
            <div style={{ padding: '20px', maxWidth: '1200px', margin: '20px auto', border: '1px solid #ddd', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                <h2>Reportes del Sistema</h2>
                {message && <p style={getMessageStyle(messageType)}>{message}</p>}

                {/* Controles de Selección de Reporte */}
                <div style={{ marginBottom: '20px', display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <label htmlFor="report-type" style={{ fontWeight: 'bold' }}>Tipo de Reporte:</label>
                    <select
                        id="report-type"
                        value={reportType}
                        onChange={(e) => {
                            setReportType(e.target.value);
                            setReportData(null);
                            setMessage('');
                            setMessageType('');
                            setStartDate(moment().startOf('month').format('YYYY-MM-DD'));
                            setEndDate(moment().endOf('day').format('YYYY-MM-DD'));
                            setLimit(5);
                            setBuyerName('');
                            setShowDailySalesModal(false);
                            setDailySalesForModal(null);
                            setShowBuyerSalesModal(false);
                            setBuyerSalesForModal(null);
                            setShowPaymentMethodSalesModal(false);
                            setPaymentMethodSalesForModal(null);
                            setShowSellerSalesModal(false);
                            setSellerSalesForModal(null);
                        }}
                        style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', flexGrow: 1 }}
                    >
                        <option value="ventas-por-fecha">Reportes de Ventas por Fecha</option>
                        <option value="ventas-por-vendedor">Ventas por Vendedor</option>
                        <option value="productos-mas-vendidos">Productos Más Vendidos</option>
                        <option value="ventas-por-metodo-pago">Ventas por Método de Pago</option>
                        <option value="ventas-por-comprador">Ventas por Comprador</option>
                    </select>

                    {/* ¡NUEVO CAMPO DE FILTRO AÑADIDO AQUÍ! */}
                    <label htmlFor="sale-status-filter" style={{ fontWeight: 'bold' }}>Filtrar por Estado:</label>
                    <select
                        id="sale-status-filter"
                        value={saleStatusFilter}
                        onChange={(e) => setSaleStatusFilter(e.target.value)}
                        style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', flexGrow: 1 }}
                    >
                        <option value="todas">Todas las Ventas</option>
                        <option value="activo">Solo Activas</option>
                        <option value="devuelto">Solo Devueltas</option>
                    </select>
                </div>

                {/* Campos de Filtro Dinámicos */}
                <div style={{ marginBottom: '20px', padding: '15px', border: '1px solid #eee', borderRadius: '8px', backgroundColor: '#f9f9f9' }}>
                    {(reportType === 'ventas-por-fecha' || reportType === 'ventas-por-vendedor' || reportType === 'productos-mas-vendidos' || reportType === 'ventas-por-metodo-pago' || reportType === 'ventas-por-comprador') && (
                        <div style={{ display: 'flex', gap: '15px', alignItems: 'center', marginBottom: '10px' }}>
                            <div>
                                <label htmlFor="start-date">Fecha Inicio:</label>
                                <input type="date" id="start-date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
                            </div>
                            <div>
                                <label htmlFor="end-date">Fecha Fin:</label>
                                <input type="date" id="end-date" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
                            </div>
                        </div>
                    )}
                    {reportType === 'productos-mas-vendidos' && (
                        <div>
                            <label htmlFor="limit">Mostrar:</label>
                            <input type="number" id="limit" value={limit} onChange={(e) => setLimit(parseInt(e.target.value) || 1)} min="1" style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', width: '80px' }} />
                            <span style={{ marginLeft: '10px' }}>productos</span>
                        </div>
                    )}
                    {reportType === 'ventas-por-comprador' && (
                        <div>
                            <label htmlFor="buyer.cliente_nombre">Nombre del Comprador:</label>
                            <input type="text" id="buyer.cliente_nombre" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} placeholder="Ej: John Doe" style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', width: '250px' }} />
                        </div>
                    )}
                    <button
                        onClick={handleGenerateReport}
                        style={{ padding: '10px 20px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', marginTop: '15px' }}
                        disabled={loading}
                    >
                        {loading ? 'Generando...' : 'Generar Reporte'}
                    </button>
                </div>

                {/* Contenido Dinámico del Reporte */}
                {renderReportContent()}
            </div>

            {/* Modal para Mostrar Detalles de Factura Individual */}
            {showInvoiceModal && selectedInvoiceDetails && (
                <div style={modalOverlayStyle}>
                    <div style={modalContentStyle}>
                        <div ref={invoicePrintRef} style={{ width: '100%', padding: '10px' }}>
                            <h2 style={{ textAlign: 'center', marginBottom: '10px' }}>FACTURA DE VENTA</h2>
                            <hr style={{ border: '0', borderTop: '1px solid #eee', margin: '10px 0' }}/>
                            <p><strong>Comprobante #:</strong> {selectedInvoiceDetails.comprobante || selectedInvoiceDetails.venta_id}</p>
                            <p><strong>Fecha:</strong> {selectedInvoiceDetails.fecha_venta}</p>
                            <p><strong>Vendedor:</strong> {selectedInvoiceDetails.vendedor_nombre || 'N/A'}</p>
                            <p><strong>Forma de Pago:</strong> {selectedInvoiceDetails.metodo_pago_display}</p>
                            <p><strong>Cliente:</strong> {selectedInvoiceDetails.cliente_nombre || 'N/A'}</p>
                            <p><strong>Documento Cliente:</strong> {selectedInvoiceDetails.cliente_documento || 'N/A'}</p>
                            <hr style={{ border: '0', borderTop: '1px solid #eee', margin: '10px 0' }}/>
                            <h3 style={{ marginBottom: '10px' }}>Detalle de Productos:</h3>
                            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px' }}>
                                <thead>
                                    <tr>
                                        <th style={tableHeaderStyleModal}>Producto</th>
                                        <th style={tableHeaderStyleModal}>Cant.</th>
                                        <th style={tableHeaderStyleModal}>P. Unit.</th>
                                        <th style={tableHeaderStyleModal}>Subtotal</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {Array.isArray(selectedInvoiceDetails.items) && selectedInvoiceDetails.items.length > 0 ? (
                                        selectedInvoiceDetails.items.map((item, index) => (
                                            <tr key={item.producto_id + '-' + index}>
                                                <td style={tableCellStyleModal}>
                                                    {item.referencia_numero} ({item.color_nombre}) - Talla: {item.talla_numero}
                                                    {item.nombre && ` - ${item.nombre}`}
                                                </td>
                                                <td style={tableCellStyleModal}>{formatCurrency(item.cantidad)}</td>
                                                <td style={tableCellStyleModal}>${formatCurrency(item.precio_unitario)}</td>
                                                <td style={tableCellStyleModal}>${formatCurrency(item.subtotal_item)}</td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan="6" style={{ textAlign: 'center', padding: '10px' }}>No hay ítems en esta factura.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                            <hr style={{ border: '0', borderTop: '1px solid #eee', margin: '10px 0' }}/>
                            <div style={{ textAlign: 'right', marginTop: '10px' }}>
                                <p>Subtotal (sin IVA): <strong>${selectedInvoiceDetails.subtotal_sin_iva}</strong></p>
                                <p>IVA ({IMPUESTO_IVA_PERCENTAGE * 100}%): <strong>${selectedInvoiceDetails.impuestos}</strong></p>
                                <p style={{ fontSize: '1.2em', fontWeight: 'bold', color: '#dc3545' }}>Total a Pagar: ${selectedInvoiceDetails.total_venta}</p>
                            </div>
                            <p style={{ textAlign: 'center', marginTop: '20px' }}>¡Gracias por su compra!</p>
                        </div>
                        <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center', gap: '10px' }}>
                            <button
                                onClick={handlePrintInvoiceModal}
                                style={{ padding: '10px 20px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}
                            >
                                Imprimir Factura
                            </button>
                            <button
                                onClick={closeInvoiceModal}
                                style={{ padding: '10px 20px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de Ventas Diarias */}
            {showDailySalesModal && dailySalesForModal && (
                <div style={modalOverlayStyle}>
                    <div style={modalContentStyle}>
                        <h3 style={{ textAlign: 'center', marginBottom: '15px' }}>Ventas del Día: {selectedDailyDate}</h3>
                        {dailySalesForModal.length > 0 ? (
                            <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                                <table style={tableStyle}>
                                    <thead>
                                        <tr>
                                            <th style={tableHeaderStyleModal}>ID Venta</th>
                                            <th style={tableHeaderStyleModal}>Comprobante</th>
                                            <th style={tableHeaderStyleModal}>Hora</th>
                                            <th style={tableHeaderStyleModal}>Total</th>
                                            <th style={tableHeaderStyleModal}>Vendedor</th>
                                            <th style={tableHeaderStyleModal}>Estado</th> {/* ¡Añadido! */}
                                            <th style={tableHeaderStyleModal}>Acción</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {dailySalesForModal.map(sale => (
                                            <tr key={sale.id}>
                                                <td style={tableCellStyleModal}>{sale.id}</td>
                                                <td style={tableCellStyleModal}>{sale.comprobante}</td>
                                                <td style={tableCellStyleModal}>{moment(sale.fecha_venta).format('HH:mm:ss')}</td>
                                                <td style={tableCellStyleModal}>${formatCurrency(sale.valor_total_venta)}</td>
                                                <td style={tableCellStyleModal}>{sale.nombre_usuario || 'N/A'}</td>
                                                <td style={tableCellStyleModal}>
                                                    <span style={{ color: sale.estado === 'devuelto' ? 'red' : 'green', fontWeight: 'bold' }}>
                                                        {sale.estado || 'N/A'}
                                                    </span>
                                                </td>
                                                <td style={tableCellStyleModal}>
                                                    <button
                                                        onClick={() => handleViewInvoiceDetails(sale.id)}
                                                        style={{ padding: '5px 10px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                                                    >
                                                        Ver Factura
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <p style={{ textAlign: 'center' }}>No hay ventas registradas para esta fecha.</p>
                        )}
                        <div style={{ marginTop: '20px', textAlign: 'center' }}>
                            <button
                                onClick={closeDailySalesModal}
                                style={{ padding: '10px 20px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de Ventas por Comprador */}
            {showBuyerSalesModal && buyerSalesForModal && (
                <div style={modalOverlayStyle}>
                    <div style={modalContentStyle}>
                        <h3 style={{ textAlign: 'center', marginBottom: '15px' }}>Facturas de {selectedBuyerInfo.name || selectedBuyerInfo.document}</h3>
                        {buyerSalesForModal.length > 0 ? (
                            <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                                <table style={tableStyle}>
                                    <thead>
                                        <tr>
                                            <th style={tableHeaderStyleModal}>ID Venta</th>
                                            <th style={tableHeaderStyleModal}>Comprobante</th>
                                            <th style={tableHeaderStyleModal}>Fecha</th>
                                            <th style={tableHeaderStyleModal}>Total</th>
                                            <th style={tableHeaderStyleModal}>Vendedor</th>
                                            <th style={tableHeaderStyleModal}>Estado</th> {/* ¡Añadido! */}
                                            <th style={tableHeaderStyleModal}>Acción</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {buyerSalesForModal.map(sale => (
                                            <tr key={sale.id}>
                                                <td style={tableCellStyleModal}>{sale.id}</td>
                                                <td style={tableCellStyleModal}>{sale.comprobante}</td>
                                                <td style={tableCellStyleModal}>{moment(sale.fecha_venta).format('DD/MM/YYYY HH:mm:ss')}</td>
                                                <td style={tableCellStyleModal}>${formatCurrency(sale.valor_total_venta)}</td>
                                                <td style={tableCellStyleModal}>{sale.nombre_usuario || 'N/A'}</td>
                                                <td style={tableCellStyleModal}>
                                                    <span style={{ color: sale.estado === 'devuelto' ? 'red' : 'green', fontWeight: 'bold' }}>
                                                        {sale.estado || 'N/A'}
                                                    </span>
                                                </td>
                                                <td style={tableCellStyleModal}>
                                                    <button
                                                        onClick={() => handleViewInvoiceDetails(sale.id)}
                                                        style={{ padding: '5px 10px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                                                    >
                                                        Ver Factura
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <p style={{ textAlign: 'center' }}>No hay ventas registradas para este comprador.</p>
                        )}
                        <div style={{ marginTop: '20px', textAlign: 'center' }}>
                            <button
                                onClick={closeBuyerSalesModal}
                                style={{ padding: '10px 20px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de Ventas por Método de Pago */}
            {showPaymentMethodSalesModal && paymentMethodSalesForModal && (
                <div style={modalOverlayStyle}>
                    <div style={modalContentStyle}>
                        <h3 style={{ textAlign: 'center', marginBottom: '15px' }}>Facturas con Método de Pago: {selectedPaymentMethod.replace(/_/g, ' ').toUpperCase()}</h3>
                        {paymentMethodSalesForModal.length > 0 ? (
                            <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                                <table style={tableStyle}>
                                    <thead>
                                        <tr>
                                            <th style={tableHeaderStyleModal}>ID Venta</th>
                                            <th style={tableHeaderStyleModal}>Comprobante</th>
                                            <th style={tableHeaderStyleModal}>Fecha</th>
                                            <th style={tableHeaderStyleModal}>Total</th>
                                            <th style={tableHeaderStyleModal}>Vendedor</th>
                                            <th style={tableHeaderStyleModal}>Estado</th> {/* ¡Añadido! */}
                                            <th style={tableHeaderStyleModal}>Acción</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paymentMethodSalesForModal.map(sale => (
                                            <tr key={sale.id}>
                                                <td style={tableCellStyleModal}>{sale.id}</td>
                                                <td style={tableCellStyleModal}>{sale.comprobante}</td>
                                                <td style={tableCellStyleModal}>{moment(sale.fecha_venta).format('DD/MM/YYYY HH:mm:ss')}</td>
                                                <td style={tableCellStyleModal}>${formatCurrency(sale.valor_total_venta)}</td>
                                                <td style={tableCellStyleModal}>{sale.nombre_usuario || 'N/A'}</td>
                                                <td style={tableCellStyleModal}>
                                                    <span style={{ color: sale.estado === 'devuelto' ? 'red' : 'green', fontWeight: 'bold' }}>
                                                        {sale.estado || 'N/A'}
                                                    </span>
                                                </td>
                                                <td style={tableCellStyleModal}>
                                                    <button
                                                        onClick={() => handleViewInvoiceDetails(sale.id)}
                                                        style={{ padding: '5px 10px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                                                    >
                                                        Ver Factura
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <p style={{ textAlign: 'center' }}>No hay ventas registradas para este método de pago.</p>
                        )}
                        <div style={{ marginTop: '20px', textAlign: 'center' }}>
                            <button
                                onClick={closePaymentMethodSalesModal}
                                style={{ padding: '10px 20px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de Ventas por Vendedor */}
            {showSellerSalesModal && sellerSalesForModal && (
                <div style={modalOverlayStyle}>
                    <div style={modalContentStyle}>
                        <h3 style={{ textAlign: 'center', marginBottom: '15px' }}>Facturas de {selectedSellerInfo.name}</h3>
                        {sellerSalesForModal.length > 0 ? (
                            <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                                <table style={tableStyle}>
                                    <thead>
                                        <tr>
                                            <th style={tableHeaderStyleModal}>ID Venta</th>
                                            <th style={tableHeaderStyleModal}>Comprobante</th>
                                            <th style={tableHeaderStyleModal}>Fecha</th>
                                            <th style={tableHeaderStyleModal}>Total</th>
                                            <th style={tableHeaderStyleModal}>Estado</th> {/* ¡Añadido! */}
                                            <th style={tableHeaderStyleModal}>Acción</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {sellerSalesForModal.map(sale => (
                                            <tr key={sale.id}>
                                                <td style={tableCellStyleModal}>{sale.id}</td>
                                                <td style={tableCellStyleModal}>{sale.comprobante}</td>
                                                <td style={tableCellStyleModal}>{moment(sale.fecha_venta).format('DD/MM/YYYY HH:mm:ss')}</td>
                                                <td style={tableCellStyleModal}>${formatCurrency(sale.valor_total_venta)}</td>
                                                <td style={tableCellStyleModal}>
                                                    <span style={{ color: sale.estado === 'devuelto' ? 'red' : 'green', fontWeight: 'bold' }}>
                                                        {sale.estado || 'N/A'}
                                                    </span>
                                                </td>
                                                <td style={tableCellStyleModal}>
                                                    <button
                                                        onClick={() => handleViewInvoiceDetails(sale.id)}
                                                        style={{ padding: '5px 10px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                                                    >
                                                        Ver Factura
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <p style={{ textAlign: 'center' }}>No hay ventas registradas para este vendedor.</p>
                        )}
                        <div style={{ marginTop: '20px', textAlign: 'center' }}>
                            <button
                                onClick={closeSellerSalesModal}
                                style={{ padding: '10px 20px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Reportes;