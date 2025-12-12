// backend/src/controllers/userController.js
const { pool } = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken'); // Aunque no se usa directamente en este controlador, es una dependencia común de auth

// Crear un nuevo usuario (cajero)
exports.createUser = async (req, res) => {
    const { nombre_usuario, password } = req.body;

    if (!nombre_usuario || !password) {
        return res.status(400).json({ msg: 'Por favor, ingrese nombre de usuario y contraseña.' });
    }

    try {
        let [users] = await pool.query('SELECT * FROM usuarios WHERE nombre_usuario = ?', [nombre_usuario]);
        if (users.length > 0) {
            return res.status(400).json({ msg: 'El nombre de usuario ya existe.' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        await pool.query(
            'INSERT INTO usuarios (nombre_usuario, password, rol) VALUES (?, ?, ?)',
            [nombre_usuario, hashedPassword, 'cajero'] // Siempre se crea como 'cajero' desde aquí
        );

        res.status(201).json({ msg: 'Cajero registrado exitosamente.' });

    } catch (error) {
        console.error('Error al crear cajero:', error.message);
        res.status(500).send('Error del servidor al crear cajero.');
    }
};

// Obtener todos los usuarios (cajeros)
exports.getAllUsers = async (req, res) => {
    try {
        const [users] = await pool.query('SELECT id, nombre_usuario, rol, fecha_creacion FROM usuarios WHERE rol = "cajero"');
        res.json(users);
    } catch (error) {
        console.error('Error al obtener cajeros:', error.message);
        res.status(500).send('Error del servidor al obtener cajeros.');
    }
};

// Obtener un usuario (cajero) por ID
exports.getUserById = async (req, res) => {
    const { id } = req.params;
    try {
        const [users] = await pool.query('SELECT id, nombre_usuario, rol, fecha_creacion FROM usuarios WHERE id = ? AND rol = "cajero"', [id]);
        if (users.length === 0) {
            return res.status(404).json({ msg: 'Cajero no encontrado.' });
        }
        res.json(users[0]);
    } catch (error) {
        console.error('Error al obtener cajero por ID:', error.message);
        res.status(500).send('Error del servidor al obtener cajero.');
    }
};

// Actualizar un usuario (cajero) por ID
exports.updateUser = async (req, res) => {
    const { id } = req.params;
    const { nombre_usuario, password } = req.body; // El rol no se actualiza desde aquí

    if (!nombre_usuario) {
        return res.status(400).json({ msg: 'Nombre de usuario es requerido para la actualización.' });
    }

    try {
        let updateFields = [];
        let queryParams = [];

        updateFields.push('nombre_usuario = ?');
        queryParams.push(nombre_usuario);

        if (password) {
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);
            updateFields.push('password = ?');
            queryParams.push(hashedPassword);
        }

        if (updateFields.length === 0) {
            return res.status(400).json({ msg: 'No hay campos para actualizar.' });
        }

        const query = `UPDATE usuarios SET ${updateFields.join(', ')} WHERE id = ? AND rol = "cajero"`;
        queryParams.push(id);

        const [result] = await pool.query(query, queryParams);

        if (result.affectedRows === 0) {
            return res.status(404).json({ msg: 'Cajero no encontrado o no autorizado para actualizar.' });
        }

        res.json({ msg: 'Cajero actualizado exitosamente.' });

    } catch (error) {
        console.error('Error al actualizar cajero:', error.message);
        res.status(500).send('Error del servidor al actualizar cajero.');
    }
};

// Eliminar un usuario (cajero) por ID
exports.deleteUser = async (req, res) => {
    const { id } = req.params;
    try {
        const [result] = await pool.query('DELETE FROM usuarios WHERE id = ? AND rol = "cajero"', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ msg: 'Cajero no encontrado o no autorizado para eliminar.' });
        }
        res.json({ msg: 'Cajero eliminado exitosamente.' });
    } catch (error) {
        console.error('Error al eliminar cajero:', error.message);
        res.status(500).send('Error del servidor al eliminar cajero.');
    }
};
