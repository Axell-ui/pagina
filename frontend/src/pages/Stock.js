import React, { useState, useEffect, useRef, useCallback } from 'react';
import Navbar from '../components/Navbar';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { QRCodeCanvas } from 'qrcode.react';

const API_PRODUCTS_URL = 'http://localhost:5000/api/products';

const Stock = () => {
    const { user } = useAuth();
    const [products, setProducts] = useState([]);
    const [filteredProducts, setFilteredProducts] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');
    const [messageType, setMessageType] = useState('');

    const [showQrModal, setShowQrModal] = useState(false);
    const [currentQrData, setCurrentQrData] = useState('');
    const [currentSerialNumber, setCurrentSerialNumber] = useState('');
    const [currentProductToPrint, setCurrentProductToPrint] = useState(null);
    const qrCodeRef = useRef(null);

    const searchInputRef = useRef(null);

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
            setFilteredProducts(response.data); // Mostrar todos inicialmente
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
    }, [user, fetchProducts]);

    useEffect(() => {
        if (searchInputRef.current) {
            searchInputRef.current.focus();
        }
    }, [searchTerm]);

    const handleSearchChange = (e) => {
        const term = e.target.value.toLowerCase();
        setSearchTerm(term);

        const filtered = products.filter(product => {
            const referencia = product.referencia_numero ? product.referencia_numero.toString().toLowerCase() : '';
            return referencia.includes(term);
        });
        setFilteredProducts(filtered);
    };

    const handleShowQr = (product) => {
        setCurrentQrData(product.url_qr);
        setCurrentSerialNumber(product.serial_number);
        setCurrentProductToPrint(product);
        setShowQrModal(true);
    };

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
    
                setTimeout(() => {
                    iframe.contentWindow.focus();
                    iframe.contentWindow.print();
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
    }, [user]);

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
                <h2>Inventario de Stock</h2>
                <div style={{ marginBottom: '20px', display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <input
                        type="text"
                        placeholder="Buscar por número de referencia..."
                        value={searchTerm}
                        onChange={handleSearchChange}
                        ref={searchInputRef}
                        autoFocus
                        style={{ flexGrow: 1, padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
                    />
                </div>

                {loading && <p style={{ textAlign: 'center', color: '#007bff' }}>Cargando productos...</p>}
                {message && <p style={getMessageStyle(messageType)}>{message}</p>}

                <div style={{ maxHeight: '600px', overflowY: 'auto', border: '1px solid #eee', borderRadius: '4px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead>
                            <tr style={{ backgroundColor: '#f2f2f2' }}>
                                <th style={tableHeaderStyle}>Talla</th>
                                <th style={tableHeaderStyle}>Stock</th>
                                <th style={tableHeaderStyle}>Color</th>
                                <th style={tableHeaderStyle}>Nombre</th>
                                <th style={tableHeaderStyle}>Género</th>
                                <th style={tableHeaderStyle}>QR</th>
                                <th style={tableHeaderStyle}>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredProducts.length > 0 ? (
                                filteredProducts.map(product => (
                                    <tr key={product.id} style={{ borderBottom: '1px solid #eee' }}>
                                        <td style={tableCellStyle}>{product.talla_numero}</td>
                                        <td style={tableCellStyle}>{product.stock}</td>
                                        <td style={tableCellStyle}>{product.color_nombre}</td>
                                        <td style={tableCellStyle}>{product.nombre || 'N/A'}</td>
                                        <td style={tableCellStyle}>{product.genero}</td>
                                        <td style={tableCellStyle}>
                                            <button
                                                onClick={() => handleShowQr(product)}
                                                style={{ padding: '5px 10px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                                            >
                                                Ver QR
                                            </button>
                                        </td>
                                        <td style={tableCellStyle}>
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
                                    <td colSpan="7" style={{ textAlign: 'center', padding: '10px' }}>No se encontraron productos.</td>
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

export default Stock;