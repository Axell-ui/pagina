// frontend/src/pages/VerGestionarProductos.js

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Navbar from '../components/Navbar';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { QRCodeCanvas } from 'qrcode.react'; // Para mostrar el QR en la tabla/modal

const API_PRODUCTS_URL = 'http://localhost:5000/api/products';

const VerGestionarProductos = () => {
    const { user } = useAuth();
    const [products, setProducts] = useState([]);
    const [filteredProducts, setFilteredProducts] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('referencia'); // 'referencia', 'cantidad', 'talla', 'todos'
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');
    const [messageType, setMessageType] = useState('');

    // Estado para el modal del QR
    const [showQrModal, setShowQrModal] = useState(false);
    const [currentQrData, setCurrentQrData] = useState('');
    const [currentSerialNumber, setCurrentSerialNumber] = useState('');
    const [currentProductToPrint, setCurrentProductToPrint] = useState(null);
    const qrCodeRef = useRef(null); // Referencia para el elemento que contiene el QR para imprimir

    // Estado para el producto escaneado/buscado individualmente
    const [scannedSingleProduct, setScannedSingleProduct] = useState(null);
    const searchInputRef = useRef(null); // Ref para el input de búsqueda/escaneo

    // Función para obtener productos (envuelta en useCallback)
    const fetchProducts = useCallback(async () => {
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
            const response = await axios.get(API_PRODUCTS_URL, {
                headers: { 'x-auth-token': token }
            });
            setProducts(response.data);
            setFilteredProducts(response.data); // Inicialmente, todos los productos están filtrados
            setLoading(false);
        } catch (error) {
            console.error('Error al obtener productos:', error);
            setMessage('Error al cargar productos.');
            setMessageType('error');
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        if (user) {
            fetchProducts();
        }
    }, [user, fetchProducts]); // Dependencia fetchProducts ahora es estable

    // Enfocar el input de búsqueda al cargar la página o cuando se limpia el searchTerm
    useEffect(() => {
        if (searchInputRef.current) {
            searchInputRef.current.focus();
        }
    }, [searchTerm]); // Re-enfocar cuando searchTerm cambia (ej. se limpia después de un escaneo)


    // Maneja el cambio de texto en el input de búsqueda (filtro local)
    const handleSearchChange = (e) => {
        const term = e.target.value; // No toLowerCase() aquí, se hace en la lógica de filtrado
        setSearchTerm(term);
        // Limpiar el producto escaneado individual si el usuario está escribiendo
        setScannedSingleProduct(null);

        // Filtrar los productos localmente para la tabla
        const lowerCaseTerm = term.toLowerCase();
        const filtered = products.filter(product => {
            const referencia = product.referencia_numero ? product.referencia_numero.toString() : '';
            const serial = product.serial_number ? product.serial_number.toLowerCase() : '';
            const talla = product.talla_numero ? product.talla_numero.toString() : ''; // Asegurarse de que exista
            const color = product.color_nombre ? product.color_nombre.toLowerCase() : '';
            const genero = product.genero ? product.genero.toLowerCase() : '';
            const nombre = product.nombre ? product.nombre.toLowerCase() : ''; // Asegurarse de que 'nombre' exista

            if (filterType === 'referencia') {
                return referencia.includes(lowerCaseTerm) || serial.includes(lowerCaseTerm);
            } else if (filterType === 'cantidad') {
                return product.stock.toString().includes(lowerCaseTerm);
            } else if (filterType === 'talla') {
                return talla.includes(lowerCaseTerm);
            } else if (filterType === 'todos') { // Nuevo tipo de filtro para buscar en todos los campos
                return referencia.includes(lowerCaseTerm) ||
                       serial.includes(lowerCaseTerm) ||
                       talla.includes(lowerCaseTerm) ||
                       color.includes(lowerCaseTerm) ||
                       genero.includes(lowerCaseTerm) ||
                       nombre.includes(lowerCaseTerm);
            }
            return true; // No filter if type is not selected
        });
        setFilteredProducts(filtered);
    };

    // Maneja el envío del formulario de búsqueda/escaneo (al presionar Enter)
    const handleScanOrSearchSubmit = async (e) => {
        if (e.key === 'Enter' && searchTerm.trim() !== '') {
            e.preventDefault(); // Prevenir el envío del formulario si está dentro de uno
            setMessage('');
            setMessageType('');
            setLoading(true); // Usar el loading general para la búsqueda
            setScannedSingleProduct(null); // Limpiar cualquier producto escaneado previamente

            try {
                const token = user?.token;
                if (!token) {
                    setMessage('Error: No autenticado. Por favor, inicie sesión.');
                    setMessageType('error');
                    setLoading(false);
                    return;
                }

                // Buscar el producto exacto por serial o ID
                const response = await axios.get(`${API_PRODUCTS_URL}/${searchTerm.trim()}`, {
                    headers: { 'x-auth-token': token }
                });

                setScannedSingleProduct(response.data); // Almacenar el producto encontrado
                setMessage(`Producto encontrado: ${response.data.referencia_numero} - ${response.data.color_nombre} - Talla: ${response.data.talla_numero}`);
                setMessageType('success');
                setSearchTerm(''); // Limpiar el input después de un escaneo/búsqueda exitosa
                setFilteredProducts([response.data]); // Opcional: mostrar solo este producto en la tabla también

            } catch (error) {
                console.error('Error al escanear/buscar producto:', error);
                setMessage(error.response?.data?.msg || 'Producto no encontrado o error al buscar.');
                setMessageType('error');
                setScannedSingleProduct(null); // Asegurarse de que no haya producto mostrado
                setSearchTerm(''); // Limpiar el input incluso si hay error
                setFilteredProducts(products); // Volver a mostrar todos los productos en la tabla si no se encuentra
            } finally {
                setLoading(false);
                if (searchInputRef.current) {
                    searchInputRef.current.focus(); // Re-enfocar el input para el siguiente escaneo
                }
            }
        }
    };


    const handleShowQr = (product) => {
        setCurrentQrData(product.url_qr);
        setCurrentSerialNumber(product.serial_number);
        setCurrentProductToPrint(product); // Set the full product object
        setShowQrModal(true);
    };

    // FUNCIÓN DE IMPRESIÓN DEL QR MODIFICADA PARA PRODUCCIÓN
    const handlePrintQr = () => {
        if (qrCodeRef.current && currentProductToPrint) {
            const canvasElement = qrCodeRef.current.querySelector('canvas');
            if (canvasElement) {
                const qrImage = canvasElement.toDataURL('image/png');
                const product = currentProductToPrint;
    
                const iframe = document.createElement('iframe');
                iframe.style.position = 'absolute';
                iframe.style.width = '0';
                iframe.style.height = '0';
                iframe.style.border = 'none';
                document.body.appendChild(iframe);
    
                const printDoc = iframe.contentWindow.document;
                printDoc.open();
                printDoc.write('<html><head><title>Etiqueta de Producto</title>');
                printDoc.write('<style>');
                printDoc.write(`
                    @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;700&display=swap');
                    @page { size: 55mm 40mm; margin: 0; }
                    body {
                        margin: 2mm;
                        padding: 0;
                        width: calc(55mm - 4mm);
                        height: calc(40mm - 4mm);
                        box-sizing: border-box;
                        font-family: 'Roboto', sans-serif;
                        display: flex;
                        flex-direction: column;
                        justify-content: center;
                        align-items: center;
                        text-align: center;
                        overflow: hidden;
                    }
                    img {
                        max-width: 80%;
                        max-height: 70%;
                        object-fit: contain;
                    }
                    p {
                        font-size: 0.8em;
                        font-weight: bold;
                        margin-top: 2mm;
                        word-break: break-all;
                    }
                    @media print { body { -webkit-print-color-adjust: exact; } }
                `);
                printDoc.write('</style></head><body>');
                printDoc.write(`<img src="${qrImage}" alt="Código QR">`);
                if (product.serial_number) {
                    printDoc.write(`<p>${product.serial_number}</p>`);
                }
                printDoc.write('</body></html>');
                printDoc.close();
    
                // Añadir un timeout para dar tiempo a renderizar la imagen antes de imprimir
                setTimeout(() => {
                    iframe.contentWindow.focus();
                    iframe.contentWindow.print();
                    // Eliminar el iframe después de un tiempo
                    setTimeout(() => {
                        document.body.removeChild(iframe);
                    }, 500);
                }, 250);
    
            } else {
                setMessage('Error: No se encontró el elemento canvas del QR para imprimir.');
                setMessageType('error');
            }
        }
    };

    // New function: handleDeleteProduct
    const handleDeleteProduct = useCallback(async (productId) => {
        if (!window.confirm('¿Está seguro de que desea eliminar este producto? Esta acción es irreversible.')) {
            return;
        }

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

            await axios.delete(`${API_PRODUCTS_URL}/${productId}`, {
                headers: { 'x-auth-token': token }
            });

            // Actualizar la lista de productos después de la eliminación
            setProducts(prevProducts => prevProducts.filter(p => p.id !== productId));
            setFilteredProducts(prevFilteredProducts => prevFilteredProducts.filter(p => p.id !== productId));
            setMessage('Producto eliminado exitosamente.');
            setMessageType('success');
        } catch (error) {
            console.error('Error al eliminar producto:', error);
            setMessage(error.response?.data?.msg || 'Error al eliminar el producto.');
            setMessageType('error');
        } finally {
            setLoading(false);
        }
    }, [user]); // Dependency array for useCallback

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

    return (
        <div>
            <Navbar />
            <div style={{ padding: '20px', maxWidth: '1200px', margin: '20px auto', border: '1px solid #ddd', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                <h2>Inventario de Productos</h2>
                <div style={{ marginBottom: '20px', display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <select
                        value={filterType}
                        onChange={(e) => {
                            setFilterType(e.target.value);
                            setSearchTerm(''); // Limpiar el término de búsqueda al cambiar el tipo de filtro
                            setFilteredProducts(products); // Restablecer la tabla completa
                            setScannedSingleProduct(null); // Limpiar producto escaneado
                            if (searchInputRef.current) {
                                searchInputRef.current.focus();
                            }
                        }}
                        style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
                    >
                        <option value="referencia">Filtrar por Referencia/Serial</option>
                        <option value="cantidad">Filtrar por Cantidad (Stock)</option>
                        <option value="talla">Filtrar por Talla</option>
                        <option value="todos">Buscar en Todos los Campos</option> {/* Nuevo filtro */}
                    </select>
                    <input
                        type="text"
                        placeholder={`Buscar por ${filterType === 'referencia' ? 'referencia o serial...' : filterType === 'cantidad' ? 'cantidad (stock)...' : filterType === 'talla' ? 'talla...' : 'todos los campos...'}`}
                        value={searchTerm}
                        onChange={handleSearchChange}
                        onKeyPress={handleScanOrSearchSubmit} // Manejar Enter para búsqueda/escaneo exacto
                        ref={searchInputRef} // Asignar la referencia al input
                        autoFocus // Enfocar automáticamente
                        style={{ flexGrow: 1, padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
                    />
                </div>

                {loading && <p style={{ textAlign: 'center', color: '#007bff' }}>Cargando productos...</p>}
                {message && <p style={getMessageStyle(messageType)}>{message}</p>}

                {/* Sección para mostrar el producto escaneado individualmente */}
                {scannedSingleProduct && (
                    <div style={{ marginBottom: '20px', padding: '15px', border: '1px solid #28a745', borderRadius: '8px', backgroundColor: '#e6ffe6' }}>
                        <h3 style={{ marginTop: '0', color: '#28a745' }}>Detalles del Producto Escaneado:</h3>
                        <p><strong>ID:</strong> {scannedSingleProduct.id}</p>
                        <p><strong>Referencia:</strong> {scannedSingleProduct.referencia_numero}</p>
                        <p><strong>Nombre:</strong> {scannedSingleProduct.nombre || 'N/A'}</p>
                        <p><strong>Color:</strong> {scannedSingleProduct.color_nombre}</p>
                        <p><strong>Género:</strong> {scannedSingleProduct.genero}</p>
                        <p><strong>Talla:</strong> {scannedSingleProduct.talla_numero}</p>
                        <p><strong>Precio Venta:</strong> ${parseFloat(scannedSingleProduct.precio_venta).toFixed(2)}</p>
                        <p><strong>Stock Actual:</strong> {scannedSingleProduct.stock}</p>
                        <p><strong>Serial:</strong> {scannedSingleProduct.serial_number}</p>
                        <button
                            onClick={() => setScannedSingleProduct(null)}
                            style={{ padding: '8px 15px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', marginTop: '10px' }}
                        >
                            Limpiar Detalles
                        </button>
                    </div>
                )}

                <div style={{ maxHeight: '600px', overflowY: 'auto', border: '1px solid #eee', borderRadius: '4px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead>
                            <tr style={{ backgroundColor: '#f2f2f2' }}>
                                <th style={tableHeaderStyle}>Referencia</th><th style={tableHeaderStyle}>Nombre</th><th style={tableHeaderStyle}>Color</th><th style={tableHeaderStyle}>Género</th><th style={tableHeaderStyle}>Talla</th><th style={tableHeaderStyle}>Precio Venta</th><th style={tableHeaderStyle}>Stock</th><th style={tableHeaderStyle}>Serial</th><th style={tableHeaderStyle}>QR</th><th style={tableHeaderStyle}>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredProducts.length > 0 ? (
                                filteredProducts.map(product => (
                                    <tr key={product.id} style={{ borderBottom: '1px solid #eee' }}>
                                        <td style={tableCellStyle}>{product.referencia_numero}</td>
                                        <td style={tableCellStyle}>{product.nombre || 'N/A'}</td>
                                        <td style={tableCellStyle}>{product.color_nombre}</td>
                                        <td style={tableCellStyle}>{product.genero}</td>
                                        <td style={tableCellStyle}>{product.talla_numero}</td>
                                        <td style={tableCellStyle}>${parseFloat(product.precio_venta).toFixed(2)}</td>
                                        <td style={tableCellStyle}>{product.stock}</td>
                                        <td style={tableCellStyle}>{product.serial_number}</td>
                                        <td style={tableCellStyle}>
                                            <button
                                                onClick={() => handleShowQr(product)}
                                                style={{ padding: '5px 10px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                                            >
                                                Ver QR
                                            </button>
                                        </td>
                                        <td style={tableCellStyle}> {/* New */}
                                            <button
                                                onClick={() => handleDeleteProduct(product.id)}
                                                style={{ padding: '5px 10px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                                            >
                                                Eliminar
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="9" style={{ textAlign: 'center', padding: '10px' }}>No se encontraron productos.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal para mostrar el Código QR */}
            {showQrModal && (
                <div style={modalOverlayStyle}>
                    <div style={modalContentStyle}>
                        <button onClick={() => setShowQrModal(false)} style={closeButtonStyle}>X</button>
                        <h3>Código QR del Producto</h3>
                        <div ref={qrCodeRef} style={{ padding: '10px' }}>
                            {currentQrData && (
                                <QRCodeCanvas value={currentQrData} size={256} level="H" includeMargin={true} />
                            )}
                            {currentSerialNumber && (
                                <p style={{ marginTop: '10px', fontSize: '1.5em', fontWeight: 'bold' }}>
                                    Serial: {currentSerialNumber}
                                </p>
                            )}
                        </div>
                        <button
                            onClick={handlePrintQr}
                            style={{ padding: '10px 20px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', marginTop: '20px' }}
                        >
                            Imprimir QR
                        </button>
                    </div>
                </div>
            )}

            {/* Estilos básicos para la tabla y el modal */}
            <style>{`
                input[type="text"],
                input[type="number"],
                textarea,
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

// Estilos para la tabla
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

// Estilos para el modal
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
    zIndex: 1000
};

const modalContentStyle = {
    backgroundColor: 'white',
    padding: '30px',
    borderRadius: '10px',
    boxShadow: '0 4px 8px rgba(0, 0, 0, 0.2)',
    textAlign: 'center',
    position: 'relative',
    maxWidth: '90%',
    maxHeight: '90%',
    overflowY: 'auto'
};

const closeButtonStyle = {
    position: 'absolute',
    top: '10px',
    right: '10px',
    background: 'none',
    border: 'none',
    fontSize: '1.5em',
    cursor: 'pointer',
    color: '#333'
};

export default VerGestionarProductos;
