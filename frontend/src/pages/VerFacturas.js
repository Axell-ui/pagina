// frontend/src/pages/VerFacturas.js
import React, { useState, useEffect, useCallback, useRef } from 'react';
import Navbar from '../components/Navbar';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import moment from 'moment';

// URLs de la API (Definidas en el ámbito del módulo)
const API_SALES_URL = 'http://localhost:5000/api/sales';
// const API_PRODUCTS_URL = 'http://localhost:5000/api/products'; // Esta constante no se usa en este archivo, se elimina para limpiar la advertencia ESLint.

// Helpers (mantenerlos fuera del componente para evitar recreación innecesaria)
const formatCurrency = (amount) => {
    if (isNaN(parseFloat(amount))) return 'N/A';
    return parseFloat(amount).toFixed(2);
};

const formatDateTime = (timestamp) => {
    if (!timestamp) return 'N/A';
    return moment(timestamp).format('DD/MM/YYYY HH:mm:ss');
};

const VerFacturas = () => {
    const { user } = useAuth();
    // Para buscar factura individual por ID/Comprobante
    const [comprobanteId, setComprobanteId] = useState('');
    const [selectedInvoiceDetails, setSelectedInvoiceDetails] = useState(null);
    const [invoiceSearchMessage, setInvoiceSearchMessage] = useState('');
    const [invoiceSearchMessageType, setInvoiceSearchMessageType] = useState(''); // 'success', 'error', 'info'

    // Para buscar facturas por rango de fechas
    const [startDate, setStartDate] = useState(moment().startOf('month').format('YYYY-MM-DD'));
    const [endDate, setEndDate] = useState(moment().endOf('month').format('YYYY-MM-DD'));
    const [salesListByDate, setSalesListByDate] = useState(null); // Contiene la lista de ventas para la tabla
    const [dateSearchMessage, setDateSearchMessage] = useState('');
    const [dateSearchMessageType, setDateSearchMessageType] = useState(''); // 'success', 'error', 'info'

    const [loading, setLoading] = useState(false);

    // Ref para el contenido de la factura detallada a imprimir
    const invoicePrintRef = useRef(null); 

    // Limpiar mensajes y datos al cambiar de usuario o al recargar
    useEffect(() => {
        if (!user) {
            setSelectedInvoiceDetails(null);
            setSalesListByDate(null);
            setInvoiceSearchMessage('');
            setDateSearchMessage('');
        }
    }, [user]);

    // Función para buscar por ID o Comprobante (ahora acepta un ID pasado como argumento)
    const handleSearchById = useCallback(async (passedId = null) => {
        setLoading(true);
        setInvoiceSearchMessage('');
        setInvoiceSearchMessageType('');
        setSelectedInvoiceDetails(null); // Siempre limpiar al inicio de una nueva búsqueda por ID

        const idToUse = passedId !== null ? passedId : comprobanteId;

        if (!idToUse || idToUse.toString().trim() === '') {
            setInvoiceSearchMessage('Por favor, ingrese un número de comprobante o ID.');
            setInvoiceSearchMessageType('info');
            setLoading(false);
            return;
        }

        try {
            const token = user?.token;
            if (!token) {
                setInvoiceSearchMessage('Error: No autenticado. Por favor, inicie sesión.');
                setInvoiceSearchMessageType('error');
                setLoading(false);
                return;
            }

            console.log('DEBUG (Frontend - handleSearchById): Solicitando detalles para ID:', idToUse);
            const response = await axios.get(`${API_SALES_URL}/${idToUse}`, {
                headers: { 'x-auth-token': token }
            });
            console.log('DEBUG (Frontend - handleSearchById): Datos brutos recibidos del backend:', response.data);

            const invoiceData = response.data;

            // Asegurar que impuestos y valor_total_venta son números válidos para cálculos
            const impuestos = parseFloat(invoiceData.impuestos || 0); // Asumiendo que el backend envía 'impuestos'
            const valorTotalVenta = parseFloat(invoiceData.valor_total_venta || 0); // Asumiendo que el backend envía 'valor_total_venta'

            // Calcular subtotal_sin_iva (siempre debería ser el total menos los impuestos)
            const subtotalSinIva = valorTotalVenta - impuestos;

            // Asegurar que detalle_ventas sea un array y calcular subtotal_item
            const itemsConSubtotal = invoiceData.detalle_ventas && Array.isArray(invoiceData.detalle_ventas)
                ? invoiceData.detalle_ventas.map(item => ({
                    ...item,
                    cantidad: parseFloat(item.cantidad || 0),
                    precio_unitario: parseFloat(item.precio_unitario || 0),
                    subtotal_item: (parseFloat(item.cantidad || 0) * parseFloat(item.precio_unitario || 0)) // Calcular subtotal_item aquí
                }))
                : [];

            const formattedDetails = {
                ...invoiceData,
                // Mapear nombres de propiedades del backend a lo que espera el JSX, si son diferentes
                nombre_usuario: invoiceData.nombre_usuario || invoiceData.vendedor_nombre || 'N/A', // Usar nombre_usuario del backend (si existe)
                metodo_pago: invoiceData.metodo_pago || invoiceData.forma_pago || 'N/A', // Usar metodo_pago del backend (si existe)
                
                // Campos calculados en el frontend
                impuestos: impuestos,
                valor_total_venta: valorTotalVenta,
                subtotal_sin_iva: subtotalSinIva,
                
                // Detalle de venta con subtotales de ítems calculados
                detalle_ventas: itemsConSubtotal
            };

            console.log('DEBUG (Frontend - handleSearchById): Objeto selectedInvoiceDetails construido y formateado:', formattedDetails);

            setSelectedInvoiceDetails(formattedDetails);
            setInvoiceSearchMessage('Factura encontrada.');
            setInvoiceSearchMessageType('success');
            setComprobanteId(idToUse.toString());

        } catch (error) {
            console.error('Error al buscar factura por ID:', error);
            setInvoiceSearchMessage(error.response?.data?.msg || 'Factura no encontrada o error al buscar.');
            setInvoiceSearchMessageType('error');
            setSelectedInvoiceDetails(null);
        } finally {
            setLoading(false);
        }
    }, [comprobanteId, user]);

    const handleSearchByDate = useCallback(async () => {
        setLoading(true);
        setDateSearchMessage('');
        setDateSearchMessageType('');
        setSalesListByDate(null);
        setSelectedInvoiceDetails(null); // Limpiar factura individual al buscar por fecha

        if (!startDate || !endDate) {
            setDateSearchMessage('Fechas de inicio y fin son requeridas.');
            setDateSearchMessageType('info');
            setLoading(false);
            return;
        }
        if (moment(startDate).isAfter(moment(endDate))) {
            setDateSearchMessage('La fecha de inicio no puede ser posterior a la fecha de fin.');
            setDateSearchMessageType('info');
            setLoading(false);
            return;
        }

        try {
            const token = user?.token;
            if (!token) {
                setDateSearchMessage('Error: No autenticado. Por favor, inicie sesión.');
                setDateSearchMessageType('error');
                setLoading(false);
                return;
            }
            console.log('DEBUG (Frontend - handleSearchByDate): Llamando a getSalesSummaryByDateRange... buscando entre', startDate, 'y', endDate);

            const response = await axios.get(`${API_SALES_URL}/summary-by-date?startDate=${startDate}&endDate=${endDate}`, {
                headers: { 'x-auth-token': token }
            });

            console.log('DEBUG (Frontend - handleSearchByDate): Datos recibidos para el resumen por fecha:', response.data);

            if (response.data && response.data.sales && Array.isArray(response.data.sales)) {
                setSalesListByDate(response.data.sales);
                if (response.data.sales.length > 0) {
                    setDateSearchMessage(`Se encontraron ${response.data.sales.length} ventas.`);
                    setDateSearchMessageType('success');
                } else {
                    setDateSearchMessage('No se encontraron ventas para el rango de fechas seleccionado.');
                    setDateSearchMessageType('info');
                }
            } else {
                setSalesListByDate([]);
                setDateSearchMessage('No se encontraron ventas o formato de datos inesperado.');
                setDateSearchMessageType('info');
            }

        } catch (error) {
            console.error('Error al buscar ventas por fecha:', error);
            setDateSearchMessage(error.response?.data?.msg || 'Error al buscar ventas por fecha.');
            setDateSearchMessageType('error');
            setSalesListByDate(null);
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate, user]);

    // Función para ver detalles de una factura desde la lista de resultados por fecha
    const handleViewInvoiceFromList = useCallback((ventaIdToView) => {
        handleSearchById(ventaIdToView); // Reutiliza la función de búsqueda por ID
    }, [handleSearchById]);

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

    // Función para imprimir la factura visible en la pantalla (desde selectedInvoiceDetails)
    const handlePrintInvoice = useCallback(() => {
        if (selectedInvoiceDetails && invoicePrintRef.current) {
            const printContent = invoicePrintRef.current.innerHTML;
            const printWindow = window.open('', '_blank');
            printWindow.document.write('<html><head><title>Factura de Venta</title>');
            printWindow.document.write('<style>');
            printWindow.document.write('body { margin: 0; padding: 5px; }');
            printWindow.document.write('.invoice-container { width: 60mm; margin: 0 auto; }'); // Ancho para ticket de 6cm
            printWindow.document.write('@media print { .no-print { display: none; } }');
            printWindow.document.write('</style>');
            printWindow.document.write('</head><body>');
            printWindow.document.write('<div class="invoice-container">'); // Contenedor para aplicar estilos al contenido impreso
            printWindow.document.write(printContent);
            printWindow.document.write('</div>');
            printWindow.document.write('</body></html>');
            printWindow.document.close();
            printWindow.focus();
            printWindow.print();
            printWindow.close();
        } else {
            console.warn('No hay detalles de factura seleccionados para imprimir.');
        }
    }, [selectedInvoiceDetails]);


    return (
        <div>
            <Navbar />
            <div style={{ padding: '20px', maxWidth: '900px', margin: '20px auto', border: '1px solid #ddd', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                <h2>Buscar y Ver Facturas</h2>

                {/* Sección para buscar por ID de Comprobante */}
                <div style={{ marginBottom: '30px', borderBottom: '1px solid #eee', paddingBottom: '20px' }}>
                    <h3>Buscar Factura por Comprobante/ID</h3>
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '10px' }}>
                        <input
                            type="text"
                            placeholder="Número de Comprobante o ID"
                            value={comprobanteId}
                            onChange={(e) => setComprobanteId(e.target.value)}
                            style={{ flexGrow: 1, padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
                        />
                        <button
                            onClick={() => handleSearchById()}
                            style={{ padding: '8px 15px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}
                            disabled={loading}
                        >
                            {loading ? 'Buscando...' : 'Buscar por ID'}
                        </button>
                    </div>
                    {invoiceSearchMessage && <p style={getMessageStyle(invoiceSearchMessageType)}>{invoiceSearchMessage}</p>}
                </div>

                {/* Sección para buscar por Rango de Fechas */}
                <div style={{ marginBottom: '30px', borderBottom: '1px solid #eee', paddingBottom: '20px' }}>
                    <h3>Buscar Ventas por Fecha</h3>
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '10px' }}>
                        <label htmlFor="start-date" style={{ fontWeight: 'bold' }}>Desde:</label>
                        <input
                            type="date"
                            id="start-date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', flexGrow: 1 }}
                        />
                        <label htmlFor="end-date" style={{ fontWeight: 'bold' }}>Hasta:</label>
                        <input
                            type="date"
                            id="end-date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', flexGrow: 1 }}
                        />
                        <button
                            onClick={handleSearchByDate}
                            style={{ padding: '8px 15px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}
                            disabled={loading}
                        >
                            {loading ? 'Buscando...' : 'Buscar por Fecha'}
                        </button>
                    </div>
                    {dateSearchMessage && <p style={getMessageStyle(dateSearchMessageType)}>{dateSearchMessage}</p>}

                    {salesListByDate && Array.isArray(salesListByDate) && salesListByDate.length > 0 && (
                        <div style={{ marginTop: '20px' }}>
                            <h4>Resultados de Búsqueda por Fecha:</h4>
                            <div style={{ maxHeight: '300px', overflowY: 'auto', border: '1px solid #eee', borderRadius: '4px' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                    <thead>
                                        <tr style={{ backgroundColor: '#f2f2f2' }}>
                                            <th style={tableHeaderStyle}>ID Venta</th>
                                            <th style={tableHeaderStyle}>Comprobante</th>
                                            <th style={tableHeaderStyle}>Fecha</th>
                                            <th style={tableHeaderStyle}>Total</th>
                                            <th style={tableHeaderStyle}>Vendedor</th>
                                            <th style={tableHeaderStyle}>Estado</th> {/* <-- ¡Añadido! */}
                                            <th style={tableHeaderStyle}>Acción</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {salesListByDate.map(sale => (
                                            <tr key={sale.id} style={{ borderBottom: '1px solid #eee' }}>
                                                <td style={tableCellStyle}>{sale.id}</td>
                                                <td style={tableCellStyle}>{sale.comprobante}</td>
                                                <td style={tableCellStyle}>{formatDateTime(sale.fecha_venta)}</td>
                                                <td style={tableCellStyle}>${formatCurrency(sale.valor_total_venta)}</td>
                                                <td style={tableCellStyle}>{sale.nombre_usuario || 'N/A'}</td>
                                                {/* Celda para mostrar el estado con estilos condicionales */}
                                                <td style={tableCellStyle}>
                                                    <span style={{ color: sale.estado === 'devuelto' ? 'red' : 'green', fontWeight: 'bold' }}>
                                                        {sale.estado || 'N/A'}
                                                    </span>
                                                </td>
                                                <td style={tableCellStyle}>
                                                    <button
                                                        onClick={() => handleViewInvoiceFromList(sale.id)}
                                                        style={{ padding: '5px 10px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                                                    >
                                                        Ver Factura
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>

                {/* Sección para mostrar la Factura Detallada */}
                {selectedInvoiceDetails && (
                    <div style={{ marginTop: '30px', padding: '20px', border: '2px solid #007bff', borderRadius: '10px', backgroundColor: '#f0f8ff' }}>
                        <div ref={invoicePrintRef}>
                            <div style={{ fontFamily: 'monospace', fontSize: '12px', lineHeight: '1.2' }}>
                                <div style={{ textAlign: 'center', marginBottom: '8px' }}>
                                    <h5 style={{ margin: '0' }}>Tienda K-RRIYO'S</h5>
                                        <h6 style={{ margin: '0' }}>Carrera 5 # 7-11</h6>
                                        <p style={{ margin: '0' }}>Barrrio Centro - Piedecuesta</p>
                                        <p style={{ margin: '0' }}>302 334 9001</p>
                                        <p style={{ margin: '0' }}>318 312 3286</p>
                                </div>
                                <div style={{ borderTop: '1px dashed #000', borderBottom: '1px dashed #000', padding: '4px 0', margin: '8px 0' }}>
                                    <p style={{ margin: '0' }}><strong>FACTURA DE VENTA</strong> {selectedInvoiceDetails.comprobante || selectedInvoiceDetails.id}</p>
                                    <p style={{ margin: '0' }}><strong>FECHA:</strong> {formatDateTime(selectedInvoiceDetails.fecha_venta)}</p>
                                    <p style={{ margin: '0' }}><strong>CLIENTE:</strong> {selectedInvoiceDetails.cliente_nombre}</p>
                                    <p style={{ margin: '0' }}><strong>NIT/CC:</strong> {selectedInvoiceDetails.cliente_documento}</p>
                                    <p style={{ margin: '0' }}><strong>CIUDAD:</strong> PIEDECUESTA</p>
                                </div>
                                <div style={{ marginTop: '8px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #000', paddingBottom: '4px', fontWeight: 'bold' }}>
                                        <div style={{ width: '20%' }}>CANT</div>
                                        <div style={{ width: '60%' }}>DESCRIPCION</div>
                                        <div style={{ width: '20%', textAlign: 'right' }}>TOTAL</div>
                                    </div>
                                    {selectedInvoiceDetails.detalle_ventas && selectedInvoiceDetails.detalle_ventas.map((item, index) => (
                                        <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '4px' }} key={index}>
                                            <div style={{ width: '20%' }}>{item.cantidad}</div>
                                            <div style={{ width: '60%' }}>
                                                <span style={{ display: 'block' }}>{item.referencia_numero} ({item.color_nombre})</span>
                                                <small style={{ display: 'block' }}>P. Unit: ${formatCurrency(item.precio_unitario)}</small>
                                            </div>
                                            <div style={{ width: '20%', textAlign: 'right' }}>${formatCurrency(item.subtotal_item)}</div>
                                        </div>
                                    ))}
                                </div>
                                <div style={{ borderTop: '1px dashed #000', paddingTop: '8px', marginTop: '8px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span>Subtotal (sin IVA):</span>
                                        <span>${formatCurrency(selectedInvoiceDetails.subtotal_sin_iva)}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span>IVA ({ selectedInvoiceDetails.subtotal_sin_iva > 0 ? ((selectedInvoiceDetails.impuestos / selectedInvoiceDetails.subtotal_sin_iva) * 100).toFixed(0) : 0 }%):</span>
                                        <span>${formatCurrency(selectedInvoiceDetails.impuestos)}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '1.2em' }}>
                                        <span>TOTAL:</span>
                                        <span>${formatCurrency(selectedInvoiceDetails.valor_total_venta)}</span>
                                    </div>
                                </div>
                                <div style={{ borderTop: '1px dashed #000', paddingTop: '8px', marginTop: '8px' }}>
                                    <p style={{ margin: '0' }}><strong>FORMA DE PAGO:</strong></p>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <p style={{ margin: '0' }}><strong>TIPO:</strong> {selectedInvoiceDetails.metodo_pago.replace(/_/g, ' ').toUpperCase()}</p>
                                        <p style={{ margin: '0' }}><strong>VALOR:</strong> ${formatCurrency(selectedInvoiceDetails.valor_total_venta)}</p>
                                    </div>
                                </div>
                                <div style={{ textAlign: 'center', marginTop: '8px' }}>
                                    <p style={{ margin: '0' }}>¡Gracias por su compra!</p>
                                        <p style={{ margin: '0' }}>¡Orgullosos de Caminar</p>
                                        <p style={{ margin: '0' }}>Contigo!</p>
                                        <p style={{ margin: '0' }}>30 Años</p>
                                        <p style={{ margin: '0', marginTop: '5px' }}>
                                            <a href="krriyos.k" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none', color: 'inherit' }}>
                                                <i className="fab fa-instagram" style={{ marginRight: '5px' }}></i>
                                                krriyos.k
                                            </a>
                                        </p>
                                </div>
                            </div>
                        </div>
                        <div className="no-print" style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                            <button
                                onClick={handlePrintInvoice}
                                style={{ padding: '10px 20px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}
                            >
                                Imprimir Factura
                            </button>
                        </div>
                    </div>
                )}
            </div>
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

export default VerFacturas;
