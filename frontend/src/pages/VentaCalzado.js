// frontend/src/pages/VentaCalzado.js
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Navbar from '../components/Navbar';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import moment from 'moment'; // Asegúrate de que moment esté instalado en el frontend (npm install moment)

const API_PRODUCTS_URL = 'http://localhost:5000/api/products';
const API_SALES_URL = 'http://localhost:5000/api/sales';

const IMPUESTO_IVA_PERCENTAGE = 0.19; // 19% IVA

// Helper para formatear números a moneda (Mantenido fuera para consistencia y evitar advertencias)
const formatCurrency = (amount) => {
    if (isNaN(parseFloat(amount))) return 'N/A';
    return parseFloat(amount).toFixed(2);
};

const VentaCalzado = () => {
    const { user } = useAuth();
    const [searchTerm, setSearchTerm] = useState('');
    const [detalle_ventas, setdetalle_ventas] = useState([]); // Carrito de venta
    const [valor_total_venta, setvalor_total_venta] = useState(0);
    const [totalTaxes, setTotalTaxes] = useState(0); // Impuestos calculados
    const [subtotalBeforeTaxes, setSubtotalBeforeTaxes] = useState(0); // Subtotal sin impuestos

    // Campos de venta
    const [metodo_pago, setmetodo_pago] = useState('efectivo');
    const [nombreCliente, setNombreCliente] = useState('');
    const [contactoCliente, setContactoCliente] = useState('');

    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState('');
    const [messageType, setMessageType] = useState(''); // 'success', 'error', 'info'

    const scanInputRef = useRef(null); // Ref para el input de búsqueda/escaneo
    const invoicePrintRef = useRef(null); // Ref para el contenido de la factura a imprimir

    // Estados para la factura mostrada después de la venta
    const [showInvoiceModal, setShowInvoiceModal] = useState(false);
    const [lastSaleInvoiceDetails, setLastSaleInvoiceDetails] = useState(null);

    // Estado para el modal de devolución
    const [showReturnModal, setShowReturnModal] = useState(false);
    const [returnComprobante, setReturnComprobante] = useState('');




    // Enfocar el input de búsqueda al cargar la página o después de una acción
    useEffect(() => {
        if (!showInvoiceModal && scanInputRef.current) { // Solo enfocar si el modal no está abierto
            scanInputRef.current.focus();
        }
    }, [detalle_ventas, message, showInvoiceModal]); // Re-enfocar cuando cambian los ítems, el mensaje o el modal se cierra

    // Calcular el total de la venta y los impuestos
    useEffect(() => {
        let currentTotal = 0;
        let currentTaxes = 0;
        detalle_ventas.forEach(item => {
            const precioUnitarioConIva = parseFloat(item.precio_venta);
            const cantidad = item.quantity;
            currentTotal += precioUnitarioConIva * cantidad;

            // Extraer IVA del precio final (precio_venta ya incluye IVA)
            const precioUnitarioSinIva = precioUnitarioConIva / (1 + IMPUESTO_IVA_PERCENTAGE);
            const ivaItem = (precioUnitarioConIva - precioUnitarioSinIva) * cantidad;
            currentTaxes += ivaItem;
        });
        setvalor_total_venta(currentTotal);
        setTotalTaxes(currentTaxes);
        setSubtotalBeforeTaxes(currentTotal - currentTaxes);
    }, [detalle_ventas]);


    // Manejar el escaneo o búsqueda de producto (al presionar Enter)
    const handleScanOrSearchSubmit = useCallback(async (e) => {
        console.log("Key pressed:", e.key);
        if (e.key === 'Enter' && e.target.value.trim() !== '') {
            e.preventDefault();
            
            console.log("Valor escaneado recibido:", e.target.value);

            // Usar e.target.value directamente para evitar condiciones de carrera con el estado
            let finalSearchTerm = e.target.value.trim();
            
            // Limpiar el input visualmente
            setSearchTerm('');

            // Intenta extraer el serial_number del formato especial del QR
            const qrMatch = finalSearchTerm.match(/serial\?number\[Ñ\[(\d+)/);
            if (qrMatch && qrMatch[1]) {
                finalSearchTerm = qrMatch[1];
                console.log("Serial extraído del QR:", finalSearchTerm);
            } else {
                // Si no es el formato especial, intenta parsear como JSON
                try {
                    const productData = JSON.parse(finalSearchTerm);
                    console.log("Datos parseados del JSON:", productData);
                    if (productData && productData.serial_number) {
                        finalSearchTerm = productData.serial_number.toString();
                    }
                } catch (jsonError) {
                    // Si falla, se asume que es un serial plano
                    console.log("No se pudo parsear como JSON ni formato especial, usando valor como serial plano.");
                }
            }

            console.log("Término de búsqueda final:", finalSearchTerm);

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

                // Buscar el producto usando el término de búsqueda final y limpio
                const response = await axios.get(`${API_PRODUCTS_URL}/${finalSearchTerm}`, {
                    headers: { 'x-auth-token': token }
                });
                const product = response.data;

                // Verificar stock
                if (product.stock <= 0) {
                    setMessage(`Producto ${product.referencia_numero} sin stock.`);
                    setMessageType('error');
                    setLoading(false);
                    return;
                }

                // Añadir al carrito o incrementar cantidad
                setdetalle_ventas(prevItems => {
                    const existingItemIndex = prevItems.findIndex(item => item.id === product.id);

                    if (existingItemIndex > -1) {
                        const updatedItems = [...prevItems];
                        const existingItem = updatedItems[existingItemIndex];

                        // Validar stock al añadir más
                        if (existingItem.quantity + 1 > product.stock) {
                            setMessage(`Stock máximo alcanzado para ${product.referencia_numero}.`);
                            setMessageType('error');
                            return prevItems; // No actualiza si excede el stock
                        }

                        updatedItems[existingItemIndex] = {
                            ...existingItem,
                            quantity: existingItem.quantity + 1
                        };
                        setMessage(`Cantidad de ${product.referencia_numero} incrementada.`);
                        setMessageType('info');
                        return updatedItems;
                    } else {
                        setMessage(`Producto ${product.referencia_numero} añadido al carrito.`);
                        setMessageType('success');
                        return [...prevItems, { ...product, quantity: 1 }];
                    }
                });

            } catch (error) {
                console.error('Error al buscar/añadir producto:', error);
                setMessage(error.response?.data?.msg || 'Producto no encontrado o error al añadir.');
                setMessageType('error');
            } finally {
                setLoading(false);
            }
        }
    }, [user, detalle_ventas]);


    const handleQuantityChange = useCallback((productId, newQuantity) => {
        setdetalle_ventas(prevItems => {
            return prevItems.map(item => {
                if (item.id === productId) {
                    const quantity = parseInt(newQuantity);
                    // Validar que la cantidad no sea negativa y no exceda el stock
                    if (isNaN(quantity) || quantity <= 0) {
                        setMessage(`La cantidad para ${item.referencia_numero} debe ser un número positivo.`);
                        setMessageType('error');
                        return item; // No actualizar
                    }
                    if (quantity > item.stock) {
                        setMessage(`Stock máximo (${item.stock}) excedido para ${item.referencia_numero}.`);
                        setMessageType('error');
                        return item; // No actualizar si excede el stock
                    }
                    setMessage(`Cantidad de ${item.referencia_numero} cambiada a ${quantity}.`);
                    setMessageType('info');
                    return { ...item, quantity };
                }
                return item;
            });
        });
    }, []);

    const handleRemoveItem = useCallback((productId) => {
        setdetalle_ventas(prevItems => {
            setMessage('Producto eliminado del carrito.');
            setMessageType('info');
            return prevItems.filter(item => item.id !== productId);
        });
    }, []);

    // Función para procesar la venta
    const handleProcessSale = async () => {
        if (detalle_ventas.length === 0) {
            setMessage('El carrito está vacío. Añada productos para realizar una venta.');
            setMessageType('error');
            return;
        }

        setLoading(true);
        setMessage('');
        setMessageType('');

        // Lógica para el nombre del cliente por defecto
        const finalNombreCliente = nombreCliente.trim() === '' ? '222222222-consumidor final' : nombreCliente;
        const finalClienteDocumento = contactoCliente.trim() === '' ? '222222222' : contactoCliente; // Asumiendo que contactoCliente es el documento

        // Construir el objeto de datos a enviar. Se asegura de que los valores sean numéricos.
        const saleData = {
            detalle_ventas: detalle_ventas.map(item => ({
                producto_id: item.id,
                cantidad: parseInt(item.quantity),
                precio_unitario: parseFloat(item.precio_venta) // Asegura que el precio sea un número
            })),
            metodo_pago: metodo_pago,
            valor_total_venta: parseFloat(valor_total_venta), // *** CAMBIO: Asegura que sea un flotante
            impuestos: parseFloat(totalTaxes), // *** CAMBIO: Asegura que sea un flotante
            cliente_nombre: finalNombreCliente,
            cliente_documento: finalClienteDocumento,
        };

        try {
            const token = user?.token;
            if (!token) {
                setMessage('Error: No autenticado. Por favor, inicie sesión.');
                setMessageType('error');
                setLoading(false);
                return;
            }

            // *** CAMBIO: Imprimir el objeto de datos antes de enviar para depuración
            console.log('Datos de venta a enviar:', saleData);

            const response = await axios.post(API_SALES_URL, saleData, {
                headers: { 'x-auth-token': token }
            });

            // Almacenar los detalles completos de la venta para mostrar en la factura
            setLastSaleInvoiceDetails({
                // ERROR CORREGIDO: Usar response.data.comprobante, que es el valor generado en el backend
                comprobante: response.data.comprobante,
                total: formatCurrency(valor_total_venta),
                fecha: moment().format('DD/MM/YYYY HH:mm:ss'),
                vendedor: user?.user?.nombre_usuario || 'N/A',
                metodo_pago: metodo_pago,
                cliente: finalNombreCliente,
                contactoCliente: finalClienteDocumento,
                productos: detalle_ventas.map(item => ({
                    referencia_numero: item.referencia_numero,
                    color_nombre: item.color_nombre,
                    talla_numero: item.talla_numero,
                    quantity: item.quantity,
                    precio_venta: formatCurrency(item.precio_venta),
                    subtotalItem: formatCurrency(item.precio_venta * item.quantity)
                })),
                subtotalSinIva: formatCurrency(subtotalBeforeTaxes),
                ivaCalculado: formatCurrency(totalTaxes)
            });

            setMessage(`Venta #${response.data.comprobante} registrada exitosamente.`);
            setMessageType('success');

            // Limpiar carrito y campos del formulario de venta
            setdetalle_ventas([]);
            setvalor_total_venta(0);
            setTotalTaxes(0);
            setSubtotalBeforeTaxes(0);
            setNombreCliente('');
            setContactoCliente('');
            setmetodo_pago('efectivo'); // Resetear forma de pago

            setShowInvoiceModal(true); // Mostrar el modal de la factura

        } catch (error) {
            console.error('Error al realizar venta:', error);
            setMessage(error.response?.data?.msg || 'Error al registrar la venta.');
            setMessageType('error');
        } finally {
            setLoading(false);
            // El enfoque del input se maneja en el useEffect al cerrar el modal
        }
    };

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

    // Función para imprimir factura 
    const handlePrintInvoice = () => {
        if (invoicePrintRef.current) {
            const printContent = invoicePrintRef.current.innerHTML;
            const printWindow = window.open('', '_blank');
            printWindow.document.write('<html><head><title>Factura de Venta</title>');
            // Incluir estilos básicos para la impresión (ajustables)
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
        }
    };

    // Función para procesar la devolución
    const handleReturnSale = async () => {
        if (!returnComprobante) {
            setMessage('Por favor, ingrese un número de comprobante.');
            setMessageType('error');
            return;
        }
        const isConfirmed = window.confirm(
            `¿Está seguro de que desea devolver la venta con comprobante #${returnComprobante}?`);

        if (!isConfirmed) {
            // Si el usuario hace clic en 'Cancelar', la función se detiene aquí.
            // Es crucial que 'return' se ejecute inmediatamente.
            setShowReturnModal(false);
            setReturnComprobante('');
            setMessage('');
            return;
        }

        // Este bloque solo se ejecuta si el usuario hace clic en 'Aceptar'
        try {
            const token = user.token;
            const config = { headers: { Authorization: `Bearer ${token}` } };
            const res = await axios.post(`${API_SALES_URL}/return`, { comprobante: returnComprobante }, config);

            console.log('Devolución procesada:', res.data);
            setMessage(res.data.msg);
            setMessageType('success');

            setShowReturnModal(false);
            setReturnComprobante('');

        } catch (error) {
            console.error('Error al devolver la venta:', error.response ? error.response.data : error);
            setMessage('Error al devolver la venta: ' + (error.response?.data?.msg || error.message));
            setMessageType('error');
        }
    };

    const closeInvoiceModal = () => {
        setShowInvoiceModal(false);
        setLastSaleInvoiceDetails(null); // Limpiar detalles
        if (scanInputRef.current) {
            scanInputRef.current.focus(); // Re-enfocar el input de escaneo
        }
    };


    return (
        <div>
            <Navbar />
            <div className="container mt-5">
                <div className="card shadow mb-4">
                    <div className="card-header py-3">
                        <h6 className="m-0 font-weight-bold text-primary">Punto de Venta</h6>
                    </div>
                    <div className="card-body">
                        {message && <div className={getMessageStyle(messageType)}>{message}</div>}
                        <div className="mb-4">
                            <label htmlFor="scan-input" className="form-label">
                                <i className="fas fa-barcode"></i> Escanee el código o ingrese el serial/ID del producto:
                            </label>
                            <div className="input-group">
                                <input
                                    type="text"
                                    className="form-control"
                                    id="scan-input"
                                    placeholder="Serial o ID del producto..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    onKeyPress={handleScanOrSearchSubmit}
                                    ref={scanInputRef}
                                    autoFocus={!showInvoiceModal}
                                    disabled={loading || showInvoiceModal}
                                />
                                <button
                                    onClick={() => handleScanOrSearchSubmit({ key: 'Enter', preventDefault: () => { }, target: { value: searchTerm } })}
                                    className="btn btn-primary"
                                    disabled={loading || searchTerm.trim() === '' || showInvoiceModal}
                                >
                                    <i className="fas fa-plus"></i> Añadir
                                </button>
                                <button
                                    onClick={() => setShowReturnModal(true)}
                                    className="btn btn-danger"
                                    disabled={loading || showInvoiceModal}
                                >
                                    <i className="fas fa-undo-alt"></i> Devolver Venta
                                </button>
                            </div>
                        </div>

                        <div className="card shadow mb-4">
                            <div className="card-header py-3">
                                <h6 className="m-0 font-weight-bold text-primary">Ítems en Venta ({detalle_ventas.length})</h6>
                            </div>
                            <div className="card-body p-0">
                                <div className="table-responsive">
                                    <table className="table table-bordered table-striped" width="100%" cellSpacing="0">
                                        <thead>
                                            <tr>
                                                <th>Ref.</th>
                                                <th>Color</th>
                                                <th>Talla</th>
                                                <th>P. Unit.</th>
                                                <th>Cantidad</th>
                                                <th>Subtotal</th>
                                                <th>Acciones</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {detalle_ventas.length > 0 ? (
                                                detalle_ventas.map(item => (
                                                    <tr key={item.id}>
                                                        <td>{item.referencia_numero}</td>
                                                        <td>{item.color_nombre}</td>
                                                        <td>{item.talla_numero}</td>
                                                        <td>${formatCurrency(item.precio_venta)}</td>
                                                        <td className="text-center">
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                value={item.quantity}
                                                                onChange={(e) => handleQuantityChange(item.id, e.target.value)}
                                                                className="form-control-sm text-center"
                                                            />
                                                        </td>
                                                        <td>${formatCurrency(item.precio_venta * item.quantity)}</td>
                                                        <td>
                                                            <button
                                                                onClick={() => handleRemoveItem(item.id)}
                                                                className="btn btn-sm btn-danger"
                                                            >
                                                                <i className="fas fa-trash"></i> Eliminar
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan="7" className="text-center">No hay productos en el carrito.</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        <div className="row justify-content-end mb-4">
                            <div className="col-lg-6">
                                <div className="card shadow">
                                    <div className="card-body">
                                        <h6 className="m-0 font-weight-bold text-gray-800">Resumen de Venta</h6>
                                        <hr />
                                        <p className="d-flex justify-content-between">Subtotal (sin IVA): <strong>${formatCurrency(subtotalBeforeTaxes)}</strong></p>
                                        <p className="d-flex justify-content-between">IVA ({IMPUESTO_IVA_PERCENTAGE * 100}%): <strong>${formatCurrency(totalTaxes)}</strong></p>
                                        <h5 className="d-flex justify-content-between text-primary">Total a Pagar: <strong>${formatCurrency(valor_total_venta)}</strong></h5>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="row mb-4">
                            <div className="col-lg-6">
                                <h6 className="m-0 font-weight-bold text-primary mb-3">Información del Cliente</h6>
                                <div className="mb-3">
                                    <label htmlFor="nombre-cliente" className="form-label">Nombre del Cliente (Opcional):</label>
                                    <input
                                        type="text"
                                        id="cliente_nombre"
                                        placeholder="Nombre completo del cliente"
                                        value={nombreCliente}
                                        onChange={(e) => setNombreCliente(e.target.value)}
                                        className="form-control"
                                    />
                                </div>
                                <div className="mb-3">
                                    <label htmlFor="contacto-cliente" className="form-label">Documento/Contacto del Cliente (Opcional):</label>
                                    <input
                                        type="text"
                                        id="contacto-cliente"
                                        placeholder="Número de documento o contacto"
                                        value={contactoCliente}
                                        onChange={(e) => setContactoCliente(e.target.value)}
                                        className="form-control"
                                    />
                                </div>
                                <div className="mb-3">
                                    <label htmlFor="metodo_pago" className="form-label">Forma de Pago:</label>
                                    <select
                                        id="metodo_pago"
                                        value={metodo_pago}
                                        onChange={(e) => setmetodo_pago(e.target.value)}
                                        className="form-select"
                                    >
                                        <option value="efectivo">Efectivo</option>
                                        <option value="tarjeta">Tarjeta</option>
                                        <option value="billetera_virtual">Billetera Virtual</option>
                                        <option value="addi">Addi</option>
                                    </select>
                                </div>
                            </div>
                            <div className="col-lg-6 d-flex flex-column justify-content-end">
                                <div className="d-grid gap-2">
                                    <button
                                        onClick={handleProcessSale}
                                        className="btn btn-success btn-lg"
                                        disabled={loading || detalle_ventas.length === 0 || showInvoiceModal}
                                    >
                                        <i className="fas fa-money-check"></i> Realizar Venta
                                    </button>
                                    <button
                                        onClick={handlePrintInvoice}
                                        className="btn btn-secondary btn-lg"
                                        disabled={loading || detalle_ventas.length === 0 || showInvoiceModal}
                                    >
                                        <i className="fas fa-print"></i> Imprimir Factura
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal de Factura */}
            {showInvoiceModal && lastSaleInvoiceDetails && (
                <div className="modal fade show" style={{ display: 'block' }} tabIndex="-1">
                    <div className="modal-dialog modal-lg modal-dialog-scrollable">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">Factura de Venta</h5>
                                <button type="button" className="btn-close" onClick={closeInvoiceModal}></button>
                            </div>
                            <div className="modal-body" ref={invoicePrintRef}>
                                <div style={{ fontFamily: 'monospace', fontSize: '12px', lineHeight: '1.2' }}>
                                    <div style={{ textAlign: 'center', marginBottom: '8px' }}>
                                        <h5 style={{ margin: '0' }}>Tienda K-RRIYO'S</h5>
                                        <h6 style={{ margin: '0' }}>Carrera 5 # 7-11</h6>
                                        <p style={{ margin: '0' }}>Barrrio Centro - Piedecuesta</p>
                                        <p style={{ margin: '0' }}>302 334 9001</p>
                                        <p style={{ margin: '0' }}>318 312 3286</p>
                                    </div>
                                    <div style={{ borderTop: '1px dashed #000', borderBottom: '1px dashed #000', padding: '4px 0', margin: '8px 0' }}>
                                        <p style={{ margin: '0' }}><strong>FECHA:</strong> {lastSaleInvoiceDetails.fecha}</p>
                                        <p style={{ margin: '0' }}><strong>CLIENTE:</strong> {lastSaleInvoiceDetails.cliente}</p>
                                        <p style={{ margin: '0' }}><strong>NIT/CC:</strong> {lastSaleInvoiceDetails.contactoCliente}</p>
                                        <p style={{ margin: '0' }}><strong>CIUDAD:</strong> PIEDECUESTA</p>
                                    </div>
                                    <div style={{ marginTop: '8px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #000', paddingBottom: '4px', fontWeight: 'bold' }}>
                                            <div style={{ width: '20%' }}>CANT</div>
                                            <div style={{ width: '60%' }}>DESCRIPCION</div>
                                            <div style={{ width: '20%', textAlign: 'right' }}>TOTAL</div>
                                        </div>
                                        {lastSaleInvoiceDetails.productos.map((item, index) => (
                                            <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '4px' }} key={index}>
                                                <div style={{ width: '20%' }}>{item.quantity}</div>
                                                <div style={{ width: '60%' }}>
                                                    <span style={{ display: 'block' }}>{item.referencia_numero} ({item.color_nombre})</span>
                                                    <small style={{ display: 'block' }}>P. Unit: ${item.precio_venta}</small>
                                                </div>
                                                <div style={{ width: '20%', textAlign: 'right' }}>${item.subtotalItem}</div>
                                            </div>
                                        ))}
                                    </div>
                                    <div style={{ borderTop: '1px dashed #000', paddingTop: '8px', marginTop: '8px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <span>Subtotal (sin IVA):</span>
                                            <span>${lastSaleInvoiceDetails.subtotalSinIva}</span>
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <span>IVA ({IMPUESTO_IVA_PERCENTAGE * 100}%):</span>
                                            <span>${lastSaleInvoiceDetails.ivaCalculado}</span>
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '1.2em' }}>
                                            <span>TOTAL:</span>
                                            <span>${lastSaleInvoiceDetails.total}</span>
                                        </div>
                                    </div>
                                    <div style={{ borderTop: '1px dashed #000', paddingTop: '8px', marginTop: '8px' }}>
                                        <p style={{ margin: '0' }}><strong>FORMA DE PAGO:</strong></p>
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <p style={{ margin: '0' }}><strong>TIPO:</strong> {lastSaleInvoiceDetails.metodo_pago.replace(/_/g, ' ').toUpperCase()}</p>
                                            <p style={{ margin: '0' }}><strong>VALOR:</strong> ${lastSaleInvoiceDetails.total}</p>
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
                            <div className="modal-footer d-flex justify-content-center">
                                <button type="button" className="btn btn-secondary" onClick={closeInvoiceModal}>Cerrar</button>
                                <button type="button" className="btn btn-primary" onClick={handlePrintInvoice}>Imprimir Factura</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de Devolución */}
            {showReturnModal && (
                <div className="modal fade show" style={{ display: 'block' }} tabIndex="-1">
                    <div className="modal-dialog">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">Devolver Venta</h5>
                                <button type="button" className="btn-close" onClick={() => setShowReturnModal(false)}></button>
                            </div>
                            <div className="modal-body">
                                <p>Ingrese el número de comprobante de la venta a devolver.</p>
                                <input
                                    type="text"
                                    value={returnComprobante}
                                    onChange={(e) => setReturnComprobante(e.target.value)}
                                    className="form-control"
                                    placeholder="Número de Comprobante"
                                />
                            </div>
                            <div className="modal-footer">
                                <button
                                    onClick={() => {
                                        setShowReturnModal(false);
                                        setReturnComprobante('');
                                        setMessage('');
                                    }}
                                    className="btn btn-secondary"
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={handleReturnSale}
                                    className="btn btn-danger"
                                >
                                    Confirmar Devolución
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default VentaCalzado;