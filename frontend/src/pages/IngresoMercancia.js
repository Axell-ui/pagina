// frontend/src/pages/IngresoMercancia.js

import React, { useState, useRef, useEffect } from 'react'; // Added useCallback
import { QRCodeCanvas } from 'qrcode.react';
import Navbar from '../components/Navbar';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const API_PRODUCTS_URL = 'http://localhost:5000/api/products';

const IngresoMercancia = () => {
    const { user } = useAuth();

    // --- Estado para el formulario de NUEVA MERCANCÍA ---
    const initialNewProductFormState = {
        referencia_numero: '', // Ahora será un string para permitir ceros iniciales
        nombre: '', // Opcional
        talla_numero: '', // Obligatorio, como texto
        color_nombre: '',
        genero: '',
        precio_venta: '',
        cantidad_a_ingresar: '',
        n_vale: '',
        fecha_corte: '',
        observaciones: ''
    };
    const [newProductFormData, setNewProductFormData] = useState(initialNewProductFormState);
    const [newProductQrData, setNewProductQrData] = useState('');
    const [newProductSerialNumberDisplay, setNewProductSerialNumberDisplay] = useState('');
    const [newProductMessage, setNewProductMessage] = useState('');
    const [newProductMessageType, setNewProductMessageType] = useState('');
    const [newProductLoading, setNewProductLoading] = useState(false);

    // --- Estado para el formulario de AÑADIR A STOCK ---
    const [scanInput, setScanInput] = useState('');
    const [scannedProductForStock, setScannedProductForStock] = useState(null);
    const [quantityToAdd, setQuantityToAdd] = useState('');
    const [stockUpdateNVale, setStockUpdateNVale] = useState('');
    const [stockUpdateFechaCorte, setStockUpdateFechaCorte] = useState('');
    const [stockUpdateObservaciones, setStockUpdateObservaciones] = useState('');
    const [stockUpdateMessage, setStockUpdateMessage] = useState('');
    const [stockUpdateMessageType, setStockUpdateMessageType] = useState('');
    const [stockUpdateLoading, setStockUpdateLoading] = useState(false);

    const scanInputRef = useRef(null); // Ref para enfocar el input de escaneo de stock

    // Opciones para los select
    const generos = ['Masculino', 'Femenino', 'Unisex'];

    // --- useEffect para enfocar el input de escaneo al cargar la página ---
    useEffect(() => {
        if (scanInputRef.current) {
            scanInputRef.current.focus();
        }
    }, []); // Se ejecuta solo una vez al montar el componente

    // --- Handlers para el formulario de NUEVA MERCANCÍA ---
    const handleNewProductChange = (e) => {
        const { name, value } = e.target;
        setNewProductFormData(prevData => ({
            ...prevData,
            [name]: (name === 'cantidad_a_ingresar')
                ? parseInt(value) || (value === '0' ? 0 : '')
                : (name === 'precio_venta')
                    ? parseFloat(value) || ''
                    : value
        }));
    };

    const handleNewProductSubmit = async (e) => {
        e.preventDefault();
        setNewProductMessage('');
        setNewProductQrData('');
        setNewProductSerialNumberDisplay('');
        setNewProductLoading(true);
        setNewProductMessageType('');

        try {
            const token = user?.token;
            if (!token) {
                setNewProductMessage('Error: No autenticado. Por favor, inicie sesión.');
                setNewProductMessageType('error');
                setNewProductLoading(false);
                return;
            }

            // Parsear y validar talla_numero y referencia_numero
            const parsedTallaNumero = parseInt(newProductFormData.talla_numero);
            // Asegurarse de que referencia_numero se envíe como número si es un número, o mantener como string si tiene ceros iniciales y el backend lo maneja.
            // Para el backend actual, lo enviamos como número.
            const parsedReferenciaNumero = parseInt(newProductFormData.referencia_numero); 

            // Validación adicional para campos numéricos y obligatorios
            if (isNaN(parsedReferenciaNumero) || parsedReferenciaNumero <= 0 || 
                isNaN(newProductFormData.cantidad_a_ingresar) || newProductFormData.cantidad_a_ingresar <= 0 ||
                isNaN(newProductFormData.precio_venta) || newProductFormData.precio_venta <= 0 ||
                isNaN(parsedTallaNumero) || parsedTallaNumero <= 0 ||
                !newProductFormData.color_nombre || !newProductFormData.genero) {
                setNewProductMessage('Por favor, asegúrese de que todos los campos obligatorios (Referencia, Talla, Color, Género, Cantidad a Ingresar, Precio Venta) sean válidos y mayores a 0.');
                setNewProductMessageType('error');
                setNewProductLoading(false);
                return;
            }

            // Asegurarse de enviar talla_numero y referencia_numero como números al backend
            const dataToSend = {
                ...newProductFormData,
                referencia_numero: parsedReferenciaNumero, // Enviar como número
                talla_numero: parsedTallaNumero
            };

            const response = await axios.post(API_PRODUCTS_URL, dataToSend, {
                headers: { 'x-auth-token': token }
            });

            setNewProductMessage(response.data.msg);
            setNewProductMessageType('success');

            setNewProductQrData(response.data.product.url_qr);
            setNewProductSerialNumberDisplay(response.data.product.serial_number);

            setNewProductFormData(initialNewProductFormState); // Limpiar formulario

        } catch (error) {
            console.error('Error al ingresar nueva mercancía:', error);
            setNewProductMessage(error.response?.data?.msg || 'Error al procesar la solicitud de nueva mercancía.');
            setNewProductMessageType('error');
        } finally {
            setNewProductLoading(false);
        }
    };

    // --- Handlers para el formulario de AÑADIR A STOCK ---
    const handleScanInputKeyPress = async (e) => {
        if (e.key === 'Enter' && e.target.value.trim() !== '') {
            e.preventDefault();

            console.log("Valor escaneado recibido:", e.target.value);

            // Usar e.target.value directamente para evitar condiciones de carrera
            let searchTerm = e.target.value.trim();
            
            // Limpiar el input visualmente
            setScanInput('');

            // Intenta extraer el serial_number del formato especial del QR
            const qrMatch = searchTerm.match(/serial\?number\[Ñ\[(\d+)/);
            if (qrMatch && qrMatch[1]) {
                searchTerm = qrMatch[1];
                console.log("Serial extraído del QR:", searchTerm);
            } else {
                // Si no es el formato especial, intenta parsear como JSON
                try {
                    const productData = JSON.parse(searchTerm);
                    console.log("Datos parseados del JSON:", productData);
                    if (productData && productData.serial_number) {
                        searchTerm = productData.serial_number.toString();
                    }
                } catch (jsonError) {
                    // Si falla, se asume que es un serial plano
                    console.log("No se pudo parsear como JSON ni formato especial, usando valor como serial plano.");
                }
            }

            console.log("Término de búsqueda final:", searchTerm);

            // Ahora, usa el término de búsqueda extraído para encontrar el producto
            setStockUpdateMessage('');
            setStockUpdateMessageType('');
            setScannedProductForStock(null);
            try {
                const token = user?.token;
                if (!token) {
                    setStockUpdateMessage('Error: No autenticado. Por favor, inicie sesión.');
                    setStockUpdateMessageType('error');
                    return;
                }

                // Usa el searchTerm unificado y limpio para consultar la API
                const response = await axios.get(`${API_PRODUCTS_URL}/${searchTerm}`, {
                    headers: { 'x-auth-token': token }
                });
                setScannedProductForStock(response.data);
                setStockUpdateMessage(`Producto encontrado: ${response.data.referencia_numero} - ${response.data.color_nombre} - Talla: ${response.data.talla_numero} (Stock actual: ${response.data.stock})`);
                setStockUpdateMessageType('success');

            } catch (error) {
                console.error('Error al buscar producto por serial/QR:', error);
                setStockUpdateMessage(error.response?.data?.msg || 'Producto no encontrado. Verifique el serial/referencia.');
                setScannedProductForStock(null);
            }
        }
    };

    const handleAddStockSubmit = async (e) => {
        e.preventDefault();
        setStockUpdateMessage('');
        setStockUpdateMessageType('');
        setStockUpdateLoading(true);

        if (!scannedProductForStock) {
            setStockUpdateMessage('Primero escanee o busque un producto para añadir stock.');
            setStockUpdateMessageType('error');
            setStockUpdateLoading(false);
            return;
        }

        if (isNaN(quantityToAdd) || parseInt(quantityToAdd) <= 0) {
            setStockUpdateMessage('Por favor, ingrese una cantidad válida y mayor a 0.');
            setStockUpdateMessageType('error');
            setStockUpdateLoading(false);
            return;
        }

        try {
            const token = user?.token;
            if (!token) {
                setStockUpdateMessage('Error: No autenticado. Por favor, inicie sesión.');
                setStockUpdateMessageType('error');
                setStockUpdateLoading(false);
                return;
            }

            const dataToSend = {
                id: scannedProductForStock.id, // <-- CORRECCIÓN AQUÍ: Cambiado de 'productId' a 'id'
                cantidad_a_ingresar: parseInt(quantityToAdd),
                n_vale: stockUpdateNVale || null,
                fecha_corte: stockUpdateFechaCorte || null,
                observaciones: stockUpdateObservaciones || null
            };

            const response = await axios.put(`${API_PRODUCTS_URL}/add-stock`, dataToSend, {
                headers: { 'x-auth-token': token }
            });

            setStockUpdateMessage(response.data.msg);
            setStockUpdateMessageType('success');
            // Actualizar stock en la UI de scannedProductForStock
            setScannedProductForStock(prev => ({ ...prev, stock: response.data.product.stock })); // Usar response.data.product.stock
            setQuantityToAdd('');
            setStockUpdateNVale('');
            setStockUpdateFechaCorte('');
            setStockUpdateObservaciones('');

            if (scanInputRef.current) {
                scanInputRef.current.focus(); // Re-enfocar el input para el siguiente escaneo
            }

        } catch (error) {
            console.error('Error al añadir stock:', error);
            setStockUpdateMessage(error.response?.data?.msg || 'Error al añadir stock.');
            setStockUpdateMessageType('error');
        } finally {
            setStockUpdateLoading(false);
        }
    };

    // --- Estilos para los mensajes ---
    const getMessageStyle = (type) => {
        switch (type) {
            case 'success':
                return { color: 'green', fontWeight: 'bold', textAlign: 'center', backgroundColor: '#e6ffe6', padding: '10px', borderRadius: '5px' };
            case 'warning':
                return { color: 'orange', fontWeight: 'bold', textAlign: 'center', backgroundColor: '#fffbe6', padding: '10px', borderRadius: '5px' };
            case 'error':
                return { color: 'red', fontWeight: 'bold', textAlign: 'center', backgroundColor: '#ffe6e6', padding: '10px', borderRadius: '5px' };
            case 'info':
                return { color: 'blue', fontWeight: 'bold', textAlign: 'center', backgroundColor: '#e6f7ff', padding: '10px', borderRadius: '5px' };
            default:
                return {};
        }
    };

    return (
        <div>
            <Navbar />
            <div style={{ padding: '20px', maxWidth: '1000px', margin: '20px auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px' }}>

                {/* --- SECCIÓN: INGRESAR NUEVA MERCANCÍA --- */}
                <div style={sectionStyle}>
                    <h2>Ingresar Nueva Mercancía</h2>
                    {newProductMessage && (
                        <p style={getMessageStyle(newProductMessageType)}>
                            {newProductMessage}
                        </p>
                    )}
                    {newProductLoading && <p style={{ textAlign: 'center', color: '#007bff' }}>Procesando...</p>}

                    <form onSubmit={handleNewProductSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                        <div>
                            <label htmlFor="new_referencia_numero">Referencia (Permite ceros iniciales):</label>
                            {/* CAMBIO: Input de texto para la referencia */}
                            <input
                                type="text"
                                id="new_referencia_numero"
                                name="referencia_numero"
                                value={newProductFormData.referencia_numero}
                                onChange={handleNewProductChange}
                                required
                                style={inputStyle}
                                placeholder="Ej: 00123, 456"
                            />
                        </div>
                        <div>
                            <label htmlFor="new_nombre">Nombre (Opcional):</label>
                            <input type="text" id="new_nombre" name="nombre" value={newProductFormData.nombre} onChange={handleNewProductChange} style={inputStyle} />
                        </div>
                        <div>
                            <label htmlFor="new_talla_numero">Talla (Número):</label>
                            <input
                                type="text"
                                id="new_talla_numero"
                                name="talla_numero"
                                value={newProductFormData.talla_numero}
                                onChange={handleNewProductChange}
                                required
                                style={inputStyle}
                                placeholder="Ej: 38, S, M, L"
                            />
                        </div>
                        <div>
                            <label htmlFor="new_color_nombre">Color (String):</label>
                            <input type="text" id="new_color_nombre" name="color_nombre" value={newProductFormData.color_nombre} onChange={handleNewProductChange} required style={inputStyle} />
                        </div>
                        <div>
                            <label htmlFor="new_genero">Género:</label>
                            <select id="new_genero" name="genero" value={newProductFormData.genero} onChange={handleNewProductChange} required style={inputStyle}>
                                <option value="">Seleccione...</option>
                                {generos.map(gen => (
                                    <option key={gen} value={gen.toLowerCase()}>{gen}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="new_precio_venta">Precio de Venta:</label>
                            <input type="number" id="new_precio_venta" name="precio_venta" step="0.01" value={newProductFormData.precio_venta} onChange={handleNewProductChange} required style={inputStyle} />
                        </div>
                        <div>
                            <label htmlFor="new_cantidad_a_ingresar">Cantidad a Ingresar:</label>
                            <input type="number" id="new_cantidad_a_ingresar" name="cantidad_a_ingresar" value={newProductFormData.cantidad_a_ingresar} onChange={handleNewProductChange} required style={inputStyle} />
                        </div>
                        <div>
                            <label htmlFor="new_n_vale">N. Vale:</label>
                            <input type="text" id="new_n_vale" name="n_vale" value={newProductFormData.n_vale} onChange={handleNewProductChange} style={inputStyle} />
                        </div>
                        <div>
                            <label htmlFor="new_fecha_corte">Fecha de Corte:</label>
                            <input type="date" id="new_fecha_corte" name="fecha_corte" value={newProductFormData.fecha_corte} onChange={handleNewProductChange} style={inputStyle} />
                        </div>
                        <div>
                            <label htmlFor="new_observaciones">Observaciones:</label>
                            <textarea id="new_observaciones" name="observaciones" value={newProductFormData.observaciones} onChange={handleNewProductChange} style={inputStyle}></textarea>
                        </div>
                        <button type="submit" disabled={newProductLoading} style={buttonStyle}>
                            {newProductLoading ? 'Creando...' : 'Crear Nuevo Producto'}
                        </button>
                    </form>

                    {newProductQrData && (
                        <div style={{
                            width: '55mm',
                            height: '40mm',
                            padding: '2mm',
                            border: '1px solid #ddd', // Borde para visualizar la etiqueta
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'center', // Centra verticalmente
                            alignItems: 'center',     // Centra horizontalmente
                            boxSizing: 'border-box',
                            marginTop: '20px'
                        }}>
                            <QRCodeCanvas 
                                value={newProductQrData} 
                                size={120} // Aprox 26.5mm, para que encaje bien
                                level={"H"} 
                                includeMargin={true} 
                            />
                            {newProductSerialNumberDisplay && (
                                <p style={{ 
                                    margin: 0, 
                                    marginTop: '2mm', // Espacio entre QR y serial
                                    fontSize: '10px', 
                                    fontWeight: 'bold', 
                                    textAlign: 'center' 
                                }}>
                                    Serial: {newProductSerialNumberDisplay}
                                </p>
                            )}
                        </div>
                    )}
                </div>

                {/* --- SECCIÓN: AÑADIR A STOCK --- */}
                <div style={sectionStyle}>
                    <h2>Añadir a Stock Existente</h2>
                    {stockUpdateMessage && (
                        <p style={getMessageStyle(stockUpdateMessageType)}>
                            {stockUpdateMessage}
                        </p>
                    )}
                    {stockUpdateLoading && <p style={{ textAlign: 'center', color: '#007bff' }}>Procesando...</p>}

                    <div style={{ marginBottom: '20px' }}>
                        <label htmlFor="scanInput" style={labelStyle}>Escanear QR o Ingresar Serial/ID:</label>
                        <input
                            type="text"
                            id="scanInput"
                            value={scanInput}
                            onChange={(e) => setScanInput(e.target.value)}
                            onKeyPress={handleScanInputKeyPress}
                            ref={scanInputRef}
                            autoFocus
                            placeholder="Serial, ID o escanee QR..."
                            style={inputStyle}
                        />
                    </div>

                    {scannedProductForStock && (
                        <div style={{ marginBottom: '20px', padding: '15px', border: '1px solid #b8daff', borderRadius: '8px', backgroundColor: '#e0f2ff' }}>
                            <h4 style={{ marginTop: '0' }}>Producto Encontrado:</h4>
                            <p><strong>ID:</strong> {scannedProductForStock.id}</p>
                            <p><strong>Referencia:</strong> {scannedProductForStock.referencia_numero}</p>
                            <p><strong>Nombre:</strong> {scannedProductForStock.nombre || 'N/A'}</p>
                            <p><strong>Color:</strong> {scannedProductForStock.color_nombre}</p>
                            <p><strong>Género:</strong> {scannedProductForStock.genero}</p>
                            <p><strong>Talla:</strong> {scannedProductForStock.talla_numero}</p>
                            <p><strong>Serial:</strong> {scannedProductForStock.serial_number}</p>
                            <p><strong>Stock Actual:</strong> {scannedProductForStock.stock}</p>
                            <p><strong>Precio Venta:</strong> ${parseFloat(scannedProductForStock.precio_venta).toFixed(2)}</p>
                        </div>
                    )}

                    {scannedProductForStock && (
                        <form onSubmit={handleAddStockSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                            <div>
                                <label htmlFor="quantityToAdd" style={labelStyle}>Cantidad a Añadir:</label>
                                <input
                                    type="number"
                                    id="quantityToAdd"
                                    value={quantityToAdd}
                                    onChange={(e) => setQuantityToAdd(e.target.value)}
                                    min="1"
                                    required
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label htmlFor="stockUpdateNVale" style={labelStyle}>N. Vale:</label>
                                <input type="text" id="stockUpdateNVale" value={stockUpdateNVale} onChange={(e) => setStockUpdateNVale(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <label htmlFor="stockUpdateFechaCorte" style={labelStyle}>Fecha de Corte:</label>
                                <input type="date" id="stockUpdateFechaCorte" value={stockUpdateFechaCorte} onChange={(e) => setStockUpdateFechaCorte(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <label htmlFor="stockUpdateObservaciones" style={labelStyle}>Observaciones:</label>
                                <textarea id="stockUpdateObservaciones" value={stockUpdateObservaciones} onChange={(e) => setStockUpdateObservaciones(e.target.value)} style={inputStyle}></textarea>
                            </div>
                            <button type="submit" disabled={stockUpdateLoading} style={buttonStyle}>
                                {stockUpdateLoading ? 'Añadiendo...' : 'Añadir Stock'}
                            </button>
                        </form>
                    )}
                </div>
            </div>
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

// Estilos compartidos
const sectionStyle = {
    padding: '20px',
    border: '1px solid #ddd',
    borderRadius: '8px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
    backgroundColor: '#fff'
};

const labelStyle = {
    display: 'block',
    marginBottom: '5px',
    fontWeight: 'bold',
    color: '#333'
};

const inputStyle = {
    width: '100%',
    padding: '10px',
    border: '1px solid #ccc',
    borderRadius: '5px',
    boxSizing: 'border-box'
};

const buttonStyle = {
    padding: '12px 20px',
    backgroundColor: '#007bff',
    color: 'white',
    border: 'none',
    borderRadius: '5px',
    cursor: 'pointer',
    fontSize: '1em',
    fontWeight: 'bold',
    opacity: 'disabled' ? 0.7 : 1
};

export default IngresoMercancia;